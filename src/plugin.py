"""2D Companion Studio — Astra AI Plugin.
Author: Hardin_SK
License: MIT
"""

import asyncio
import base64
import io
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional

import tomli_w
import grpc
from astra_plugin_sdk import Plugin, ui_call, ui_page, ui_slot
from PIL import Image

try:
    import tomllib
except ModuleNotFoundError:
    import tomli as tomllib


def _encode_varint(val: int) -> bytes:
    buf = bytearray()
    while val >= 0x80:
        buf.append((val & 0x7F) | 0x80)
        val >>= 7
    buf.append(val)
    return bytes(buf)


def _encode_pb_field(field_num: int, val: str) -> bytes:
    encoded = val.encode("utf-8")
    tag = (field_num << 3) | 2
    return _encode_varint(tag) + _encode_varint(len(encoded)) + encoded


def _parse_pb_string_field(data: bytes, target_field: int = 1) -> str:
    i = 0
    while i < len(data):
        tag_byte = data[i]
        field_num = tag_byte >> 3
        wire_type = tag_byte & 7
        i += 1
        if wire_type == 2:
            length = 0
            shift = 0
            while True:
                b = data[i]
                i += 1
                length |= (b & 0x7F) << shift
                if not (b & 0x80):
                    break
                shift += 7
            val = data[i : i + length]
            i += length
            if field_num == target_field:
                return val.decode("utf-8", "ignore")
        elif wire_type == 0:
            while data[i] & 0x80:
                i += 1
            i += 1
        else:
            break
    return ""


def _clean_for_toml(obj: Any) -> Any:
    """Recursively clean dict to remove None values which are invalid in TOML."""
    if isinstance(obj, dict):
        return {k: _clean_for_toml(v) for k, v in obj.items() if v is not None}
    elif isinstance(obj, list):
        return [_clean_for_toml(v) for v in obj if v is not None]
    return obj


def get_default_companion_pack_dir() -> Path:
    """Returns the path to Astra's companion pack directory."""
    appdata = os.environ.get("APPDATA")
    if not appdata:
        appdata = str(Path.home() / "AppData" / "Roaming")
    return Path(appdata) / "astra" / "astra" / "config" / "companion" / "pack"


@ui_slot("home.widgets", "weather_widget.html", id="companion-weather-widget", height=162)
@ui_page("studio", "2D Студия", "index.html")
class Companion2DStudioPlugin(Plugin):
    """2D Companion Studio plugin for creating & editing 2D models in Astra."""

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self.pack_dir = get_default_companion_pack_dir()
        self.companion_dir = self.pack_dir.parent
        self.templates_file = Path(__file__).parent / "templates" / "default_animset.toml"
        self.templates_sprites_dir = Path(__file__).parent / "templates" / "default_sprites"
        self.templates_dir = self.templates_sprites_dir

        self.weather_config_file = self.companion_dir / "weather_config.json"
        self.current_weather = "clear"
        self.weather_sync_enabled = False
        self.weather_info = ""
        self._load_weather_config()

    async def on_start(self):
        """Lifecycle hook: runs when plugin starts. Syncs active character, starts praise watcher and weather loop."""
        try:
            active_id = self._get_active_character_id()
            if active_id and not active_id.startswith("builtin:"):
                toml_path = self.pack_dir / "companion.toml"
                if toml_path.exists():
                    with open(toml_path, "rb") as f:
                        data = tomllib.load(f)
                    if data.get("pet", {}).get("character") != active_id:
                        data["pet"]["character"] = active_id
                        with open(toml_path, "wb") as f:
                            tomli_w.dump(data, f)
        except Exception as e:
            print(f"[Companion2DStudio] on_start character sync check: {e}")

        # Start background tasks and keep references for clean shutdown
        self._bg_tasks: List[asyncio.Task] = [
            asyncio.create_task(self._praise_watcher_loop()),
            asyncio.create_task(self._weather_sync_loop()),
        ]

    async def on_shutdown(self):
        """Lifecycle hook: cancel background loops cleanly so Shutdown completes within grace period."""
        tasks = getattr(self, "_bg_tasks", [])
        for t in tasks:
            if not t.done():
                t.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        self._bg_tasks = []

    async def _praise_watcher_loop(self):
        """Monitors Astra daemon logs for user praise or compliments and triggers heart_cheer."""
        appdata = os.environ.get("APPDATA")
        if not appdata:
            appdata = str(Path.home() / "AppData" / "Roaming")
        logs_dir = Path(appdata) / "astra" / "astra" / "config" / "logs"

        praise_words = [
            r"спасиб\w*", r"пасиб\w*", r"благодар\w*", r"спс", r"сяп",
            r"молод\w*", r"умниц\w*", r"умнич\w*", r"умник\w*",
            r"красот\w*", r"красавиц\w*", r"красав\w*",
            r"супер\w*", r"класс\w*", r"крут\w*", r"отличн\w*",
            r"обожа\w*", r"прелест\w*", r"няшк\w*", r"няшн\w*", r"милаш\w*",
            r"лучш\w*", r"чудес\w*", r"чудо", r"выручил\w*",
            r"thanks?", r"thank\s+you", r"thx", r"ty\b", r"good\s+job", r"great\s+job", r"awesome", r"well\s+done"
        ]
        phrase_patterns = [
            r"ты\s+(?:супер|лучшая|классная|крутая|чудо|прелесть|молодец|умница|красотка)",
            r"люблю\s+тебя",
            r"хорошая\s+девочка",
            r"отличная\s+работа"
        ]
        praise_pattern = re.compile(
            r"(?:" + "|".join(phrase_patterns) + r"|\b(?:" + "|".join(praise_words) + r")\b)",
            re.IGNORECASE,
        )
        astra_gratitude_pattern = re.compile(
            r"infer_chunk:.*text=.*(?:спасибо|пожалуйста|стараюсь|рада\s+помочь|всегда\s+рада|приятно\s+слышать|не\s+за\s+что|рада\s+стараться|обращайся|к\s+твоим\s+услугам)",
            re.IGNORECASE,
        )

        last_cue_time = 0.0
        current_file = None
        f = None

        print("[Companion2DStudio] Praise watcher loop started.", flush=True)

        while True:
            try:
                if not logs_dir.exists():
                    await asyncio.sleep(2.0)
                    continue

                log_files = sorted(logs_dir.glob("daemon.log.*"), key=lambda p: p.stat().st_mtime, reverse=True)
                if not log_files:
                    await asyncio.sleep(2.0)
                    continue

                latest_log = log_files[0]
                if current_file != latest_log:
                    if f:
                        try:
                            f.close()
                        except Exception:
                            pass
                    current_file = latest_log
                    f = open(current_file, "r", encoding="utf-8", errors="ignore")
                    f.seek(0, os.SEEK_END)

                line = f.readline()
                if not line:
                    await asyncio.sleep(0.3)
                    continue

                is_user_input = (
                    "PTT transcription =" in line
                    or "transcription =" in line
                    or "voice bridge received:" in line
                    or "SubmitUserMessage:" in line
                    or "user_message:" in line
                    or "handle_user_message:" in line
                )
                user_praised = is_user_input and bool(praise_pattern.search(line))
                astra_gratitude = bool(astra_gratitude_pattern.search(line))

                if user_praised or astra_gratitude:
                    now = asyncio.get_event_loop().time()
                    if now - last_cue_time > 4.5:
                        last_cue_time = now
                        active_char = self._get_active_character_id()
                        if active_char == "builtin:nayu-2d":
                            print(f"[Companion2DStudio] Praise detected ('{line.strip()[:80]}'), cueing wave (launched) for builtin companion...", flush=True)
                            asyncio.create_task(self.cue_live_desktop_animation("launched", mode="trigger"))
                        else:
                            print(f"[Companion2DStudio] Praise detected ('{line.strip()[:80]}'), cueing heart_cheer...", flush=True)
                            asyncio.create_task(self.cue_live_desktop_animation("heart_cheer", mode="trigger"))

            except asyncio.CancelledError:
                if f:
                    try:
                        f.close()
                    except Exception:
                        pass
                break
            except Exception as e:
                await asyncio.sleep(1.0)

    async def get_ui_contributions(self):
        """Ensure transparent = True on UI contributions so Astra's background shines through."""
        contribs = await super().get_ui_contributions()
        for c in contribs:
            c.transparent = True
        return contribs

    def _get_default_animset_template(self) -> Dict[str, Any]:
        """Reads the raw TOML dictionary from src/templates/default_animset.toml."""
        if self.templates_file.exists():
            try:
                with open(self.templates_file, "rb") as f:
                    return tomllib.load(f)
            except Exception as e:
                print(f"[Companion2DStudio] Error loading default_animset.toml: {e}")
        return {"states": {"default": "idle"}, "clips": []}

    def _restart_avatar_engine(self) -> None:
        """Restarts Astra's desktop avatar engine so updated textures/manifests take effect immediately."""
        try:
            subprocess.run(
                ["taskkill", "/F", "/IM", "astra-avatar-engine.exe"],
                capture_output=True,
                timeout=5,
            )
        except Exception as e:
            print(f"[Companion2DStudio] Notice restarting avatar engine: {e}")

    def _get_library_json(self) -> Dict[str, Any]:
        """Reads Astra's companion library.json if present."""
        lib_file = self.companion_dir / "library.json"
        if lib_file.exists():
            try:
                with open(lib_file, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return {}

    def _get_active_character_id(self) -> str:
        """Reads the currently equipped character id from library.json active_id, then fallback to companion.toml."""
        lib_file = self.companion_dir / "library.json"
        if lib_file.exists():
            try:
                with open(lib_file, "r", encoding="utf-8") as f:
                    lib_data = json.load(f)
                    active = lib_data.get("active_id")
                    if active:
                        return active
            except Exception:
                pass

        toml_path = self.pack_dir / "companion.toml"
        if toml_path.exists():
            try:
                with open(toml_path, "rb") as f:
                    data = tomllib.load(f)
                    return data.get("pet", {}).get("character", "builtin:nayu-2d")
            except Exception:
                pass
        return "builtin:nayu-2d"

    def _get_builtin_nayu_2d_animset(self) -> Dict[str, Any]:
        """Returns the canonical builtin nayu 2d animset strictly from library.json or clean template."""
        lib_file = self.companion_dir / "library.json"
        if lib_file.exists():
            try:
                with open(lib_file, "r", encoding="utf-8") as f:
                    lib_data = json.load(f)
                for a in lib_data.get("animsets", []):
                    if a.get("id") == "builtin:nayu-2d-anims":
                        clips = []
                        for c in a.get("clips", []):
                            fps_milli = c.get("fps_milli", 8000)
                            seat_milli = c.get("seat_milli")
                            item = {
                                "name": c.get("name"),
                                "file": c.get("file", "").replace("clips/", "sprites/"),
                                "loops": c.get("loops", True),
                                "fps": fps_milli / 1000.0,
                                "fps_milli": fps_milli,
                            }
                            if seat_milli is not None:
                                item["seat"] = int(seat_milli // 1000)
                                item["seat_milli"] = seat_milli
                            clips.append(item)

                        states_list = []
                        for s in a.get("states", []):
                            plays = s.get("plays", [])
                            clip_name = plays[0].get("clip") if plays else s.get("name")
                            start_clip = plays[0].get("start") if plays else None
                            end_clip = plays[0].get("end") if plays else None
                            transitions = []
                            for cue in s.get("cues", []):
                                transitions.append({"on": str(cue.get("on")), "to": str(cue.get("to"))})

                            st_item = {
                                "name": s.get("name"),
                                "clip": clip_name,
                                "loop": (s.get("name") != "greet"),
                                "transitions": transitions,
                            }
                            if start_clip:
                                st_item["start"] = start_clip
                            if end_clip:
                                st_item["end"] = end_clip
                            states_list.append(st_item)

                        sprite_info = a.get("sprite", {})
                        return {
                            "id": "builtin:nayu-2d-anims",
                            "name": a.get("name", "Nayu (2D)"),
                            "kind": "pixel",
                            "sprite": {
                                "frame": sprite_info.get("frame", 64),
                                "scale": sprite_info.get("scale_pct", 400) // 100,
                                "scale_pct": sprite_info.get("scale_pct", 400),
                                "fps": sprite_info.get("fps_milli", 10000) // 1000,
                                "fps_milli": sprite_info.get("fps_milli", 10000),
                                "seat_offset": sprite_info.get("seat_offset_milli", 0) // 1000,
                                "seat_offset_milli": sprite_info.get("seat_offset_milli", 0),
                            },
                            "clips": clips,
                            "states": states_list,
                        }
            except Exception as e:
                print(f"[Companion2DStudio] Error reading builtin from library.json: {e}")

        tpl_file = self.templates_file
        if tpl_file.exists():
            try:
                with open(tpl_file, "rb") as f:
                    raw = tomllib.load(f)
                sprite = raw.get("sprite", {})
                clips = []
                for c in raw.get("clips", []):
                    fps = float(c.get("fps", 8.0))
                    seat = c.get("seat")
                    item = {
                        "name": c.get("name"),
                        "file": c.get("file"),
                        "loops": c.get("loop", True),
                        "fps": fps,
                        "fps_milli": int(fps * 1000),
                    }
                    if seat is not None:
                        item["seat"] = int(seat)
                        item["seat_milli"] = int(seat * 1000)
                    clips.append(item)

                states_dict = raw.get("states", {})
                states_list = []
                if isinstance(states_dict, dict):
                    for name, s in states_dict.items():
                        if name != "default":
                            s_copy = dict(s)
                            s_copy["name"] = name
                            states_list.append(s_copy)

                return {
                    "id": "builtin:nayu-2d-anims",
                    "name": raw.get("animations", {}).get("name") or raw.get("animpack", {}).get("name", "Nayu (2D)"),
                    "kind": "pixel",
                    "sprite": {
                        "frame": sprite.get("frame", 64),
                        "scale": sprite.get("scale", 4),
                        "scale_pct": sprite.get("scale", 4) * 100,
                        "fps": sprite.get("fps", 10),
                        "fps_milli": sprite.get("fps", 10) * 1000,
                        "seat_offset": sprite.get("seat_offset", 0),
                        "seat_offset_milli": sprite.get("seat_offset", 0) * 1000,
                    },
                    "clips": clips,
                    "states": states_list,
                }
            except Exception as e:
                print(f"[Companion2DStudio] Error reading default template: {e}")

        return {"id": "builtin:nayu-2d-anims", "name": "Nayu (2D)", "kind": "pixel", "sprite": {}, "clips": [], "states": []}

    @ui_call
    async def get_status(self, **params) -> Dict[str, Any]:
        """Returns the general status of Astra's companion pack and list of characters."""
        self.pack_dir.mkdir(parents=True, exist_ok=True)
        active_id = self._get_active_character_id()

        characters: List[Dict[str, Any]] = [
            {
                "id": "builtin:nayu-2d",
                "name": "Nayu (2D)",
                "kind": "pixel",
                "is_builtin": True,
                "is_active": (active_id == "builtin:nayu-2d"),
                "editable": False,
                "description": "Встроенная пиксельная 2D модель Astra (защищена от изменений, но её можно клонировать в кастомную)"
            }
        ]

        chars_dir = self.pack_dir / "characters"
        if chars_dir.exists():
            for item in sorted(chars_dir.iterdir()):
                if item.is_dir():
                    manifest_path = item / "character.toml"
                    if manifest_path.exists():
                        try:
                            with open(manifest_path, "rb") as f:
                                data = tomllib.load(f)
                            char_info = data.get("character", {})
                            if char_info.get("kind") == "pixel":
                                cid = item.name
                                anim_id = char_info.get("animpack") or char_info.get("animations") or f"{cid}-anims"
                                characters.append({
                                    "id": cid,
                                    "name": char_info.get("name", item.name),
                                    "kind": "pixel",
                                    "is_builtin": False,
                                    "is_active": (active_id == cid),
                                    "editable": True,
                                    "animset_id": anim_id,
                                    "model": char_info.get("model", "builtin:nayu-2d")
                                })
                        except Exception:
                            pass

        return {
            "ok": True,
            "pack_dir": str(self.pack_dir),
            "active_character": active_id,
            "characters": characters,
        }

    @ui_call
    async def get_character_details(self, character_id: str = "", **params) -> Dict[str, Any]:
        """Returns complete character details, clips, states, and available spritesheets."""
        if not character_id or character_id == "builtin:nayu-2d":
            # Return built-in Nayu 2D template
            builtin_animset = self._get_builtin_nayu_2d_animset()
            return {
                "ok": True,
                "character": {
                    "id": "builtin:nayu-2d",
                    "name": "Nayu (2D)",
                    "kind": "pixel",
                    "is_builtin": True,
                    "editable": False,
                    "animations": "builtin:nayu-2d-anims",
                },
                "animset": builtin_animset,
                "sprites": self._list_sprites_for_character("builtin:nayu-2d", "builtin:nayu-2d-anims"),
                "is_active": (self._get_active_character_id() == "builtin:nayu-2d"),
            }

        char_dir = self.pack_dir / "characters" / character_id
        manifest_path = char_dir / "character.toml"
        if not manifest_path.exists():
            return {"ok": False, "error": f"Character '{character_id}' not found"}

        with open(manifest_path, "rb") as f:
            char_data = tomllib.load(f).get("character", {})

        animset_id = char_data.get("animpack") or char_data.get("animations") or f"{character_id}-anims"
        animset_data = self._read_animset(animset_id)

        sprites = self._list_sprites_for_character(character_id, animset_id)

        return {
            "ok": True,
            "character": {
                "id": character_id,
                "name": char_data.get("name", character_id),
                "kind": char_data.get("kind", "pixel"),
                "is_builtin": False,
                "editable": True,
                "animations": animset_id,
                "model": char_data.get("model", "builtin:nayu-2d"),
            },
            "animset": animset_data,
            "sprites": sprites,
            "is_active": (self._get_active_character_id() == character_id),
        }

    def _read_animset(self, animset_id: str) -> Dict[str, Any]:
        """Reads animpack.toml (Astra 0.2.6+ / schema 5) or animset.toml for a custom animset, or returns default template."""
        if animset_id == "builtin:nayu-2d-anims":
            return self._get_builtin_nayu_2d_animset()

        candidates = [
            self.pack_dir / "animpacks" / animset_id / "animpack.toml",
            self.pack_dir / "animsets" / animset_id / "animset.toml",
            self.pack_dir / "animpacks" / f"{animset_id}-anims" / "animpack.toml",
            self.pack_dir / "animsets" / f"{animset_id}-anims" / "animset.toml",
        ]
        # Also check pre-migration backup folders if any
        for pre in self.pack_dir.glob(".pre-migration*"):
            if pre.is_dir():
                candidates.append(pre / "animpacks" / animset_id / "animpack.toml")
                candidates.append(pre / "animsets" / animset_id / "animset.toml")

        anim_path = None
        for p in candidates:
            if p.exists():
                anim_path = p
                break

        if anim_path and anim_path.exists():
            try:
                with open(anim_path, "rb") as f:
                    raw = tomllib.load(f)

                sprite = raw.get("sprite", {})
                clips = []
                for c in raw.get("clips", []):
                    fps = float(c.get("fps", 8.0))
                    seat = c.get("seat")
                    item = {
                        "name": c.get("name"),
                        "file": c.get("file"),
                        "loops": c.get("loop", True),
                        "fps": fps,
                        "fps_milli": int(fps * 1000),
                    }
                    if seat is not None:
                        item["seat"] = int(seat)
                        item["seat_milli"] = int(seat * 1000)
                    clips.append(item)

                states_dict = raw.get("states", {})
                states_list = []
                if isinstance(states_dict, dict):
                    for name, s in states_dict.items():
                        if name != "default":
                            s_copy = dict(s)
                            s_copy["name"] = name
                            states_list.append(s_copy)
                elif isinstance(states_dict, list):
                    states_list = states_dict

                name_val = (
                    raw.get("animpack", {}).get("name")
                    or raw.get("animations", {}).get("name")
                    or raw.get("meta", {}).get("name", animset_id)
                )

                return {
                    "id": animset_id,
                    "name": name_val,
                    "kind": "pixel",
                    "sprite": {
                        "frame": sprite.get("frame", 64),
                        "scale": sprite.get("scale", 4),
                        "scale_pct": sprite.get("scale", 4) * 100 if "scale" in sprite else sprite.get("scale_pct", 400),
                        "fps": sprite.get("fps", 10),
                        "fps_milli": sprite.get("fps", 10) * 1000 if "fps" in sprite else sprite.get("fps_milli", 10000),
                        "seat_offset": sprite.get("seat_offset", 0),
                        "seat_offset_milli": sprite.get("seat_offset", 0) * 1000 if "seat_offset" in sprite else sprite.get("seat_offset_milli", 0),
                    },
                    "clips": clips,
                    "states": states_list,
                }
            except Exception as e:
                print(f"[Companion2DStudio] Error reading animset {animset_id} from {anim_path}: {e}")

        return self._get_builtin_nayu_2d_animset()

    def _list_sprites_for_character(self, character_id: str, animset_id: str) -> List[Dict[str, Any]]:
        """Lists all PNG files in character's and animset/animpack folders."""
        sprites: List[Dict[str, Any]] = []
        found_names = set()

        search_dirs = []
        if character_id != "builtin:nayu-2d":
            search_dirs.append(self.pack_dir / "characters" / character_id / "sprites")
            search_dirs.append(self.pack_dir / "characters" / character_id / "clips")
            search_dirs.append(self.pack_dir / "characters" / character_id)

        if animset_id != "builtin:nayu-2d-anims":
            search_dirs.append(self.pack_dir / "animpacks" / animset_id / "clips")
            search_dirs.append(self.pack_dir / "animpacks" / animset_id / "sprites")
            search_dirs.append(self.pack_dir / "animsets" / animset_id / "sprites")
            search_dirs.append(self.pack_dir / "animpacks" / f"{animset_id}-anims" / "clips")
            search_dirs.append(self.pack_dir / "animpacks" / f"{animset_id}-anims" / "sprites")
            search_dirs.append(self.pack_dir / "animsets" / f"{animset_id}-anims" / "sprites")

        # Check pre-migration backups (only for custom characters)
        if character_id != "builtin:nayu-2d":
            for pre in self.pack_dir.glob(".pre-migration*"):
                if pre.is_dir():
                    search_dirs.append(pre / "characters" / character_id / "sprites")
                    search_dirs.append(pre / "animsets" / animset_id / "sprites")
            if self.templates_sprites_dir.exists():
                search_dirs.append(self.templates_sprites_dir)
        else:
            if self.templates_sprites_dir.exists():
                search_dirs.append(self.templates_sprites_dir)

        for sdir in search_dirs:
            if sdir.exists():
                for p in sdir.glob("*.png"):
                    if p.name not in found_names:
                        found_names.add(p.name)
                        try:
                            with Image.open(p) as img:
                                w, h = img.size
                        except Exception:
                            w, h = 0, 0
                        cols = max(1, w // 64) if w >= 64 else 1
                        rows = max(1, h // 64) if h >= 64 else 1
                        total_frames = cols * rows
                        sprites.append({
                            "name": p.name,
                            "path": f"sprites/{p.name}",
                            "full_path": str(p),
                            "width": w,
                            "height": h,
                            "cols": cols,
                            "rows": rows,
                            "frames": total_frames,
                        })

        if character_id == "builtin:nayu-2d":
            builtin_allowed = {
                "action_execute_in.png", "action_execute_loop.png", "action_execute_out.png",
                "dance.png", "greet.png", "idle.png", "idle_fly.png", "idle_sit.png",
                "idle_sit_2.png", "idle_sit_sad.png", "reminder.png",
                "sleep_in.png", "sleep_loop.png", "sleep_out.png", "walk.png",
                "weather_cloud_in.png", "weather_cloud_loop.png", "weather_cloud_out.png",
                "weather_rain_in.png", "weather_rain_loop.png", "weather_rain_out.png",
                "weather_storm_in.png", "weather_storm_loop.png", "weather_storm_out.png",
                "weather_sun_in.png", "weather_sun_loop.png", "weather_sun_out.png"
            }
            sprites = [s for s in sprites if s["name"] in builtin_allowed]

        return sorted(sprites, key=lambda s: s["name"])

    @ui_call
    async def clone_builtin_character(self, target_id: str, target_name: str, **params) -> Dict[str, Any]:
        """Clones builtin Nayu 2D into a fully editable custom character."""
        target_id = target_id.strip().lower().replace(" ", "-")
        if not target_id:
            return {"ok": False, "error": "ID персонажа не может быть пустым"}

        char_dir = self.pack_dir / "characters" / target_id
        animset_id = f"{target_id}-anims"
        animpack_dir = self.pack_dir / "animpacks" / animset_id
        animset_dir = self.pack_dir / "animsets" / animset_id
        sprites_dir = char_dir / "sprites"
        clips_dir = char_dir / "clips"
        sprites_dir.mkdir(parents=True, exist_ok=True)
        clips_dir.mkdir(parents=True, exist_ok=True)
        animpack_dir.mkdir(parents=True, exist_ok=True)
        (animpack_dir / "clips").mkdir(parents=True, exist_ok=True)
        (animpack_dir / "sprites").mkdir(parents=True, exist_ok=True)
        animset_dir.mkdir(parents=True, exist_ok=True)
        (animset_dir / "sprites").mkdir(parents=True, exist_ok=True)

        # Copy template sprites if available
        if self.templates_sprites_dir.exists():
            for png in self.templates_sprites_dir.glob("*.png"):
                shutil.copy2(png, sprites_dir / png.name)
                shutil.copy2(png, clips_dir / png.name)
                shutil.copy2(png, animpack_dir / "clips" / png.name)
                shutil.copy2(png, animpack_dir / "sprites" / png.name)
                shutil.copy2(png, animset_dir / "sprites" / png.name)

        # Create character.toml (Schema 5 and Schema 4 compatible)
        char_toml = {
            "character": {
                "kind": "pixel",
                "name": target_name or target_id,
                "model": "builtin:nayu-2d",
                "animpack": animset_id,
                "animations": animset_id,
            }
        }
        with open(char_dir / "character.toml", "wb") as f:
            tomli_w.dump(char_toml, f)

        # Create animpack.toml and animset.toml using default_animset.toml template
        tpl_data = self._get_default_animset_template()
        anim_toml = dict(tpl_data)
        anim_toml["animpack"] = {"name": f"{target_name} Anims", "kind": "pixel"}
        anim_toml["animations"] = {"name": f"{target_name} Anims", "kind": "pixel"}
        if "sprite" not in anim_toml:
            anim_toml["sprite"] = {"frame": 64, "scale": 4, "fps": 10, "seat_offset": 0}
        cleaned_tpl = _clean_for_toml(anim_toml)
        with open(animpack_dir / "animpack.toml", "wb") as f:
            tomli_w.dump(cleaned_tpl, f)
        (animset_dir / "clips").mkdir(parents=True, exist_ok=True)
        with open(animset_dir / "animset.toml", "wb") as f:
            tomli_w.dump(cleaned_tpl, f)

        # Update library.json so character and pack metadata are ready immediately
        lib_path = self.companion_dir / "library.json"
        if lib_path.exists():
            try:
                with open(lib_path, "r", encoding="utf-8") as f:
                    lib_data = json.load(f)
                packs_meta = {
                    "base": animset_id,
                    "addons": [],
                    "addons_off": [],
                    "effective": [{"id": animset_id, "role": "base"}],
                    "diagnostics": []
                }
                found = False
                for c in lib_data.get("characters", []):
                    if c.get("id") == target_id:
                        c["name"] = target_name or target_id
                        c["thumb"] = {"state": "ready", "file": "idle-d01d3d5adc73f6f0.png"}
                        c["packs"] = packs_meta
                        found = True
                        break
                if not found:
                    lib_data.setdefault("characters", []).append({
                        "id": target_id,
                        "name": target_name or target_id,
                        "kind": "pixel",
                        "dir": str(char_dir),
                        "source": "user",
                        "shadows_shipped": False,
                        "animpack": animset_id,
                        "animset": animset_id,
                        "is_builtin": False,
                        "body": {"kind": "none", "label": ""},
                        "packs": packs_meta,
                        "thumb": {"state": "ready", "file": "idle-d01d3d5adc73f6f0.png"}
                    })
                with open(lib_path, "w", encoding="utf-8") as f:
                    json.dump(lib_data, f, indent=2, ensure_ascii=False)
            except Exception as e:
                print(f"[Companion2DStudio] Error updating library.json on clone: {e}")

        return {
            "ok": True,
            "character_id": target_id,
            "animset_id": animset_id,
            "message": f"Персонаж '{target_name}' успешно создан и готов к редактированию!"
        }

    @ui_call
    async def save_character_and_animset(self, character_id: str, name: str, animset: Dict[str, Any], **params) -> Dict[str, Any]:
        """Saves edited character metadata and animation set."""
        if not character_id or character_id == "builtin:nayu-2d":
            return {"ok": False, "error": "Нельзя перезаписать встроенного персонажа. Сначала клонируйте его!"}

        char_dir = self.pack_dir / "characters" / character_id
        if not char_dir.exists():
            return {"ok": False, "error": f"Папка персонажа '{character_id}' не найдена"}

        manifest_path = char_dir / "character.toml"
        animset_id = f"{character_id}-anims"

        # Update character.toml (both animpack and animations keys)
        char_toml = {
            "character": {
                "kind": "pixel",
                "name": name,
                "model": "builtin:nayu-2d",
                "animpack": animset_id,
                "animations": animset_id,
            }
        }
        with open(manifest_path, "wb") as f:
            tomli_w.dump(char_toml, f)

        # Prepare directories for animpack (Schema 5) and animset (Schema 4)
        animpack_dir = self.pack_dir / "animpacks" / animset_id
        animset_dir = self.pack_dir / "animsets" / animset_id
        animpack_dir.mkdir(parents=True, exist_ok=True)
        animset_dir.mkdir(parents=True, exist_ok=True)
        (animpack_dir / "clips").mkdir(parents=True, exist_ok=True)
        (animpack_dir / "sprites").mkdir(parents=True, exist_ok=True)
        (animset_dir / "sprites").mkdir(parents=True, exist_ok=True)

        existing_data = {}
        for test_f in [animpack_dir / "animpack.toml", animset_dir / "animset.toml"]:
            if test_f.exists():
                try:
                    with open(test_f, "rb") as f:
                        existing_data = tomllib.load(f)
                    break
                except Exception:
                    pass

        # Build clean clips
        cleaned_clips = []
        for c in animset.get("clips", []):
            raw_file = str(c.get("file", "")).replace("\\", "/")
            fname = Path(raw_file).name if raw_file else f"{c.get('name', 'clip')}.png"
            item = {
                "name": str(c.get("name", "")),
                "file": f"clips/{fname}",
            }
            if "fps" in c:
                item["fps"] = float(c["fps"])
            elif "fps_milli" in c:
                item["fps"] = float(c["fps_milli"]) / 1000.0
            else:
                item["fps"] = 8.0

            if "seat" in c and c["seat"] is not None:
                item["seat"] = int(c["seat"])
            elif "seat_milli" in c and c["seat_milli"] is not None:
                item["seat"] = int(c["seat_milli"]) // 1000
            cleaned_clips.append(item)

        sprite_in = animset.get("sprite", {})
        sprite_out = {
            "frame": int(sprite_in.get("frame", 64)),
            "scale": int(sprite_in.get("scale", 4)) if "scale" in sprite_in else int(sprite_in.get("scale_pct", 400)) // 100,
            "fps": int(sprite_in.get("fps", 10)) if "fps" in sprite_in else int(sprite_in.get("fps_milli", 10000)) // 1000,
            "seat_offset": int(sprite_in.get("seat_offset", 0)) if "seat_offset" in sprite_in else int(sprite_in.get("seat_offset_milli", 0)) // 1000,
        }

        # Process states (supporting intro/start, outro/end, loop, and transitions/triggers)
        existing_states = existing_data.get("states", {})
        if not isinstance(existing_states, dict):
            tmpl_base = self._get_default_animset_template()
            existing_states = dict(tmpl_base.get("states", {}))
        input_states = animset.get("states", [])
        final_states = {}
        if "default" in existing_states:
            final_states["default"] = existing_states["default"]
        else:
            final_states["default"] = "idle"

        if isinstance(input_states, list) and input_states:
            for s in input_states:
                s_name = s.get("name")
                if not s_name:
                    continue
                state_obj = dict(existing_states.get(s_name, {}))
                if "clip" in s and s["clip"]:
                    state_obj["clip"] = str(s["clip"])
                elif "clip" in s and s["clip"] is None and "clip" in state_obj and "variants" in s:
                    del state_obj["clip"]
                if "variants" in s:
                    state_obj["variants"] = s["variants"]
                if "pick" in s:
                    state_obj["pick"] = s["pick"]
                if "reroll_secs" in s:
                    state_obj["reroll_secs"] = s["reroll_secs"]
                if "loop" in s:
                    state_obj["loop"] = bool(s["loop"])
                if "start" in s:
                    if s["start"]:
                        state_obj["start"] = str(s["start"])
                    elif "start" in state_obj:
                        del state_obj["start"]
                if "end" in s:
                    if s["end"]:
                        state_obj["end"] = str(s["end"])
                    elif "end" in state_obj:
                        del state_obj["end"]
                if "transitions" in s:
                    clean_trans = []
                    for t in s.get("transitions", []):
                        if t.get("on") and t.get("to"):
                            clean_trans.append({"on": str(t["on"]).strip(), "to": str(t["to"]).strip()})
                    state_obj["transitions"] = clean_trans
                final_states[s_name] = state_obj
        elif isinstance(input_states, dict) and input_states:
            final_states = input_states

        tmpl_defaults = self._get_default_animset_template()

        # Save animpack.toml (Schema 5)
        animpack_toml = {
            "animpack": {
                "name": animset.get("name", f"{name} Anims"),
                "kind": "pixel",
            },
            "sprite": sprite_out,
            "clips": cleaned_clips,
            "states": final_states,
        }
        for ov_key in ("overlay_clips", "overlay", "overlays"):
            if ov_key in existing_data:
                animpack_toml[ov_key] = existing_data[ov_key]
            elif ov_key in tmpl_defaults:
                animpack_toml[ov_key] = tmpl_defaults[ov_key]

        with open(animpack_dir / "animpack.toml", "wb") as f:
            tomli_w.dump(_clean_for_toml(animpack_toml), f)

        # Save animset.toml (Schema 4)
        animset_toml = {
            "animations": {
                "name": animset.get("name", f"{name} Anims"),
                "kind": "pixel",
            },
            "meta": {
                "name": animset.get("name", f"{name} Anims"),
                "kind": "pixel",
            },
            "sprite": sprite_out,
            "clips": cleaned_clips,
            "states": final_states,
        }
        for ov_key in ("overlay_clips", "overlay", "overlays"):
            if ov_key in existing_data:
                animset_toml[ov_key] = existing_data[ov_key]
            elif ov_key in tmpl_defaults:
                animset_toml[ov_key] = tmpl_defaults[ov_key]

        (animset_dir / "clips").mkdir(parents=True, exist_ok=True)
        with open(animset_dir / "animset.toml", "wb") as f:
            tomli_w.dump(_clean_for_toml(animset_toml), f)

        # Ensure sprites exist across all folders
        char_sprites = char_dir / "sprites"
        if char_sprites.exists():
            for p in char_sprites.glob("*.png"):
                for dst_dir in (
                    char_dir / "clips",
                    animpack_dir / "clips",
                    animpack_dir / "sprites",
                    animset_dir / "clips",
                    animset_dir / "sprites",
                ):
                    dst_dir.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(p, dst_dir / p.name)

        # Update library.json
        lib_path = self.companion_dir / "library.json"
        if lib_path.exists():
            try:
                with open(lib_path, "r", encoding="utf-8") as f:
                    lib_data = json.load(f)
                for c in lib_data.get("characters", []):
                    if c.get("id") == character_id:
                        c["name"] = name
                        c["thumb"] = {"state": "ready", "file": "idle-d01d3d5adc73f6f0.png"}
                        p_info = c.get("packs", {})
                        p_info["base"] = animset_id
                        p_info["effective"] = [{"id": animset_id, "role": "base"}]
                        p_info["diagnostics"] = []
                        c["packs"] = p_info
                        break
                anim_entry = next((a for a in lib_data.get("animsets", []) if a.get("id") == animset_id), None)
                if not anim_entry:
                    anim_entry = {"id": animset_id, "kind": "pixel", "name": f"{name} Anims", "clips": [], "states": []}
                    lib_data.setdefault("animsets", []).append(anim_entry)
                anim_entry["kind"] = "pixel"
                anim_entry["name"] = f"{name} Anims"
                anim_entry["sprite"] = sprite_out
                anim_entry["clips"] = [
                    {
                        "name": c["name"],
                        "file": c["file"],
                        "format": "sprite",
                        "loops": True,
                        "speed_pct": 100,
                        "resolves": True,
                        "used_by": [c["name"]],
                        "fps_milli": int(c.get("fps", 8.0) * 1000),
                        "seat_milli": int(c.get("seat", 52) * 1000),
                    }
                    for c in cleaned_clips
                ]
                lib_states = []
                for s_name, s_data in final_states.items():
                    if s_name == "default" or not isinstance(s_data, dict):
                        continue
                    clip_ref = s_data.get("clip") or (
                        s_data["variants"][0].get("clip") if s_data.get("variants") else s_name
                    )
                    lib_states.append({
                        "name": s_name,
                        "is_default": (s_name == final_states.get("default", "idle")),
                        "pick": s_data.get("pick", "random"),
                        "plays": [{
                            "clip": clip_ref,
                            "weight_pct": 100,
                            "gate_moods": [],
                            "gate_mode": "only",
                            "gate_when": [],
                            "gate_when_mode": "only",
                            "start": s_data.get("start"),
                            "end": s_data.get("end"),
                        }],
                        "dangling": [],
                        "reroll_lo_ms": None,
                        "reroll_hi_ms": None,
                        "cues": [
                            {"on": tr.get("on", ""), "to": tr.get("to", ""), "engine_raises": True, "cut": False}
                            for tr in s_data.get("transitions", [])
                        ],
                    })
                anim_entry["states"] = lib_states
                with open(lib_path, "w", encoding="utf-8") as f:
                    json.dump(lib_data, f, indent=2, ensure_ascii=False)
            except Exception as e:
                print(f"[Companion2DStudio] Error updating library.json on save: {e}")

        # Restart avatar engine if this character is currently active on screen
        if self._get_active_character_id() == character_id:
            self._restart_avatar_engine()

        return {"ok": True, "message": "Изменения успешно сохранены!"}

    @ui_call
    async def equip_character(self, character_id: str, **params) -> Dict[str, Any]:
        """Alias for set_active_character."""
        return await self.set_active_character(character_id, **params)

    @ui_call
    async def set_active_character(self, character_id: str, **params) -> Dict[str, Any]:
        """Equips the selected character as active in companion.toml and restarts avatar engine."""
        toml_path = self.pack_dir / "companion.toml"
        cur_schema = 5
        current_data = {"meta": {"name": "Astra", "schema_version": 5}, "pet": {}}
        if toml_path.exists():
            try:
                with open(toml_path, "rb") as f:
                    current_data = tomllib.load(f)
                    cur_schema = current_data.get("meta", {}).get("schema_version", 5)
            except Exception:
                pass

        if "meta" not in current_data:
            current_data["meta"] = {"name": "Astra", "schema_version": cur_schema}
        if "pet" not in current_data:
            current_data["pet"] = {}
        current_data["pet"]["character"] = character_id

        with open(toml_path, "wb") as f:
            tomli_w.dump(current_data, f)

        # Update library.json active_id as well
        lib_path = self.companion_dir / "library.json"
        if lib_path.exists():
            try:
                with open(lib_path, "r", encoding="utf-8") as f:
                    lib_data = json.load(f)
                lib_data["active_id"] = character_id
                with open(lib_path, "w", encoding="utf-8") as f:
                    json.dump(lib_data, f, indent=2, ensure_ascii=False)
            except Exception as e:
                print(f"[Companion2DStudio] Error updating active_id in library.json: {e}")

        # Restart avatar engine so the change takes effect immediately on screen
        self._restart_avatar_engine()

        return {"ok": True, "active_character": character_id, "message": f"Персонаж '{character_id}' надет на компаньона!"}

    @ui_call
    async def delete_character(self, character_id: str, **params) -> Dict[str, Any]:
        """Deletes a custom character."""
        if not character_id or character_id.startswith("builtin:"):
            return {"ok": False, "error": "Нельзя удалить встроенного персонажа"}
        if "/" in character_id or "\\" in character_id or ".." in character_id:
            return {"ok": False, "error": "Недопустимый ID персонажа"}

        animset_id = f"{character_id}-anims"
        char_dir = self.pack_dir / "characters" / character_id
        animset_dir = self.pack_dir / "animsets" / animset_id
        animpack_dir = self.pack_dir / "animpacks" / animset_id

        if char_dir.exists():
            shutil.rmtree(char_dir)
        if animset_dir.exists():
            shutil.rmtree(animset_dir)
        if animpack_dir.exists():
            shutil.rmtree(animpack_dir)

        # Clean up library.json
        lib_path = self.companion_dir / "library.json"
        if lib_path.exists():
            try:
                with open(lib_path, "r", encoding="utf-8") as f:
                    lib_data = json.load(f)
                lib_data["characters"] = [c for c in lib_data.get("characters", []) if c.get("id") != character_id]
                lib_data["animsets"] = [a for a in lib_data.get("animsets", []) if a.get("id") != animset_id]
                with open(lib_path, "w", encoding="utf-8") as f:
                    json.dump(lib_data, f, indent=2, ensure_ascii=False)
            except Exception as e:
                print(f"[Companion2DStudio] Error cleaning library.json on delete: {e}")

        # If it was active, reset to builtin
        if self._get_active_character_id() == character_id:
            await self.set_active_character("builtin:nayu-2d")

        return {"ok": True, "message": f"Персонаж '{character_id}' удалён"}

    @ui_call
    async def upload_sprite(self, character_id: str, filename: str, base64_data: str, **params) -> Dict[str, Any]:
        """Uploads a PNG sprite sheet into the character's sprites directory."""
        if not character_id or character_id == "builtin:nayu-2d":
            return {"ok": False, "error": "Выберите кастомного персонажа перед загрузкой спрайтов"}

        if "," in base64_data:
            base64_data = base64_data.split(",", 1)[1]

        raw_bytes = base64.b64decode(base64_data)
        
        # Validate PNG
        try:
            img = Image.open(io.BytesIO(raw_bytes))
            if img.format != "PNG":
                return {"ok": False, "error": "Файл должен быть в формате PNG"}
            w, h = img.size
        except Exception as e:
            return {"ok": False, "error": f"Ошибка обработки изображения: {e}"}

        target_dir = self.pack_dir / "characters" / character_id / "sprites"
        target_dir.mkdir(parents=True, exist_ok=True)
        safe_name = Path(filename).name
        target_file = target_dir / safe_name

        with open(target_file, "wb") as f:
            f.write(raw_bytes)

        # Also mirror into animpack clips and sprites
        animpack_clips = self.pack_dir / "animpacks" / f"{character_id}-anims" / "clips"
        animpack_sprites = self.pack_dir / "animpacks" / f"{character_id}-anims" / "sprites"
        animset_sprites = self.pack_dir / "animsets" / f"{character_id}-anims" / "sprites"
        for d in [animpack_clips, animpack_sprites, animset_sprites]:
            d.mkdir(parents=True, exist_ok=True)
            try:
                shutil.copy2(target_file, d / safe_name)
            except Exception:
                pass

        cols = max(1, w // 64) if w >= 64 else 1
        rows = max(1, h // 64) if h >= 64 else 1
        total_frames = cols * rows
        return {
            "ok": True,
            "filename": safe_name,
            "path": f"sprites/{safe_name}",
            "width": w,
            "height": h,
            "cols": cols,
            "rows": rows,
            "frames": total_frames,
            "message": f"Спрайт '{safe_name}' ({w}x{h}, кадров: {total_frames}) успешно загружен!"
        }

    @ui_call
    async def get_sprite_data(self, character_id: str, path: str, **params) -> Dict[str, Any]:
        """Returns base64 data URL of a sprite sheet for canvas rendering."""
        clean_path = path.replace("\\", "/").strip("/")
        filename = clean_path.split("/")[-1]

        candidates = [
            self.pack_dir / "characters" / character_id / "sprites" / filename,
            self.pack_dir / "characters" / character_id / "clips" / filename,
            self.pack_dir / "characters" / character_id / filename,
            self.pack_dir / "animpacks" / f"{character_id}-anims" / "clips" / filename,
            self.pack_dir / "animpacks" / f"{character_id}-anims" / "sprites" / filename,
            self.pack_dir / "animsets" / f"{character_id}-anims" / "sprites" / filename,
            self.templates_sprites_dir / filename,
        ]
        # Also check pre-migration
        for pre in self.pack_dir.glob(".pre-migration*"):
            if pre.is_dir():
                candidates.append(pre / "characters" / character_id / "sprites" / filename)
                candidates.append(pre / "animsets" / f"{character_id}-anims" / "sprites" / filename)

        target_path = None
        for p in candidates:
            if p.exists():
                target_path = p
                break

        if not target_path:
            return {"ok": False, "error": f"Спрайт '{filename}' не найден"}

        with open(target_path, "rb") as f:
            data = f.read()

        b64 = base64.b64encode(data).decode("ascii")
        data_url = f"data:image/png;base64,{b64}"
        return {"ok": True, "data_url": data_url, "filename": filename}

    @ui_call
    async def cue_live_desktop_animation(self, state_or_trigger: str, mode: str = "state", **params) -> Dict[str, Any]:
        """Cues an animation or trigger directly on the desktop companion on the PC screen via first-party client."""
        if not state_or_trigger:
            return {"ok": False, "error": "Не указано имя анимации или состояния"}

        astra_dir = Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Astra"
        runner_exe = astra_dir / "astra-cue-runner.exe"
        helper_file = astra_dir / "astra_cue_helper.py"

        try:
            # Deploy runner and helper to Astra's first-party directory if missing
            if not runner_exe.exists():
                shutil.copy2(sys.executable, runner_exe)

            helper_code = '''# Astra Cue Helper — executes CueAnimation from Astra first-party directory
import sys, os, grpc
from pathlib import Path

def _encode_varint(val: int) -> bytes:
    buf = bytearray()
    while val >= 0x80:
        buf.append((val & 0x7F) | 0x80)
        val >>= 7
    buf.append(val)
    return bytes(buf)

def _encode_pb_field(field_num: int, val: str) -> bytes:
    encoded = val.encode('utf-8')
    tag = (field_num << 3) | 2
    return _encode_varint(tag) + _encode_varint(len(encoded)) + encoded

def cue(mode: str, name: str):
    token_file = Path(os.environ.get('APPDATA', '')) / 'astra' / 'astra' / 'config' / 'daemon.token'
    if not token_file.exists():
        print('ERROR: daemon.token not found')
        sys.exit(1)
    daemon_secret = token_file.read_text().strip()

    port_file = Path(os.environ.get('APPDATA', '')) / 'astra' / 'astra' / 'config' / 'daemon.port'
    port = port_file.read_text().strip() if port_file.exists() else '32000'
    channel = grpc.insecure_channel(f'127.0.0.1:{port}')

    reg_call = channel.unary_unary(
        '/astra.ClientAuthService/RegisterClient',
        request_serializer=lambda x: x,
        response_deserializer=lambda x: x
    )

    req = _encode_pb_field(1, daemon_secret) + _encode_pb_field(2, 'astra-companion-cue')
    resp = reg_call(req, timeout=3.0)
    if not resp or len(resp) < 40 or resp[0] != 0x08:
        print('ERROR: RegisterClient failed:', resp)
        sys.exit(1)

    client_token = resp[4:40].decode('utf-8')

    try:
        cue_call = channel.unary_unary(
            '/astra.CharacterService/CueAnimation',
            request_serializer=lambda x: x,
            response_deserializer=lambda x: x
        )

        payload = _encode_pb_field(1, mode) + _encode_pb_field(2, name)
        metadata = (('x-session-token', client_token),)
        cue_resp = cue_call(payload, metadata=metadata, timeout=3.0)
        if cue_resp == b'\\x08\\x01':
            print('SUCCESS')
        else:
            print('RESULT:', cue_resp)
    finally:
        try:
            disc_call = channel.unary_unary(
                '/astra.ClientAuthService/DisconnectClient',
                request_serializer=lambda x: x,
                response_deserializer=lambda x: x
            )
            disc_call(_encode_pb_field(1, client_token), metadata=(('x-session-token', client_token),), timeout=1.5)
        except Exception:
            pass

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'state'
    name = sys.argv[2] if len(sys.argv) > 2 else 'idle'
    cue(mode, name)
'''
            if not helper_file.exists() or helper_file.read_text(encoding="utf-8") != helper_code:
                helper_file.write_text(helper_code, encoding="utf-8")

            proc = await asyncio.create_subprocess_exec(
                str(runner_exe), str(helper_file), mode, state_or_trigger,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await proc.communicate()
            out_text = stdout.decode("utf-8", "ignore").strip()
            err_text = stderr.decode("utf-8", "ignore").strip()

            if "SUCCESS" in out_text:
                return {"ok": True, "message": f"Анимация '{state_or_trigger}' запущена на рабочем столе!"}
            else:
                err_msg = out_text or err_text or "Неизвестная ошибка"
                return {"ok": False, "error": f"Ошибка запуска на экране: {err_msg}"}
        except Exception as e:
            return {"ok": False, "error": f"Ошибка вызова: {e}"}

    def _load_weather_config(self):
        try:
            if self.weather_config_file.exists():
                with open(self.weather_config_file, "r", encoding="utf-8") as f:
                    cfg = json.load(f)
                    self.current_weather = cfg.get("current_weather", "clear")
                    self.weather_sync_enabled = cfg.get("weather_sync_enabled", False)
                    self.weather_info = cfg.get("weather_info", "")
        except Exception as e:
            print(f"[Companion2DStudio] Error loading weather config: {e}")

    def _save_weather_config(self):
        try:
            with open(self.weather_config_file, "w", encoding="utf-8") as f:
                json.dump({
                    "current_weather": self.current_weather,
                    "weather_sync_enabled": self.weather_sync_enabled,
                    "weather_info": self.weather_info,
                }, f, indent=2, ensure_ascii=False)
        except Exception as e:
            print(f"[Companion2DStudio] Error saving weather config: {e}")

    def _fetch_weather(self) -> tuple[str, str]:
        """Fetches current weather via wttr.in without blocking. Returns (weather_kind, description)."""
        import urllib.request
        try:
            req = urllib.request.Request(
                "https://wttr.in/?format=j1",
                headers={"User-Agent": "AstraCompanion/1.0"}
            )
            with urllib.request.urlopen(req, timeout=5.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                current = data.get("current_condition", [{}])[0]
                desc = current.get("weatherDesc", [{}])[0].get("value", "")
                code = int(current.get("weatherCode", 113))
                rain_codes = {176, 263, 266, 281, 284, 293, 296, 299, 302, 305, 308, 311, 314, 353, 356, 359, 386, 389}
                is_rain = code in rain_codes or any(w in desc.lower() for w in ["rain", "drizzle", "shower", "thunder"])
                weather_kind = "rain" if is_rain else "clear"
                return weather_kind, desc
        except Exception as e:
            return "", f"Ошибка сети: {e}"

    async def _fetch_weather_async(self) -> tuple[str, str]:
        """Runs _fetch_weather on a daemon thread so it never blocks asyncio shutdown."""
        loop = asyncio.get_running_loop()
        fut: asyncio.Future[tuple[str, str]] = loop.create_future()

        def _worker():
            res = self._fetch_weather()
            if not loop.is_closed() and not fut.done():
                loop.call_soon_threadsafe(fut.set_result, res)

        t = threading.Thread(target=_worker, daemon=True)
        t.start()
        return await fut

    async def _weather_sync_loop(self):
        """Periodically polls weather forecast if weather_sync_enabled is True."""
        try:
            await asyncio.sleep(3.0)
        except asyncio.CancelledError:
            return
        while True:
            try:
                if self.weather_sync_enabled:
                    kind, desc = await self._fetch_weather_async()
                    if kind:
                        self.weather_info = desc
                        if kind != self.current_weather:
                            await self.set_weather(kind, manual=False)
                await asyncio.sleep(600)
            except asyncio.CancelledError:
                break
            except Exception:
                await asyncio.sleep(60)

    @ui_call
    async def get_weather_state(self, **params) -> Dict[str, Any]:
        """Returns the current companion weather mode and sync status."""
        return {
            "ok": True,
            "weather": self.current_weather,
            "sync_enabled": self.weather_sync_enabled,
            "info": self.weather_info or ("Дождь" if self.current_weather == "rain" else "Ясно")
        }

    @ui_call
    async def set_weather(self, weather: str = "clear", manual: bool = True, **params) -> Dict[str, Any]:
        """Sets the weather manually or via sync and triggers companion transition."""
        self.current_weather = "rain" if weather == "rain" else "clear"
        if manual:
            self.weather_sync_enabled = False
            self.weather_info = "Вручную"
        self._save_weather_config()

        if self.current_weather == "rain":
            print("[Companion2DStudio] Setting weather to rain, cueing rain_in...", flush=True)
            cue_res = await self.cue_live_desktop_animation("rain_in", mode="state")
        else:
            print("[Companion2DStudio] Setting weather to clear, cueing idle...", flush=True)
            cue_res = await self.cue_live_desktop_animation("idle", mode="state")

        return {
            "ok": True,
            "cue_ok": bool(cue_res.get("ok")),
            "weather": self.current_weather,
            "sync_enabled": self.weather_sync_enabled,
            "info": self.weather_info or ("Дождь" if self.current_weather == "rain" else "Ясно")
        }

    @ui_call
    async def toggle_weather_sync(self, enabled: bool = False, **params) -> Dict[str, Any]:
        """Toggles real-time weather synchronization."""
        self.weather_sync_enabled = bool(enabled)
        if not self.weather_sync_enabled:
            self.weather_info = "Вручную"
        self._save_weather_config()

        if self.weather_sync_enabled:
            kind, desc = await self._fetch_weather_async()
            if kind:
                self.weather_info = desc
                self._save_weather_config()
                if kind != self.current_weather:
                    await self.set_weather(kind, manual=False)
            elif desc:
                self.weather_info = desc
                self._save_weather_config()

        return {
            "ok": True,
            "weather": self.current_weather,
            "sync_enabled": self.weather_sync_enabled,
            "info": self.weather_info or ("Синхронизировано" if self.weather_sync_enabled else "Вручную")
        }

    @ui_call
    async def test_umbrella(self, **params) -> Dict[str, Any]:
        """Triggers the full 14-frame rain_in umbrella opening animation for preview."""
        self.current_weather = "rain"
        self._save_weather_config()
        print("[Companion2DStudio] Testing umbrella, cueing rain_in...", flush=True)
        res = await self.cue_live_desktop_animation("rain_in", mode="state")
        return res


    @ui_call
    async def split_clip_into_frames(
        self,
        character_id: str,
        clip_name: str,
        frame_size: int = 64,
        file: str = "",
        **params
    ) -> Dict[str, Any]:
        """Loads an existing clip/spritesheet and splits it into individual frame data URLs for Pixel Studio."""
        if not character_id or not clip_name:
            return {"ok": False, "error": "Не указан персонаж или клип"}

        clean_name = clip_name.replace("clips/", "").replace("sprites/", "").replace(".png", "")

        # Comprehensive fallback map for Astra 2D companion clips
        CLIP_FILE_MAP = {
            "idle": "idle.png",
            "fly": "idle_fly.png",
            "idle_fly": "idle_fly.png",
            "walk": "walk.png",
            "greet": "greet.png",
            "sit": "idle_sit.png",
            "idle_sit": "idle_sit.png",
            "sit2": "idle_sit_2.png",
            "sit_2": "idle_sit_2.png",
            "idle_sit_2": "idle_sit_2.png",
            "sit_sad": "idle_sit_sad.png",
            "idle_sit_sad": "idle_sit_sad.png",
            "sleep_in": "sleep_in.png",
            "sleep": "sleep_loop.png",
            "sleep_loop": "sleep_loop.png",
            "sleep_out": "sleep_out.png",
            "action_in": "action_execute_in.png",
            "action": "action_execute_loop.png",
            "action_execute_loop": "action_execute_loop.png",
            "action_out": "action_execute_out.png",
            "dance_slow": "dance.png",
            "dance_mid": "dance.png",
            "dance_fast": "dance.png",
            "dance": "dance.png",
            "reminder": "reminder.png",
            "heart_cheer": "heart_cheer.png",
            "rain_greet": "rain_greet.png",
            "rain_idle": "rain_idle.png",
            "rain_sit": "rain_sit.png",
            "rain_in": "rain_in.png",
            "weather_sun": "weather_sun_loop.png",
            "weather_sun_in": "weather_sun_in.png",
            "weather_sun_loop": "weather_sun_loop.png",
            "weather_sun_out": "weather_sun_out.png",
            "weather_cloud": "weather_cloud_loop.png",
            "weather_cloud_in": "weather_cloud_in.png",
            "weather_cloud_loop": "weather_cloud_loop.png",
            "weather_cloud_out": "weather_cloud_out.png",
            "weather_rain": "weather_rain_loop.png",
            "weather_rain_in": "weather_rain_in.png",
            "weather_rain_loop": "weather_rain_loop.png",
            "weather_rain_out": "weather_rain_out.png",
            "weather_storm": "weather_storm_loop.png",
            "weather_storm_in": "weather_storm_in.png",
            "weather_storm_loop": "weather_storm_loop.png",
            "weather_storm_out": "weather_storm_out.png",
        }

        # 1. Resolve clip metadata and file name from animset
        fps = 8.0
        seat = 52
        animset_id = f"{character_id}-anims" if character_id != "builtin:nayu-2d" else "builtin:nayu-2d-anims"
        anim_data = self._read_animset(animset_id)

        target_filename = None
        clip_entry = next((c for c in anim_data.get("clips", []) if c.get("name") == clean_name or c.get("name") == clip_name), None)
        if not clip_entry and animset_id != "builtin:nayu-2d-anims":
            builtin_data = self._get_builtin_nayu_2d_animset()
            clip_entry = next((c for c in builtin_data.get("clips", []) if c.get("name") == clean_name or c.get("name") == clip_name), None)

        if clip_entry:
            fps = float(clip_entry.get("fps", 8.0))
            if clip_entry.get("seat") is not None:
                seat = int(clip_entry.get("seat"))
            if clip_entry.get("file"):
                target_filename = Path(clip_entry.get("file")).name

        if not target_filename and file:
            target_filename = Path(file).name
        if not target_filename:
            target_filename = CLIP_FILE_MAP.get(clean_name) or CLIP_FILE_MAP.get(clip_name)

        filenames_to_check = []
        if target_filename:
            filenames_to_check.append(target_filename)
        map_match = CLIP_FILE_MAP.get(clean_name) or CLIP_FILE_MAP.get(clip_name)
        if map_match and map_match not in filenames_to_check:
            filenames_to_check.append(map_match)
        filenames_to_check.extend([
            f"{clean_name}.png",
            f"idle_{clean_name}.png",
            f"{clean_name}_loop.png",
            clean_name if clean_name.endswith(".png") else f"{clean_name}.png"
        ])

        seen_names = set()
        unique_filenames = []
        for fn in filenames_to_check:
            if fn not in seen_names:
                seen_names.add(fn)
                unique_filenames.append(fn)

        search_dirs = [
            self.pack_dir / "characters" / character_id / "clips",
            self.pack_dir / "characters" / character_id / "sprites",
            self.pack_dir / "characters" / character_id,
            self.pack_dir / "animpacks" / animset_id / "clips",
            self.pack_dir / "animpacks" / animset_id / "sprites",
            self.pack_dir / "animsets" / animset_id / "clips",
            self.pack_dir / "animsets" / animset_id / "sprites",
            self.pack_dir / "animpacks" / f"{character_id}-anims" / "clips",
            self.pack_dir / "animpacks" / f"{character_id}-anims" / "sprites",
            self.pack_dir / "animsets" / f"{character_id}-anims" / "clips",
            self.pack_dir / "animsets" / f"{character_id}-anims" / "sprites",
            self.templates_sprites_dir,
            self.templates_sprites_dir.parent.parent / "templates" / "default_sprites",
        ]

        for d in (self.pack_dir / "animpacks").glob("*"):
            if d.is_dir():
                search_dirs.append(d / "clips")
                search_dirs.append(d / "sprites")
        for d in (self.pack_dir / "animsets").glob("*"):
            if d.is_dir():
                search_dirs.append(d / "clips")
                search_dirs.append(d / "sprites")

        target_path = None
        for fn in unique_filenames:
            for sdir in search_dirs:
                cand = sdir / fn
                if cand.exists() and cand.is_file():
                    target_path = cand
                    break
            if target_path:
                break

        # Fallback: substring search in png filenames
        if not target_path:
            for sdir in search_dirs:
                if sdir.exists():
                    for png_file in sdir.glob("*.png"):
                        stem = png_file.stem.lower()
                        if stem == clean_name or f"_{clean_name}" in stem or f"{clean_name}_" in stem:
                            target_path = png_file
                            break
                if target_path:
                    break

        if not target_path:
            return {"ok": False, "error": f"Спрайтшит для клипа '{clip_name}' не найден"}

        try:
            im = Image.open(target_path).convert("RGBA")
            w, h = im.size
            f_size = frame_size or 64
            cols = max(1, w // f_size)
            rows = max(1, h // f_size)

            frames = []
            for r in range(rows):
                for c in range(cols):
                    box = (c * f_size, r * f_size, (c + 1) * f_size, (r + 1) * f_size)
                    frame_crop = im.crop(box)
                    buf = io.BytesIO()
                    frame_crop.save(buf, format="PNG")
                    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
                    frames.append(f"data:image/png;base64,{b64}")

            return {
                "ok": True,
                "clip_name": clean_name,
                "frames": frames,
                "frame_size": f_size,
                "fps": fps,
                "seat": seat,
                "count": len(frames),
            }
        except Exception as e:
            return {"ok": False, "error": f"Ошибка нарезки спрайтшита: {e}"}

    @ui_call
    async def save_pixel_animation(
        self,
        character_id: str,
        clip_name: str,
        frames: List[str],
        fps: float = 8.0,
        seat: int = 52,
        create_state: bool = True,
        **params
    ) -> Dict[str, Any]:
        """Saves edited pixel animation frames as a single sprite sheet and updates animpack & library.json."""
        if not character_id or not clip_name or not frames:
            return {"ok": False, "error": "Недостаточно данных для сохранения анимации"}

        clean_name = re.sub(r"[^a-zA-Z0-9_\-]", "", clip_name.strip()).lower()
        if not clean_name:
            return {"ok": False, "error": "Недопустимое имя анимации"}

        if not character_id or character_id == "builtin:nayu-2d":
            character_id = "nayu-custom"
            if not (self.pack_dir / "characters" / character_id / "character.toml").exists():
                await self.clone_builtin_character(character_id, "Nayu (Кастомная)")

        animset_id = f"{character_id}-anims"

        try:
            pil_frames = []
            for f_b64 in frames:
                if "," in f_b64:
                    f_b64 = f_b64.split(",", 1)[1]
                data = base64.b64decode(f_b64)
                frame_im = Image.open(io.BytesIO(data)).convert("RGBA")
                pil_frames.append(frame_im)

            if not pil_frames:
                return {"ok": False, "error": "Список кадров пуст"}

            fw, fh = pil_frames[0].size
            count = len(pil_frames)

            # Assemble sheet in one row: count * fw, fh
            sheet = Image.new("RGBA", (count * fw, fh), (0, 0, 0, 0))
            for i, f_img in enumerate(pil_frames):
                sheet.paste(f_img, (i * fw, 0))

            filename = f"{clean_name}.png"

            # Check if this clip previously had a different file name (e.g. sit -> idle_sit.png)
            orig_filename = None
            anim_data = self._read_animset(animset_id)
            for c in anim_data.get("clips", []):
                if c.get("name") == clean_name and c.get("file"):
                    orig_filename = Path(c.get("file")).name
                    break

            # Target directories (strictly inside user's companion pack, never mutating built-in templates)
            target_dirs = [
                self.pack_dir / "characters" / character_id / "clips",
                self.pack_dir / "characters" / character_id / "sprites",
                self.pack_dir / "animpacks" / animset_id / "clips",
                self.pack_dir / "animpacks" / animset_id / "sprites",
                self.pack_dir / "animsets" / animset_id / "clips",
                self.pack_dir / "animsets" / animset_id / "sprites",
            ]

            for td in target_dirs:
                td.mkdir(parents=True, exist_ok=True)
                sheet.save(td / filename)
                if orig_filename and orig_filename != filename:
                    try:
                        sheet.save(td / orig_filename)
                    except Exception:
                        pass

            # Update TOML configurations
            toml_files = [
                self.pack_dir / "animpacks" / animset_id / "animpack.toml",
                self.pack_dir / "animpacks" / animset_id / "animset.toml",
                self.pack_dir / "animsets" / animset_id / "animset.toml",
                self.pack_dir / "animsets" / animset_id / "animpack.toml",
            ]
            for tf in toml_files:
                if tf.exists():
                    try:
                        with open(tf, "rb") as f:
                            tdata = tomllib.load(f)
                        clips = tdata.get("clips", [])
                        existing_clip = next((c for c in clips if c.get("name") == clean_name), None)
                        if existing_clip:
                            existing_clip["fps"] = float(fps)
                            existing_clip["seat"] = int(seat)
                            existing_clip["file"] = f"clips/{filename}"
                        else:
                            clips.append({
                                "name": clean_name,
                                "file": f"clips/{filename}",
                                "fps": float(fps),
                                "seat": int(seat)
                            })
                        tdata["clips"] = clips

                        if create_state:
                            states = tdata.get("states", {})
                            if not isinstance(states, dict):
                                tmpl_base = self._get_default_animset_template()
                                states = dict(tmpl_base.get("states", {}))
                            if clean_name not in states:
                                states[clean_name] = {
                                    "clip": clean_name,
                                    "loop": True,
                                    "transitions": [
                                        {"on": "any_input", "to": "idle"},
                                        {"on": "idle_timeout", "to": "sleep"},
                                        {"on": "dragged", "to": "drag"},
                                    ]
                                }
                            else:
                                if isinstance(states[clean_name], dict) and "variants" not in states[clean_name]:
                                    states[clean_name]["clip"] = clean_name
                            tdata["states"] = states

                        with open(tf, "wb") as f:
                            tomli_w.dump(_clean_for_toml(tdata), f)
                    except Exception as e:
                        print(f"[Companion2DStudio] Error updating toml {tf}: {e}")

            # Update library.json
            lib_path = self.companion_dir / "library.json"
            if lib_path.exists():
                try:
                    with open(lib_path, "r", encoding="utf-8") as f:
                        lib_data = json.load(f)

                    # Ensure character packs.effective includes animset_id
                    for ch in lib_data.get("characters", []):
                        if ch.get("id") == character_id:
                            p_info = ch.get("packs", {})
                            p_info["base"] = animset_id
                            p_info["effective"] = [{"id": animset_id, "role": "base"}]
                            ch["packs"] = p_info

                    animset_entry = next((a for a in lib_data.get("animsets", []) if a.get("id") == animset_id), None)
                    if not animset_entry:
                        animset_entry = {
                            "id": animset_id,
                            "name": f"{character_id} Animations",
                            "clips": [],
                            "states": []
                        }
                        if "animsets" not in lib_data:
                            lib_data["animsets"] = []
                        lib_data["animsets"].append(animset_entry)

                    c_list = animset_entry.get("clips", [])
                    ex_c = next((c for c in c_list if c.get("name") == clean_name), None)
                    if ex_c:
                        ex_c["fps_milli"] = int(fps * 1000)
                        ex_c["seat_milli"] = int(seat * 1000)
                        ex_c["file"] = f"clips/{filename}"
                    else:
                        c_list.append({
                            "name": clean_name,
                            "file": f"clips/{filename}",
                            "format": "sprite",
                            "loops": True,
                            "speed_pct": 100,
                            "resolves": True,
                            "used_by": [clean_name] if create_state else [],
                            "fps_milli": int(fps * 1000),
                            "seat_milli": int(seat * 1000)
                        })
                    animset_entry["clips"] = c_list

                    if create_state:
                        s_list = animset_entry.get("states", [])
                        ex_s = next((s for s in s_list if s.get("name") == clean_name), None)
                        if not ex_s:
                            s_list.append({
                                "name": clean_name,
                                "is_default": False,
                                "pick": "random",
                                "plays": [
                                    {
                                        "clip": clean_name,
                                        "weight_pct": 100,
                                        "gate_moods": [],
                                        "gate_mode": "only",
                                        "gate_when": [],
                                        "gate_when_mode": "only",
                                        "start": None,
                                        "end": None
                                    }
                                ],
                                "dangling": [],
                                "reroll_lo_ms": None,
                                "reroll_hi_ms": None,
                                "cues": [
                                    {"on": "any_input", "to": "idle", "engine_raises": True, "cut": False},
                                    {"on": "dragged", "to": "drag", "engine_raises": True, "cut": False}
                                ]
                            })
                        animset_entry["states"] = s_list

                    with open(lib_path, "w", encoding="utf-8") as f:
                        json.dump(lib_data, f, indent=2, ensure_ascii=False)
                except Exception as e:
                    print(f"[Companion2DStudio] Error updating library.json: {e}")

            # Restart avatar engine to reload texture cache on screen
            self._restart_avatar_engine()

            return {
                "ok": True,
                "character_id": character_id,
                "clip_name": clean_name,
                "frames_count": count,
                "sheet_width": count * fw,
                "sheet_height": fh,
                "message": f"Анимация '{clean_name}' ({count} кадров, {count * fw}x{fh}px) успешно сохранена в персонажа '{character_id}'!"
            }
        except Exception as e:
            return {"ok": False, "error": f"Ошибка сохранения пиксельной анимации: {e}"}

    @ui_call
    async def export_pixel_gif(self, frames: List[str], fps: float = 8.0, scale: int = 4, **params) -> Dict[str, Any]:
        """Builds animated GIF from base64 frames with nearest-neighbor scaling."""
        if not frames:
            return {"ok": False, "error": "Нет кадров для экспорта"}
        try:
            pil_frames = []
            for f_b64 in frames:
                if "," in f_b64:
                    f_b64 = f_b64.split(",", 1)[1]
                data = base64.b64decode(f_b64)
                im = Image.open(io.BytesIO(data)).convert("RGBA")
                if scale > 1:
                    im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
                pil_frames.append(im)

            buf = io.BytesIO()
            duration_ms = max(20, int(1000 / (fps or 8.0)))
            pil_frames[0].save(
                buf,
                format="GIF",
                save_all=True,
                append_images=pil_frames[1:],
                duration=duration_ms,
                loop=0,
                disposal=2
            )
            gif_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            return {
                "ok": True,
                "data_url": f"data:image/gif;base64,{gif_b64}"
            }
        except Exception as e:
            return {"ok": False, "error": f"Ошибка создания GIF: {e}"}


Companion2dStudio = Companion2DStudioPlugin

if __name__ == "__main__":
    Companion2DStudioPlugin().run()
