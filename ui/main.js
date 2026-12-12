// 2D Companion Studio — Frontend Client
// Uses window.astra bridge and canvas animation renderer
import { PixelEditor } from './pixel_editor.js';

let state = {
  activeCharacterId: 'builtin:nayu-2d',
  selectedCharacterId: 'builtin:nayu-2d',
  currentCharacter: null,
  currentAnimset: null,
  sprites: [],
  characters: [],
  
  // Animation state
  currentClipName: 'idle',
  currentStateName: 'idle',
  currentClip: null,
  currentFrame: 0,
  isPlaying: true,
  playbackSpeed: 1.0,
  zoom: 4,
  showGrid: true,
  showSeatLine: true,
  showShadow: true,
  
  // Cache for loaded HTMLImageElement
  imageCache: new Map(),
  lastFrameTime: 0,
  elapsedTimeInFrame: 0,

  // Sequence playback
  sequenceQueue: [],
  sequenceStep: 0,
  sequenceLoopCount: 0,
};

// DOM elements
const activeCharLabel = document.getElementById('activeCharLabel');
const headerCharSelect = document.getElementById('headerCharSelect');
const charGrid = document.getElementById('charGrid');
const charCountBadge = document.getElementById('charCountBadge');
const spriteCountBadge = document.getElementById('spriteCountBadge');
const spriteList = document.getElementById('spriteList');
const clipsList = document.getElementById('clipsList');
const statesList = document.getElementById('statesList');
const statesCharBanner = document.getElementById('statesCharBanner');
const clipsCharBanner = document.getElementById('clipsCharBanner');
const spritesCharBanner = document.getElementById('spritesCharBanner');
const cardSpriteUpload = document.getElementById('cardSpriteUpload');
const builtinLockNote = document.getElementById('builtinLockNote');
const playingClipTitle = document.getElementById('playingClipTitle');
const playingResolutionBadge = document.getElementById('playingResolutionBadge');
const frameCounter = document.getElementById('frameCounter');
const frameScrubber = document.getElementById('frameScrubber');
const btnPlayPause = document.getElementById('btnPlayPause');
const btnPrevFrame = document.getElementById('btnPrevFrame');
const btnNextFrame = document.getElementById('btnNextFrame');
const selectSpeed = document.getElementById('selectSpeed');
const toggleGrid = document.getElementById('toggleGrid');
const toggleSeatLine = document.getElementById('toggleSeatLine');
const toggleShadow = document.getElementById('toggleShadow');
const seatIndicator = document.getElementById('seatIndicator');
const seatIndicatorLabel = document.getElementById('seatIndicatorLabel');
const sheetDimensionsLabel = document.getElementById('sheetDimensionsLabel');
const previewCanvas = document.getElementById('previewCanvas');
const sheetCanvas = document.getElementById('sheetCanvas');
const ctxPreview = previewCanvas.getContext('2d');
const ctxSheet = sheetCanvas.getContext('2d');

// Input fields
const inputCharName = document.getElementById('inputCharName');
const inputAnimsetId = document.getElementById('inputAnimsetId');
const inputFrameSize = document.getElementById('inputFrameSize');
const inputScalePct = document.getElementById('inputScalePct');
const inputFpsMilli = document.getElementById('inputFpsMilli');
const inputSeatOffset = document.getElementById('inputSeatOffset');
const btnDeleteChar = document.getElementById('btnDeleteChar');
const btnCloneNayu = document.getElementById('btnCloneNayu');
const btnSetActive = document.getElementById('btnSetActive');
const btnSaveAll = document.getElementById('btnSaveAll');
const spriteDropzone = document.getElementById('spriteDropzone');
const fileInput = document.getElementById('fileInput');
const btnAddClipBtn = document.getElementById('btnAddClipBtn');

// Clone Modal elements
const cloneModal = document.getElementById('cloneModal');
const cloneCharName = document.getElementById('cloneCharName');
const cloneCharId = document.getElementById('cloneCharId');
const btnCloseCloneModal = document.getElementById('btnCloseCloneModal');
const btnCancelClone = document.getElementById('btnCancelClone');
const btnConfirmClone = document.getElementById('btnConfirmClone');

// Clip Modal elements
const clipModal = document.getElementById('clipModal');
const clipNameInput = document.getElementById('clipNameInput');
const clipFileSelect = document.getElementById('clipFileSelect');
const clipFpsInput = document.getElementById('clipFpsInput');
const clipSeatInput = document.getElementById('clipSeatInput');
const clipLoopsInput = document.getElementById('clipLoopsInput');
const btnCloseClipModal = document.getElementById('btnCloseClipModal');
const btnCancelClip = document.getElementById('btnCancelClip');
const btnConfirmAddClip = document.getElementById('btnConfirmAddClip');

// State Choice Modal elements
const stateChoiceModal = document.getElementById('stateChoiceModal');
const stateChoiceModalTitle = document.getElementById('stateChoiceModalTitle');
const btnCloseChoiceModal = document.getElementById('btnCloseChoiceModal');
const btnPickQuickSetup = document.getElementById('btnPickQuickSetup');
const btnPickAdvancedSetup = document.getElementById('btnPickAdvancedSetup');
const btnCancelChoiceModal = document.getElementById('btnCancelChoiceModal');

// Quick State Modal elements
const quickStateModal = document.getElementById('quickStateModal');
const quickStateModalTitle = document.getElementById('quickStateModalTitle');
const btnCloseQuickStateModal = document.getElementById('btnCloseQuickStateModal');
const quickStateOrigNameInput = document.getElementById('quickStateOrigNameInput');
const quickStateNameInput = document.getElementById('quickStateNameInput');
const quickStateStartSelect = document.getElementById('quickStateStartSelect');
const quickStateClipSelect = document.getElementById('quickStateClipSelect');
const quickStateLoopInput = document.getElementById('quickStateLoopInput');
const quickStateEndSelect = document.getElementById('quickStateEndSelect');
const quickCustomTriggerInput = document.getElementById('quickCustomTriggerInput');
const btnTestOnDesktopInQuickModal = document.getElementById('btnTestOnDesktopInQuickModal');
const btnSwitchToAdvancedFromQuick = document.getElementById('btnSwitchToAdvancedFromQuick');
const btnCancelQuickStateModal = document.getElementById('btnCancelQuickStateModal');
const btnSaveQuickStateModal = document.getElementById('btnSaveQuickStateModal');
const btnOpenTriggerGuideQuick = document.getElementById('btnOpenTriggerGuideQuick');

// Trigger Guide Modal elements
const triggerGuideModal = document.getElementById('triggerGuideModal');
const btnCloseTriggerGuideModal = document.getElementById('btnCloseTriggerGuideModal');
const btnOkTriggerGuideModal = document.getElementById('btnOkTriggerGuideModal');
const btnOpenTriggerGuideAdvanced = document.getElementById('btnOpenTriggerGuideAdvanced');

// State Modal elements (Advanced Sequences & Triggers)
const stateModal = document.getElementById('stateModal');
const stateModalTitle = document.getElementById('stateModalTitle');
const btnSwitchToQuickFromAdvanced = document.getElementById('btnSwitchToQuickFromAdvanced');
const stateOrigNameInput = document.getElementById('stateOrigNameInput');
const stateNameInput = document.getElementById('stateNameInput');
const stateStartSelect = document.getElementById('stateStartSelect');
const stateClipSelect = document.getElementById('stateClipSelect');
const stateLoopInput = document.getElementById('stateLoopInput');
const stateEndSelect = document.getElementById('stateEndSelect');
const btnAddIncomingTriggerBtn = document.getElementById('btnAddIncomingTriggerBtn');
const stateIncomingTriggersList = document.getElementById('stateIncomingTriggersList');
const btnAddTransitionRowBtn = document.getElementById('btnAddTransitionRowBtn');
const stateTransitionsList = document.getElementById('stateTransitionsList');
const btnTestSequenceInModal = document.getElementById('btnTestSequenceInModal');
const btnTestOnDesktopInModal = document.getElementById('btnTestOnDesktopInModal');
const btnTriggerActiveOnDesktop = document.getElementById('btnTriggerActiveOnDesktop');
const btnCloseStateModal = document.getElementById('btnCloseStateModal');
const btnCancelStateModal = document.getElementById('btnCancelStateModal');
const btnSaveStateModal = document.getElementById('btnSaveStateModal');
const btnAddStateBtn = document.getElementById('btnAddStateBtn');

// Trigger live animation or state on PC desktop companion via Astra gRPC
async function triggerDesktopCompanionAnimation(name, mode = 'state') {
  if (!name) return;
  try {
    showToast(`Отправка сигнала на рабочий стол: '${name}'...`, 'info');
    const res = await astra.callBackend('cue_live_desktop_animation', {
      state_or_trigger: name,
      mode: mode
    });
    if (res && res.ok) {
      showToast(res.message || `Анимация '${name}' активирована на экране!`, 'success');
    } else {
      showToast(res ? res.error : 'Не удалось запустить анимацию на рабочем столе', 'error');
    }
  } catch (err) {
    console.error('Trigger desktop companion failed:', err);
    const errText = String(err.message || err);
    if (errText.includes('Invalid session token') || errText.includes('Unauthenticated')) {
      showToast('⚠️ Сессия Astra обновилась. Автоматически перезагружаем страницу...', 'info');
      setTimeout(() => {
        window.location.reload();
      }, 800);
      return;
    }
    showToast(`Ошибка отправки сигнала: ${errText}`, 'error');
  }
}

function translitToSlug(text) {
  const ru = {
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh','з':'z','и':'i','й':'y',
    'к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f',
    'х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'
  };
  return text.toLowerCase().split('').map(char => ru[char] || char).join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sanitizeIdentifier(text) {
  const ru = {
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh','з':'z','и':'i','й':'y',
    'к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f',
    'х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'
  };
  return text.toLowerCase().split('').map(char => ru[char] || char).join('')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// In-App Confirmation Modal (native confirm() is blocked in sandboxed iframes)
function showConfirm(message, title = '⚠️ Подтверждение') {
  return new Promise((resolve) => {
    const modal = document.getElementById('confirmModal');
    const titleEl = document.getElementById('confirmModalTitle');
    const msgEl = document.getElementById('confirmModalMessage');
    const btnOk = document.getElementById('btnConfirmOk');
    const btnCancel = document.getElementById('btnConfirmCancel');
    const btnClose = document.getElementById('btnCloseConfirmModal');
    if (!modal || !btnOk || !btnCancel) {
      resolve(true);
      return;
    }

    titleEl.textContent = title;
    msgEl.textContent = message;
    modal.style.display = 'flex';

    const cleanup = (result) => {
      modal.style.display = 'none';
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', onCancel);
      btnClose?.removeEventListener('click', onCancel);
      modal.removeEventListener('click', onBackdrop);
      resolve(result);
    };

    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdrop = (e) => {
      if (e.target === modal) cleanup(false);
    };

    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', onCancel);
    btnClose?.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
  });
}

// Helper Toast
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  if (type === 'error') toast.style.borderLeft = '4px solid #ef4444';
  if (type === 'success') toast.style.borderLeft = '4px solid #22c55e';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Initial Load
async function init() {
  setupTabs();
  setupEventListeners();

  // Initialize Pixel Animator Pro
  try {
    window.pixelEditor = new PixelEditor({
      state: state,
      showToast: showToast,
      showConfirm: showConfirm,
      refreshCurrentCharacter: async (targetCharId = null) => {
        if (state.imageCache) state.imageCache.clear();
        if (targetCharId) {
          state.selectedCharacterId = targetCharId;
        }
        await refreshStatus();
        await loadCharacter(state.selectedCharacterId);
      }
    });
  } catch (err) {
    console.error('Failed to init PixelEditor:', err);
  }

  await refreshStatus();

  // By default, open the active 2D character if it is a 2D pixel character;
  // otherwise prefer the user's custom 2D character (or builtin:nayu-2d) instead of failing on 3D models like builtin:nayu
  const hasActive2d = state.characters.some(c => c.id === state.activeCharacterId);
  if (hasActive2d) {
    state.selectedCharacterId = state.activeCharacterId;
  } else {
    const firstCustom = state.characters.find(c => !c.is_builtin);
    state.selectedCharacterId = firstCustom ? firstCustom.id : 'builtin:nayu-2d';
  }
  updateHeaderCharSelect();
  renderCharacterList();
  await loadCharacter(state.selectedCharacterId);
  requestAnimationFrame(animationLoop);
}

// Fetch status from backend
async function refreshStatus() {
  try {
    const res = await astra.callBackend('get_status', {});
    if (res && res.ok) {
      state.activeCharacterId = res.active_character;
      state.characters = res.characters || [];
      activeCharLabel.textContent = `На экране: ${formatCharName(res.active_character)}`;
      updateHeaderCharSelect();
      renderCharacterList();
    }
  } catch (err) {
    showToast(`Ошибка связи с бэкендом: ${err.message}`, 'error');
  }
}

function formatCharName(id) {
  const char = state.characters.find(c => c.id === id);
  return char ? char.name : id;
}

// Populate the top header character selector dropdown
function updateHeaderCharSelect() {
  if (!headerCharSelect) return;
  headerCharSelect.innerHTML = '';
  state.characters.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    const isEquipped = (c.id === state.activeCharacterId);
    const role = c.is_builtin ? '🔒 Встроенная' : '🛠️ Кастомный';
    opt.textContent = `${c.name} (${role})${isEquipped ? ' • [На экране]' : ''}`;
    if (c.id === state.selectedCharacterId) {
      opt.selected = true;
    }
    headerCharSelect.appendChild(opt);
  });
  headerCharSelect.value = state.selectedCharacterId;
}

// Update context notice banners across tabs
function updateCharBanners(isBuiltin, charName) {
  if (isBuiltin) {
    const noticeHtml = `
      <div class="banner-box banner-builtin">
        <div style="font-weight: 600; font-size: 12px; margin-bottom: 2px;">🔒 Встроенный персонаж: Nayu (2D)</div>
        <div style="font-size: 11px; opacity: 0.9; line-height: 1.4;">
          Вы просматриваете <b>стандартный защищённый набор Astra</b> (17 базовых состояний, 16 клипов, 26 спрайтов).
          Редактирование и удаление базовых анимаций отключено.
          <br>Чтобы настраивать триггеры и свои анимации (включая <b>heart-cheer</b>), переключитесь в выпадающем списке вверху на <b>Nayu (Кастомная)</b> или нажмите <b>«✨ Клонировать 2D Nayu»</b>.
        </div>
      </div>
    `;
    if (statesCharBanner) statesCharBanner.innerHTML = noticeHtml;
    if (clipsCharBanner) clipsCharBanner.innerHTML = noticeHtml;
    if (spritesCharBanner) spritesCharBanner.innerHTML = noticeHtml;
    if (cardSpriteUpload) cardSpriteUpload.style.display = 'none';
    if (btnAddClipBtn) btnAddClipBtn.style.display = 'none';
    if (btnAddStateBtn) btnAddStateBtn.style.display = 'none';
    if (btnSaveAll) {
      btnSaveAll.style.opacity = '0.5';
      btnSaveAll.title = 'Встроенный персонаж защищён от перезаписи';
    }
  } else {
    const noticeHtml = `
      <div class="banner-box banner-custom">
        <div style="font-weight: 600; font-size: 12px; margin-bottom: 2px;">🛠️ Кастомный персонаж: ${charName}</div>
        <div style="font-size: 11px; opacity: 0.9; line-height: 1.4;">
          Здесь доступны ваши собственные состояния, триггеры и анимации (включая <b>heart-cheer</b>).
          После настройки нажмите <b>«💾 Сохранить всё»</b>, а чтобы увидеть персонажа на рабочем столе — <b>«👔 Надеть на экран»</b>.
        </div>
      </div>
    `;
    if (statesCharBanner) statesCharBanner.innerHTML = noticeHtml;
    if (clipsCharBanner) clipsCharBanner.innerHTML = noticeHtml;
    if (spritesCharBanner) spritesCharBanner.innerHTML = noticeHtml;
    if (cardSpriteUpload) cardSpriteUpload.style.display = 'block';
    if (btnAddClipBtn) btnAddClipBtn.style.display = 'inline-flex';
    if (btnAddStateBtn) btnAddStateBtn.style.display = 'inline-flex';
    if (btnSaveAll) {
      btnSaveAll.style.opacity = '1.0';
      btnSaveAll.title = 'Сохранить изменения в Astra pack';
    }
  }
}

// Render Character selection cards
function renderCharacterList() {
  charGrid.innerHTML = '';
  charCountBadge.textContent = state.characters.length;

  state.characters.forEach(c => {
    const isSelected = (c.id === state.selectedCharacterId);
    const isActive = (c.id === state.activeCharacterId);
    const card = document.createElement('div');
    card.className = `char-card ${isSelected ? 'selected' : ''}`;
    
    let badgesHtml = '';
    if (isSelected) {
      badgesHtml += `<span class="badge" style="background: #4f46e5; color: #fff; border: 1px solid #818cf8;">✏️ В студии</span> `;
    }
    if (isActive) {
      badgesHtml += `<span class="badge badge-active">✓ На экране</span> `;
    }
    badgesHtml += `<span class="badge ${c.is_builtin ? 'badge-builtin' : 'badge-user'}">${c.is_builtin ? '2D Защищён' : 'Кастомный'}</span>`;

    let actionsHtml = '';
    if (!isActive) {
      actionsHtml = `<button class="btn btn-sm btn-equip" data-id="${c.id}" style="margin-top: 8px; font-size: 11px; padding: 4px 8px; width: 100%; border: 1px solid var(--color-border); background: var(--color-overlay); color: var(--color-text);">👔 Надеть на экран</button>`;
    } else {
      actionsHtml = `<div style="margin-top: 8px; font-size: 11px; color: #22c55e; font-weight: 600; display: flex; align-items: center; gap: 4px;"><span>✓</span> Сейчас надет на рабочем столе</div>`;
    }

    card.innerHTML = `
      <div class="char-card-header">
        <span class="char-name" style="font-size: 13px; font-weight: 600;">${c.name}</span>
      </div>
      <div style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px;">
        ${badgesHtml}
      </div>
      <div style="font-size: 10px; color: var(--color-text-muted); margin-top: 4px;">${c.id}</div>
      ${actionsHtml}
    `;

    const equipBtn = card.querySelector('.btn-equip');
    if (equipBtn) {
      equipBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          showToast(`Надеваем ${c.name} на экран...`, 'info');
          const res = await astra.callBackend('equip_character', { character_id: c.id });
          if (res && res.ok) {
            showToast(res.message, 'success');
            state.activeCharacterId = c.id;
            state.selectedCharacterId = c.id;
            updateHeaderCharSelect();
            await refreshStatus();
            await loadCharacter(c.id);
          } else {
            showToast(res ? res.error : 'Не удалось надеть персонажа', 'error');
          }
        } catch (err) {
          showToast(`Ошибка: ${err.message}`, 'error');
        }
      });
    }

    card.addEventListener('click', async () => {
      if (state.selectedCharacterId !== c.id) {
        state.selectedCharacterId = c.id;
        updateHeaderCharSelect();
        renderCharacterList();
        await loadCharacter(c.id);
        showToast(`В студии открыт: ${c.name}`, 'info');
      }
    });

    charGrid.appendChild(card);
  });
}

// Load Character details
async function loadCharacter(charId) {
  try {
    const res = await astra.callBackend('get_character_details', { character_id: charId });
    if (!res || !res.ok) {
      showToast(res ? res.error : 'Ошибка загрузки персонажа', 'error');
      return;
    }

    state.currentCharacter = res.character;
    state.currentAnimset = res.animset;
    state.sprites = res.sprites || [];
    if (state.selectedCharacterId !== charId) {
      state.imageCache.clear();
    }
    state.selectedCharacterId = charId;
    updateHeaderCharSelect();

    const isBuiltin = Boolean(res.character && res.character.is_builtin);

    // Fill form
    inputCharName.value = res.character.name;
    inputAnimsetId.value = res.character.animations;

    const spriteCfg = res.animset.sprite || {};
    inputFrameSize.value = spriteCfg.frame || 64;
    inputScalePct.value = spriteCfg.scale_pct != null ? spriteCfg.scale_pct : ((spriteCfg.scale || 4) * 100);
    inputFpsMilli.value = spriteCfg.fps_milli != null ? (spriteCfg.fps_milli / 1000) : (spriteCfg.fps || 10);
    inputSeatOffset.value = spriteCfg.seat_offset_milli != null ? (spriteCfg.seat_offset_milli / 1000) : (spriteCfg.seat_offset || 0);

    inputCharName.disabled = isBuiltin;
    inputFrameSize.disabled = isBuiltin;
    inputScalePct.disabled = isBuiltin;
    inputFpsMilli.disabled = isBuiltin;
    inputSeatOffset.disabled = isBuiltin;

    btnDeleteChar.style.display = isBuiltin ? 'none' : 'block';
    if (builtinLockNote) {
      builtinLockNote.style.display = isBuiltin ? 'block' : 'none';
    }

    updateCharBanners(isBuiltin, res.character.name);

    renderSpritesList();
    renderClipsList();
    renderStatesList();

    // Default to idle clip
    state.currentStateName = 'idle';
    document.querySelectorAll('.state-trigger-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.state === 'idle');
    });
    setPlayingClip('idle');
  } catch (err) {
    showToast(`Ошибка: ${err.message}`, 'error');
  }
}

// Render available spritesheets
function renderSpritesList() {
  spriteList.innerHTML = '';
  spriteCountBadge.textContent = state.sprites.length;

  state.sprites.forEach(s => {
    const item = document.createElement('div');
    const isCurrent = state.currentClip && (
      state.currentClip.file.endsWith(s.name) || 
      state.currentClip.name === s.name.replace(/\.[^/.]+$/, '')
    );
    item.className = `sprite-item ${isCurrent ? 'active' : ''}`;
    const cols = s.cols || Math.max(1, Math.floor(s.width / 64));
    const rows = s.rows || Math.max(1, Math.floor(s.height / 64));
    const totalFrames = s.frames || (cols * rows);
    item.innerHTML = `
      <div style="flex: 1; cursor: pointer;">
        <span style="font-weight: 600; color: #f8fafc;">${s.name}</span>
        <div class="sprite-meta">${s.width}x${s.height} px · <b style="color: #93c5fd;">${totalFrames} кадр(ов)</b> · сетка ${cols}x${rows}</div>
      </div>
      <div style="display: flex; gap: 4px;">
        <button class="btn btn-sm btn-view-sprite" style="font-size: 11px; padding: 3px 8px; border: 1px solid var(--color-accent); color: #c7d2fe;">👁️ Просмотр</button>
        <button class="btn btn-sm btn-edit-sprite" style="font-size: 11px; padding: 3px 8px; background: rgba(20, 184, 166, 0.15); border: 1px solid #14b8a6; color: #2dd4bf;" title="Открыть спрайт в Pixel Animator Pro">✏️ В редактор</button>
      </div>
    `;

    const selectAction = () => {
      viewSpriteSheet(s);
    };

    item.addEventListener('click', selectAction);
    const btn = item.querySelector('.btn-view-sprite');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectAction();
      });
    }

    const btnEditSp = item.querySelector('.btn-edit-sprite');
    if (btnEditSp) {
      btnEditSp.addEventListener('click', (e) => {
        e.stopPropagation();
        const baseName = s.name.replace(/\.[^/.]+$/, '');
        if (window.pixelEditor) {
          window.pixelEditor.open(baseName);
        }
      });
    }

    spriteList.appendChild(item);
  });
}

// Display sprite sheet in preview canvas and bottom inspector
function viewSpriteSheet(s) {
  // Highlight in list
  document.querySelectorAll('.sprite-item').forEach(el => el.classList.remove('active'));
  const allItems = spriteList.querySelectorAll('.sprite-item');
  state.sprites.forEach((sp, idx) => {
    if (sp.name === s.name && allItems[idx]) {
      allItems[idx].classList.add('active');
    }
  });

  // Find clip or create temporary preview clip
  const clips = (state.currentAnimset && state.currentAnimset.clips) ? state.currentAnimset.clips : [];
  let clip = clips.find(c => {
    const clean = (c.file || '').replace(/^sprites\//, '').replace(/^clips\//, '');
    return clean === s.name || c.file === s.name;
  });

  if (!clip) {
    const rawBase = s.name.replace(/\.[^/.]+$/, '');
    clip = {
      name: rawBase,
      file: `sprites/${s.name}`,
      format: 'sprite',
      loops: true,
      fps_milli: 8000,
      seat_milli: 52000
    };
  }

  state.sequenceQueue = [];
  state.sequenceStep = 0;
  state.sequenceLoopCount = 0;
  state.currentClip = clip;
  state.currentClipName = clip.name;
  state.currentFrame = 0;

  playingClipTitle.textContent = `Спрайт: ${s.name}`;
  loadSpriteImage(s.name);
  showToast(`Просмотр спрайт-листа: ${s.name}`, 'info');
}

// Render clips list
function renderClipsList() {
  clipsList.innerHTML = '';
  const clips = state.currentAnimset.clips || [];

  clips.forEach(clip => {
    const item = document.createElement('div');
    item.className = `clip-item ${clip.name === state.currentClipName ? 'active' : ''}`;
    const fps = clip.fps_milli ? (clip.fps_milli / 1000).toFixed(1) : '10';
    const seat = clip.seat_milli ? `${clip.seat_milli / 1000}px` : 'auto';
    const isBuiltin = state.currentCharacter && state.currentCharacter.is_builtin;

    item.innerHTML = `
      <div>
        <div class="clip-name">${clip.name}</div>
        <div class="clip-info">${clip.file} · ${fps} FPS · ${clip.loops ? 'Повтор' : '1 раз'} · Seat: ${seat}</div>
      </div>
      <div style="display: flex; gap: 4px; align-items: center;">
        <button class="btn btn-sm" data-action="play">▶ Играть</button>
        <button class="btn btn-sm" data-action="edit-pixel" style="background: rgba(20, 184, 166, 0.15); border: 1px solid #14b8a6; color: #2dd4bf; padding: 4px 8px; font-weight: 600;" title="Открыть и покадрово редактировать по пикселям">✏️ В редактор</button>
        ${!isBuiltin ? `<button class="btn btn-sm btn-danger" data-action="delete" title="Удалить клип" style="padding: 4px 6px;">✕</button>` : ''}
      </div>
    `;

    item.querySelector('[data-action="play"]').addEventListener('click', (e) => {
      e.stopPropagation();
      setPlayingClip(clip.name);
    });

    const btnEditPixel = item.querySelector('[data-action="edit-pixel"]');
    if (btnEditPixel) {
      btnEditPixel.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.pixelEditor) {
          window.pixelEditor.open(clip.name);
        }
      });
    }

    const btnDel = item.querySelector('[data-action="delete"]');
    if (btnDel) {
      btnDel.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (await showConfirm(`Удалить клип '${clip.name}'?`, 'Удаление клипа')) {
          state.currentAnimset.clips = state.currentAnimset.clips.filter(c => c.name !== clip.name);
          renderClipsList();
          if (state.currentClipName === clip.name) {
            setPlayingClip(state.currentAnimset.clips[0] ? state.currentAnimset.clips[0].name : 'idle');
          }
          showToast(`Клип '${clip.name}' удален. Нажмите 'Сохранить всё', чтобы применить.`, 'info');
        }
      });
    }

    item.addEventListener('click', () => {
      setPlayingClip(clip.name);
    });

    clipsList.appendChild(item);
  });
}

const STANDARD_INCOMING_TRIGGERS = [
  { id: 'dragged', label: 'dragged — Захват курсором (перетягивание)', desc: 'Захват и перемещение персонажа мышью' },
  { id: 'head_stroke_start', label: 'head_stroke_start — Погладить по голове (ласка)', desc: 'Курсор гладит персонажа по голове' },
  { id: 'idle_timeout', label: 'idle_timeout — Долгое бездействие (сон)', desc: 'Тайм-аут покоя' },
  { id: 'launched', label: 'launched — Запуск Astra / появление', desc: '1 раз при старте программы (приветствие)' },
  { id: 'action_start', label: 'action_start — Голосовой ответ / выполнение задачи', desc: 'Начало ответа ассистента' },
  { id: 'action_end', label: 'action_end — Завершение ответа ассистента', desc: 'Конец ответа или задачи' },
  { id: 'speech_recognized', label: 'speech_recognized — Ассистент услышал голос', desc: 'Голосовой ввод' },
  { id: 'sit', label: 'sit — Посадка на край окна или полку', desc: 'Сел на заголовок окна' },
  { id: 'heart_cheer', label: 'heart_cheer — Радость / похвала', desc: 'Реакция на похвалу пользователя' },
  { id: 'right_click', label: 'right_click — Правый клик мыши', desc: 'Нажатие правой кнопки мыши' },
  { id: 'lock_state_changed', label: 'lock_state_changed — Блокировка экрана (Win+L)', desc: 'Системное событие' },
  { id: 'window_focus', label: 'window_focus — Смена активного окна Windows', desc: 'Фокус приложения' },
  { id: 'music_slow', label: 'music_slow — Медленная спокойная музыка', desc: 'Медленный ритм' },
  { id: 'music_mid', label: 'music_mid — Ритмичная музыка', desc: 'Средний ритм' },
  { id: 'music_fast', label: 'music_fast — Быстрая энергичная музыка', desc: 'Быстрый ритм' },
  { id: 'reminder_start', label: 'reminder_start — Сработало напоминание', desc: 'Таймер или напоминание' },
  { id: 'walk_start', label: 'walk_start — Начало самостоятельной прогулки', desc: 'Прогулка по экрану' },
  { id: 'custom', label: 'Свой триггер...', desc: 'Пользовательское событие' }
];

const STANDARD_OUTGOING_EVENTS = [
  { id: 'any_input', label: 'any_input — Любое действие / клик (прерывание)' },
  { id: 'clip_finished', label: 'clip_finished — Окончание клипа (для loop=false)' },
  { id: 'drag_end', label: 'drag_end — Отпустили курсор мыши' },
  { id: 'head_stroke_end', label: 'head_stroke_end — Закончили гладить курсором' },
  { id: 'head_stroke_start', label: 'head_stroke_start — Погладить по голове' },
  { id: 'heart_cheer', label: 'heart_cheer — Радость / сердечко' },
  { id: 'action_end', label: 'action_end — Завершение ответа ассистента' },
  { id: 'action_start', label: 'action_start — Голосовой ответ / выполнение задачи' },
  { id: 'unsit', label: 'unsit — Персонаж встал с края окна' },
  { id: 'sit', label: 'sit — Посадка на край окна' },
  { id: 'walk_end', label: 'walk_end — Персонаж закончил идти' },
  { id: 'walk_start', label: 'walk_start — Прогулка по окну' },
  { id: 'music_slow', label: 'music_slow — Медленная музыка' },
  { id: 'music_mid', label: 'music_mid — Ритмичная музыка' },
  { id: 'music_fast', label: 'music_fast — Быстрая музыка' },
  { id: 'music_stop', label: 'music_stop — Музыка остановилась' },
  { id: 'reminder_start', label: 'reminder_start — Сработало напоминание' },
  { id: 'reminder_end', label: 'reminder_end — Напоминание закрыто' },
  { id: 'idle_timeout', label: 'idle_timeout — Долгое бездействие' },
  { id: 'dragged', label: 'dragged — Захват мышью во время этого состояния' },
  { id: 'right_click', label: 'right_click — Правый клик мыши' },
  { id: 'launched', label: 'launched — Старт Astra' },
  { id: 'custom', label: 'Свой триггер...' }
];

function formatTriggerLabel(id) {
  const map = {
    'dragged': 'Захват мышью',
    'drag_end': 'Отпустили мышь',
    'head_stroke_start': 'Погладить по голове',
    'head_stroke_end': 'Закончили гладить',
    'idle_timeout': 'Бездействие (сон)',
    'launched': 'Старт Astra',
    'action_start': 'Речь/действие',
    'action_end': 'Конец речи/действия',
    'sit': 'Посадка на окно',
    'unsit': 'Встал с окна',
    'walk_start': 'Начало шага',
    'walk_end': 'Конец шага',
    'music_slow': 'Медленная музыка',
    'music_mid': 'Ритмичная музыка',
    'music_fast': 'Быстрая музыка',
    'music_stop': 'Музыка выключена',
    'reminder_start': 'Напоминание',
    'reminder_end': 'Напоминание закрыто',
    'heart_cheer': 'Радость / сердечки',
    'speech_recognized': 'Услышал голос',
    'lock_state_changed': 'Блокировка экрана',
    'window_focus': 'Смена окна',
    'right_click': 'Правый клик',
    'any_input': 'Любое действие',
    'clip_finished': 'Окончание клипа'
  };
  return map[id] || id;
}

// Render Astra states list
function renderStatesList() {
  statesList.innerHTML = '';
  const states = state.currentAnimset ? (state.currentAnimset.states || []) : [];
  const isBuiltin = state.currentCharacter && state.currentCharacter.is_builtin;

  if (states.length === 0) {
    statesList.innerHTML = `
      <div style="padding: 16px; text-align: center; color: var(--color-text-muted); font-size: 12px;">
        Нет настроенных состояний. Нажмите "+ Добавить состояние", чтобы создать новое!
      </div>
    `;
    return;
  }

  states.forEach(s => {
    const card = document.createElement('div');
    card.className = 'state-card';

    // Sequence representation (Intro -> Main -> Outro)
    let seqHtml = '';
    if (s.start) {
      seqHtml += `<span class="seq-step intro" title="Входная анимация (intro)">🏁 <b>${s.start}</b></span> <span class="seq-arrow">➔</span> `;
    }
    let mainClipHtml = '';
    if (s.variants && s.variants.length > 0) {
      const varNames = s.variants.map(v => v.clip).join(', ');
      mainClipHtml = `<span class="seq-step main" title="Вариации: ${varNames}">🔀 <b>${s.name}</b> (${s.variants.length} вар.)</span>`;
    } else {
      const mainClip = s.clip || (s.plays && s.plays[0] ? s.plays[0].clip : s.name);
      const loopBadge = (s.loop === false) ? '<span style="font-size: 9px; opacity: 0.8; margin-left: 2px;">(1 раз)</span>' : '';
      mainClipHtml = `<span class="seq-step main" title="Основная анимация">⭐ <b>${mainClip}</b>${loopBadge}</span>`;
    }
    seqHtml += mainClipHtml;
    if (s.end) {
      seqHtml += ` <span class="seq-arrow">➔</span> <span class="seq-step outro" title="Выходная анимация (outro)">🏁 <b>${s.end}</b></span>`;
    }

    // Incoming triggers (Who leads into this state)
    const incomingTriggers = [];
    (state.currentAnimset.states || []).forEach(st => {
      (st.transitions || []).forEach(t => {
        if (t.to === s.name) {
          incomingTriggers.push({ on: t.on, from: st.name });
        }
      });
    });

    const groupedIncoming = {};
    incomingTriggers.forEach(it => {
      if (!groupedIncoming[it.on]) groupedIncoming[it.on] = [];
      if (!groupedIncoming[it.on].includes(it.from)) groupedIncoming[it.on].push(it.from);
    });

    let incomingHtml = '';
    const incomingKeys = Object.keys(groupedIncoming);
    if (incomingKeys.length > 0) {
      incomingHtml = incomingKeys.map(ev => {
        const fromList = groupedIncoming[ev].join(', ');
        const label = formatTriggerLabel(ev);
        return `<span class="trans-tag" style="border-color: #3b82f6; background: rgba(59, 130, 246, 0.12); color: #93c5fd;" title="Событие '${ev}' переключает в '${s.name}' из состояний: ${fromList}">⚡ <b>${ev}</b> <span style="font-size: 10px; opacity: 0.85;">(${label})</span></span>`;
      }).join('');
    } else {
      incomingHtml = '<span style="font-size: 11px; color: var(--color-text-muted);">Без автотриггеров (ручной запуск или скрипт)</span>';
    }

    // Outgoing transitions tags
    const trans = s.transitions || [];
    let transHtml = '';
    if (trans.length > 0) {
      transHtml = trans.map(t => {
        const label = formatTriggerLabel(t.on);
        return `<span class="trans-tag" title="Событие '${t.on}' переключает в '${t.to}'">➔ <b>${t.on}</b> <span style="font-size: 10px; opacity: 0.8;">(${label})</span> ➔ <b>${t.to}</b></span>`;
      }).join('');
    } else {
      transHtml = '<span style="font-size: 11px; color: var(--color-text-muted);">Переходы не настроены</span>';
    }

    card.innerHTML = `
      <div class="state-card-header">
        <div class="state-title-wrap">
          <span class="badge badge-accent" style="font-weight: 600; font-size: 12px;">${s.name}</span>
          ${s.name === 'idle' ? '<span class="badge badge-builtin" style="font-size: 9px;">По умолчанию (Default)</span>' : ''}
        </div>
        <div style="display: flex; gap: 4px; align-items: center;">
          <button class="btn btn-sm" data-action="test" title="Проиграть цепочку анимаций в окне" style="padding: 4px 8px; font-size: 11px;">▶ Тест</button>
          <button class="btn btn-sm btn-screen-cue" data-action="live-test" title="Запустить анимацию на компаньоне на рабочем столе" style="padding: 4px 8px; font-size: 11px;">🖥️ На экране</button>
          <button class="btn btn-sm btn-primary" data-action="edit" title="Настроить триггеры и связки" style="padding: 4px 8px; font-size: 11px;">✏️ Настроить</button>
          ${(!isBuiltin && s.name !== 'idle') ? `<button class="btn btn-sm btn-danger" data-action="delete" title="Удалить состояние" style="padding: 4px 6px; font-size: 11px;">✕</button>` : ''}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 4px;">
        <div style="font-size: 11px; color: var(--color-text-muted); font-weight: 500;">🎬 Цепочка воспроизведения:</div>
        <div class="seq-flow">
          ${seqHtml}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 4px;">
        <div style="font-size: 11px; color: #93c5fd; font-weight: 500;">⚡ Триггеры запуска (когда включается):</div>
        <div class="trans-tag-list">
          ${incomingHtml}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 4px;">
        <div style="font-size: 11px; color: var(--color-text-muted); font-weight: 500;">➔ Переходы (куда переключается):</div>
        <div class="trans-tag-list">
          ${transHtml}
        </div>
      </div>
    `;

    card.querySelector('[data-action="test"]').addEventListener('click', (e) => {
      e.stopPropagation();
      playStateSequence(s);
    });

    card.querySelector('[data-action="live-test"]').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerDesktopCompanionAnimation(s.name, 'state');
    });

    card.querySelector('[data-action="edit"]').addEventListener('click', (e) => {
      e.stopPropagation();
      openStateChoiceModal(s, false);
    });

    const btnDel = card.querySelector('[data-action="delete"]');
    if (btnDel) {
      btnDel.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteState(s.name);
      });
    }

    statesList.appendChild(card);
  });
}

// Play sequence for a state (e.g. start -> clip -> end -> return to idle)
function playStateSequence(s) {
  if (!s) return;
  state.currentStateName = s.name || state.currentStateName;
  const mainClip = s.clip || (s.variants && s.variants[0] ? s.variants[0].clip : null) || (s.plays && s.plays[0] ? s.plays[0].clip : s.name);
  const queue = [];

  if (s.start) {
    queue.push({ clipName: s.start, loops: false, maxLoops: 1 });
  }

  const isLooped = (s.loop !== false);
  // In sequence test mode, play looped animation twice to demonstrate loop & outro transition
  queue.push({ clipName: mainClip, loops: isLooped, maxLoops: isLooped ? 2 : 1 });

  if (s.end) {
    queue.push({ clipName: s.end, loops: false, maxLoops: 1 });
  }

  state.sequenceQueue = queue;
  state.sequenceStep = 0;
  state.sequenceLoopCount = 0;

  if (queue.length > 0) {
    const queueNames = queue.map(q => q.clipName).join(' ➔ ');
    showToast(`Тест цепочки: ${queueNames}`, 'info');
    setPlayingClip(queue[0].clipName, true);
  }
}

// Switch current playing clip
function setPlayingClip(clipName, isSequenceStep = false) {
  if (!isSequenceStep) {
    state.sequenceQueue = [];
    state.sequenceStep = 0;
    state.sequenceLoopCount = 0;
    state.currentStateName = clipName;
  }

  state.currentClipName = clipName;
  const clips = state.currentAnimset ? (state.currentAnimset.clips || []) : [];
  state.currentClip = clips.find(c => c.name === clipName) || clips[0] || null;

  if (state.currentClip) {
    playingClipTitle.textContent = state.currentClip.name;
    const rawFile = state.currentClip.file || `${clipName}.png`;
    const cleanFile = rawFile.replace(/^sprites\//, '').replace(/^clips\//, '');
    loadSpriteImage(cleanFile);
  }

  // Highlight in clips list
  document.querySelectorAll('.clip-item').forEach(el => {
    const nameEl = el.querySelector('.clip-name');
    if (nameEl && nameEl.textContent === clipName) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });
}

// Trigger state by name
function triggerState(stateName) {
  if (!state.currentAnimset) return;
  state.currentStateName = stateName;
  const states = state.currentAnimset.states || [];
  const stateObj = states.find(s => s.name === stateName);

  if (stateObj) {
    playStateSequence(stateObj);
  } else {
    setPlayingClip(stateName);
  }

  // Update active state trigger button
  document.querySelectorAll('.state-trigger-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.state === stateName);
  });
}

const QUICK_TRIGGER_IDS = [
  'dragged',
  'head_stroke_start',
  'heart_cheer',
  'idle_timeout',
  'launched',
  'action_start',
  'action_end',
  'sit',
  'right_click',
  'music_fast',
  'music_slow',
  'reminder_start',
  'walk_start'
];

// Open State Mode Choice Modal (Quick vs Advanced)
function openStateChoiceModal(s = null, isNew = false) {
  if (state.currentCharacter && state.currentCharacter.is_builtin) {
    showToast('Встроенного персонажа нельзя изменять. Сначала клонируйте его кнопкой "Клонировать 2D Nayu"!', 'error');
    return;
  }

  const clips = (state.currentAnimset && state.currentAnimset.clips) ? state.currentAnimset.clips : [];
  if (clips.length === 0) {
    showToast('Сначала создайте хотя бы один клип в анимационном наборе!', 'error');
    return;
  }

  state.pendingEditState = s ? JSON.parse(JSON.stringify(s)) : null;
  state.pendingIsNew = isNew;

  if (stateChoiceModalTitle) {
    stateChoiceModalTitle.textContent = (isNew || !s)
      ? '✨ Добавить новое состояние'
      : `⚙️ Настройка состояния: ${s.name}`;
  }

  stateChoiceModal.style.display = 'flex';
}

// Open Quick State Modal
function openQuickStateModal(s = null, isNew = false) {
  if (state.currentCharacter && state.currentCharacter.is_builtin) {
    showToast('Встроенного персонажа нельзя изменять. Сначала клонируйте его кнопкой "Клонировать 2D Nayu"!', 'error');
    return;
  }

  const clips = (state.currentAnimset && state.currentAnimset.clips) ? state.currentAnimset.clips : [];
  if (clips.length === 0) {
    showToast('Сначала создайте хотя бы один клип в анимационном наборе!', 'error');
    return;
  }

  // Populate clip dropdowns
  [quickStateStartSelect, quickStateEndSelect].forEach(select => {
    select.innerHTML = '<option value="">(Без дополнительной анимации)</option>';
    clips.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.name} (${c.loops ? 'повтор' : '1 раз'}, ${c.file})`;
      select.appendChild(opt);
    });
  });

  quickStateClipSelect.innerHTML = '';
  clips.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = `${c.name} (${c.loops ? 'повтор' : '1 раз'}, ${c.file})`;
    quickStateClipSelect.appendChild(opt);
  });

  if (isNew || !s) {
    quickStateModalTitle.textContent = '⚡ Быстрая настройка: Новое состояние';
    quickStateOrigNameInput.value = '';
    quickStateNameInput.value = '';
    quickStateNameInput.disabled = false;
    quickStateStartSelect.value = '';
    quickStateClipSelect.value = clips[0] ? clips[0].name : '';
    quickStateLoopInput.checked = true;
    quickStateEndSelect.value = '';

    // Uncheck all quick triggers
    QUICK_TRIGGER_IDS.forEach(trigId => {
      const cb = document.getElementById(`qtrig_${trigId}`);
      const tile = document.getElementById(`tile_${trigId}`);
      if (cb) cb.checked = false;
      if (tile) tile.classList.remove('checked');
    });
    quickCustomTriggerInput.value = '';
  } else {
    quickStateModalTitle.textContent = `⚡ Быстрая настройка состояния: ${s.name}`;
    quickStateOrigNameInput.value = s.name;
    quickStateNameInput.value = s.name;
    quickStateNameInput.disabled = (s.name === 'idle');
    quickStateStartSelect.value = s.start || '';

    const mainClip = s.clip || (s.variants && s.variants[0] ? s.variants[0].clip : null) || (s.plays && s.plays[0] ? s.plays[0].clip : s.name);
    const hasMainClip = clips.some(c => c.name === mainClip);
    quickStateClipSelect.value = hasMainClip ? mainClip : (clips[0] ? clips[0].name : '');
    quickStateLoopInput.checked = (s.loop !== false);
    quickStateEndSelect.value = s.end || '';

    // Find incoming triggers across states
    const incoming = [];
    (state.currentAnimset.states || []).forEach(st => {
      (st.transitions || []).forEach(t => {
        if (t.to === s.name) {
          incoming.push(t.on);
        }
      });
    });

    const customTriggers = [];
    QUICK_TRIGGER_IDS.forEach(trigId => {
      const isChecked = incoming.includes(trigId);
      const cb = document.getElementById(`qtrig_${trigId}`);
      const tile = document.getElementById(`tile_${trigId}`);
      if (cb) cb.checked = isChecked;
      if (tile) tile.classList.toggle('checked', isChecked);
    });

    incoming.forEach(t => {
      if (!QUICK_TRIGGER_IDS.includes(t) && !customTriggers.includes(t)) {
        customTriggers.push(t);
      }
    });
    quickCustomTriggerInput.value = customTriggers.join(', ');
  }

  quickStateModal.style.display = 'flex';
  if (isNew) quickStateNameInput.focus();
}

// Save state from Quick Modal
function saveQuickStateModal() {
  const origName = quickStateOrigNameInput.value.trim();
  const rawName = quickStateNameInput.value.trim();
  if (!rawName) {
    showToast('Укажите имя состояния (например: sleep, cheer, dance)', 'error');
    return;
  }

  const sName = (origName === 'idle') ? 'idle' : (sanitizeIdentifier(rawName) || rawName.toLowerCase());
  const isLoop = quickStateLoopInput.checked;
  const mainClip = quickStateClipSelect.value || sName;

  // Collect checked triggers
  const chosenTriggers = [];
  QUICK_TRIGGER_IDS.forEach(trigId => {
    const cb = document.getElementById(`qtrig_${trigId}`);
    if (cb && cb.checked) {
      chosenTriggers.push(trigId);
    }
  });

  const customVal = quickCustomTriggerInput.value.trim();
  if (customVal) {
    customVal.split(/[,;\s]+/).forEach(ct => {
      const cleanCt = ct.trim();
      if (cleanCt && !chosenTriggers.includes(cleanCt)) {
        chosenTriggers.push(cleanCt);
      }
    });
  }

  // Look up existing state first so we NEVER wipe existing transitions on idle/sit/custom states
  let existingState = null;
  if (!state.currentAnimset.states) state.currentAnimset.states = [];
  const existingIdx = state.currentAnimset.states.findIndex(st => st.name === (origName || sName));
  if (existingIdx >= 0) {
    existingState = state.currentAnimset.states[existingIdx];
  }

  let outgoingTransitions = [];
  if (existingState && Array.isArray(existingState.transitions) && existingState.transitions.length > 0) {
    outgoingTransitions = existingState.transitions.map(t => ({ on: t.on, to: t.to }));
    if (sName !== 'idle' && !isLoop && !outgoingTransitions.some(t => t.on === 'clip_finished')) {
      outgoingTransitions.unshift({ on: 'clip_finished', to: 'idle' });
    }
  } else if (sName === 'drag') {
    outgoingTransitions.push({ on: 'drag_end', to: 'idle' });
    outgoingTransitions.push({ on: 'any_input', to: 'idle' });
  } else if (sName === 'idle') {
    // Idle transitions outwards only on triggers to other states
  } else {
    if (!isLoop) {
      outgoingTransitions.push({ on: 'clip_finished', to: 'idle' });
    }
    outgoingTransitions.push({ on: 'any_input', to: 'idle' });
  }

  const updatedState = Object.assign({}, existingState || {}, {
    name: sName,
    loop: isLoop,
    start: quickStateStartSelect.value || undefined,
    end: quickStateEndSelect.value || undefined,
    transitions: outgoingTransitions
  });
  if (!existingState || !existingState.variants) {
    updatedState.clip = mainClip;
  }

  if (existingIdx >= 0) {
    state.currentAnimset.states[existingIdx] = updatedState;
  } else {
    state.currentAnimset.states.push(updatedState);
  }

  // Update incoming triggers across animset states
  const targetId = origName || sName;
  // 1. Remove previous incoming transitions to targetId
  state.currentAnimset.states.forEach(st => {
    if (st.transitions) {
      st.transitions = st.transitions.filter(t => t.to !== targetId);
    }
  });

  // 2. Add newly selected incoming triggers
  chosenTriggers.forEach(evt => {
    let idleSt = state.currentAnimset.states.find(st => st.name === 'idle');
    if (!idleSt) {
      idleSt = { name: 'idle', clip: 'idle', loop: true, transitions: [] };
      state.currentAnimset.states.unshift(idleSt);
    }
    if (!idleSt.transitions) idleSt.transitions = [];
    if (!idleSt.transitions.some(t => t.on === evt && t.to === sName)) {
      idleSt.transitions.push({ on: evt, to: sName });
    }

    let sitSt = state.currentAnimset.states.find(st => st.name === 'sit');
    if (sitSt && sName !== 'sit') {
      if (!sitSt.transitions) sitSt.transitions = [];
      if (!sitSt.transitions.some(t => t.on === evt && t.to === sName)) {
        sitSt.transitions.push({ on: evt, to: sName });
      }
    }
  });

  quickStateModal.style.display = 'none';
  renderStatesList();
  showToast(`Состояние '${sName}' сохранено! Нажмите 'Сохранить всё', чтобы применить к Astra.`, 'success');
}

// Open State Modal for Creating or Editing (Advanced Mode)
function openStateModal(s = null, isNew = false) {
  if (state.currentCharacter && state.currentCharacter.is_builtin) {
    showToast('Встроенного персонажа нельзя изменять. Сначала клонируйте его кнопкой "Клонировать 2D Nayu"!', 'error');
    return;
  }

  const clips = (state.currentAnimset && state.currentAnimset.clips) ? state.currentAnimset.clips : [];
  if (clips.length === 0) {
    showToast('Сначала создайте хотя бы один клип в анимационном наборе!', 'error');
    return;
  }

  // Populate clip dropdowns
  [stateStartSelect, stateEndSelect].forEach(select => {
    select.innerHTML = '<option value="">(Без дополнительной анимации)</option>';
    clips.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.name} (${c.loops ? 'повтор' : '1 раз'}, ${c.file})`;
      select.appendChild(opt);
    });
  });

  stateClipSelect.innerHTML = '';
  clips.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = `${c.name} (${c.loops ? 'повтор' : '1 раз'}, ${c.file})`;
    stateClipSelect.appendChild(opt);
  });

  stateIncomingTriggersList.innerHTML = '';
  stateTransitionsList.innerHTML = '';



  if (isNew || !s) {
    stateModalTitle.textContent = '🛠️ Расширенная настройка: Новое состояние';
    stateOrigNameInput.value = '';
    stateNameInput.value = '';
    stateNameInput.disabled = false;
    stateStartSelect.value = '';
    stateClipSelect.value = clips[0] ? clips[0].name : '';
    stateLoopInput.checked = true;
    stateEndSelect.value = '';

    // Add default triggers for a new state
    addIncomingTriggerRow('dragged', 'idle');
    addTransitionRow('any_input', 'idle');
  } else {
    stateModalTitle.textContent = `🛠️ Расширенная настройка: ${s.name}`;
    stateOrigNameInput.value = s.name;
    stateNameInput.value = s.name;
    stateNameInput.disabled = (s.name === 'idle');
    stateStartSelect.value = s.start || '';

    const mainClip = s.clip || (s.variants && s.variants[0] ? s.variants[0].clip : null) || (s.plays && s.plays[0] ? s.plays[0].clip : s.name);
    const hasMainClip = clips.some(c => c.name === mainClip);
    stateClipSelect.value = hasMainClip ? mainClip : (clips[0] ? clips[0].name : '');
    stateLoopInput.checked = (s.loop !== false);
    stateEndSelect.value = s.end || '';

    // Populate incoming triggers (grouped by event to avoid duplicate rows)
    const incomingMap = new Map();
    (state.currentAnimset.states || []).forEach(st => {
      (st.transitions || []).forEach(t => {
        if (t.to === s.name) {
          if (!incomingMap.has(t.on)) {
            incomingMap.set(t.on, new Set());
          }
          incomingMap.get(t.on).add(st.name);
        }
      });
    });

    if (incomingMap.size > 0) {
      incomingMap.forEach((sourcesSet, onEvent) => {
        let source = 'idle';
        if (sourcesSet.has('idle') && sourcesSet.has('sit')) {
          source = 'all';
        } else if (sourcesSet.has('idle')) {
          source = 'idle';
        } else if (sourcesSet.has('sit')) {
          source = 'sit';
        } else {
          source = Array.from(sourcesSet)[0];
        }
        addIncomingTriggerRow(onEvent, source);
      });
    }

    // Populate outgoing transitions
    const trans = s.transitions || [];
    trans.forEach(t => {
      addTransitionRow(t.on, t.to);
    });
  }

  stateModal.style.display = 'flex';
  if (isNew) stateNameInput.focus();
}

// Add an incoming trigger row to the modal
function addIncomingTriggerRow(selectedEvent = 'dragged', selectedSource = 'idle') {
  const row = document.createElement('div');
  row.className = 'trigger-row';

  const states = state.currentAnimset ? (state.currentAnimset.states || []) : [];
  const stateNames = states.map(st => st.name);
  if (!stateNames.includes('idle')) stateNames.unshift('idle');
  if (selectedSource && selectedSource !== 'all' && !stateNames.includes(selectedSource)) {
    stateNames.push(selectedSource);
  }

  let isCustom = !STANDARD_INCOMING_TRIGGERS.some(e => e.id === selectedEvent);
  let eventOptionsHtml = STANDARD_INCOMING_TRIGGERS.map(e => `
    <option value="${e.id}" ${(!isCustom && e.id === selectedEvent) || (isCustom && e.id === 'custom') ? 'selected' : ''}>${e.label}</option>
  `).join('');

  let sourceOptionsHtml = `
    <option value="all" ${selectedSource === 'all' ? 'selected' : ''}>🌐 Из любых состояний</option>
    <option value="idle" ${selectedSource === 'idle' ? 'selected' : ''}>🛋️ Только из покоя (idle)</option>
    ${stateNames.filter(n => n !== 'idle').map(st => `
      <option value="${st}" ${st === selectedSource ? 'selected' : ''}>➔ Из состояния: ${st}</option>
    `).join('')}
  `;

  row.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 4px; flex: 2.2;">
      <select class="form-select trigger-event-select" style="font-size: 11px;">
        ${eventOptionsHtml}
      </select>
      <input type="text" class="form-input trigger-custom-input" placeholder="Имя события (латиница)" value="${isCustom ? selectedEvent : ''}" style="font-size: 11px; display: ${isCustom ? 'block' : 'none'};">
    </div>
    <div style="flex: 1.5;">
      <select class="form-select trigger-source-select" style="font-size: 11px;">
        ${sourceOptionsHtml}
      </select>
    </div>
    <button class="btn btn-sm btn-danger btn-del-trigger" type="button" title="Удалить этот триггер" style="padding: 4px 8px;">✕</button>
  `;

  const eventSelect = row.querySelector('.trigger-event-select');
  const customInput = row.querySelector('.trigger-custom-input');
  eventSelect.addEventListener('change', () => {
    if (eventSelect.value === 'custom') {
      customInput.style.display = 'block';
      customInput.focus();
    } else {
      customInput.style.display = 'none';
    }
  });

  row.querySelector('.btn-del-trigger').addEventListener('click', () => {
    row.remove();
  });

  stateIncomingTriggersList.appendChild(row);
}

// Add an outgoing transition row to the modal
function addTransitionRow(selectedOn = 'any_input', selectedTo = 'idle') {
  const row = document.createElement('div');
  row.className = 'trans-row';

  const states = state.currentAnimset ? (state.currentAnimset.states || []) : [];
  const stateNames = states.map(st => st.name);
  if (!stateNames.includes('idle')) stateNames.unshift('idle');
  if (selectedTo && !stateNames.includes(selectedTo)) {
    stateNames.push(selectedTo);
  }

  let isCustom = !STANDARD_OUTGOING_EVENTS.some(e => e.id === selectedOn);
  let eventSelectHtml = STANDARD_OUTGOING_EVENTS.map(e => `
    <option value="${e.id}" ${(!isCustom && e.id === selectedOn) || (isCustom && e.id === 'custom') ? 'selected' : ''}>${e.label}</option>
  `).join('');

  let targetOptionsHtml = stateNames.map(st => `
    <option value="${st}" ${st === selectedTo ? 'selected' : ''}>➔ ${st}</option>
  `).join('');

  row.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 4px; flex: 2.2;">
      <select class="form-select trans-event-select" style="font-size: 11px;">
        ${eventSelectHtml}
      </select>
      <input type="text" class="form-input trans-custom-input" placeholder="Имя события (латиница)" value="${isCustom ? selectedOn : ''}" style="font-size: 11px; display: ${isCustom ? 'block' : 'none'};">
    </div>
    <div style="flex: 1.5;">
      <select class="form-select trans-to-select" style="font-size: 11px;">
        ${targetOptionsHtml}
      </select>
    </div>
    <button class="btn btn-sm btn-danger btn-del-trans" type="button" title="Удалить этот переход" style="padding: 4px 8px;">✕</button>
  `;

  const eventSelect = row.querySelector('.trans-event-select');
  const customInput = row.querySelector('.trans-custom-input');
  eventSelect.addEventListener('change', () => {
    if (eventSelect.value === 'custom') {
      customInput.style.display = 'block';
      customInput.focus();
    } else {
      customInput.style.display = 'none';
    }
  });

  row.querySelector('.btn-del-trans').addEventListener('click', () => {
    row.remove();
  });

  stateTransitionsList.appendChild(row);
}

// Save state from modal into memory
function saveStateFromModal() {
  const origName = stateOrigNameInput.value.trim();
  const rawName = stateNameInput.value.trim();
  if (!rawName) {
    showToast('Укажите имя состояния (например: sleep, cheer, dance)', 'error');
    return;
  }

  const sName = (origName === 'idle') ? 'idle' : (sanitizeIdentifier(rawName) || rawName.toLowerCase());

  // Collect outgoing transitions
  const outgoingTransitions = [];
  stateTransitionsList.querySelectorAll('.trans-row').forEach(row => {
    const eventSelect = row.querySelector('.trans-event-select');
    const customInput = row.querySelector('.trans-custom-input');
    const toSelect = row.querySelector('.trans-to-select');

    let onEvent = eventSelect.value;
    if (onEvent === 'custom') {
      onEvent = customInput.value.trim();
    }

    const toState = toSelect.value.trim();
    if (onEvent && toState) {
      outgoingTransitions.push({ on: onEvent, to: toState });
    }
  });

  // Collect incoming triggers
  const incomingTriggers = [];
  stateIncomingTriggersList.querySelectorAll('.trigger-row').forEach(row => {
    const eventSelect = row.querySelector('.trigger-event-select');
    const customInput = row.querySelector('.trigger-custom-input');
    const sourceSelect = row.querySelector('.trigger-source-select');

    let onEvent = eventSelect.value;
    if (onEvent === 'custom') {
      onEvent = customInput.value.trim();
    }

    const source = sourceSelect.value.trim();
    if (onEvent && source) {
      incomingTriggers.push({ event: onEvent, source: source });
    }
  });

  const updatedState = {
    name: sName,
    clip: stateClipSelect.value || sName,
    loop: stateLoopInput.checked,
    start: stateStartSelect.value || undefined,
    end: stateEndSelect.value || undefined,
    transitions: outgoingTransitions
  };

  if (!state.currentAnimset.states) state.currentAnimset.states = [];
  const existingIdx = state.currentAnimset.states.findIndex(st => st.name === (origName || sName));
  if (existingIdx >= 0) {
    const prev = state.currentAnimset.states[existingIdx];
    state.currentAnimset.states[existingIdx] = Object.assign({}, prev, updatedState);
  } else {
    state.currentAnimset.states.push(updatedState);
  }

  // Update incoming triggers across animset states
  const targetId = origName || sName;
  // 1. Remove previous incoming transitions to targetId
  state.currentAnimset.states.forEach(st => {
    if (st.transitions) {
      st.transitions = st.transitions.filter(t => t.to !== targetId);
    }
  });

  // 2. Add newly configured incoming triggers
  incomingTriggers.forEach(it => {
    if (it.source === 'all') {
      let idleSt = state.currentAnimset.states.find(st => st.name === 'idle');
      if (!idleSt) {
        idleSt = { name: 'idle', clip: 'idle', loop: true, transitions: [] };
        state.currentAnimset.states.unshift(idleSt);
      }
      if (!idleSt.transitions) idleSt.transitions = [];
      if (!idleSt.transitions.some(t => t.on === it.event && t.to === sName)) {
        idleSt.transitions.push({ on: it.event, to: sName });
      }

      let sitSt = state.currentAnimset.states.find(st => st.name === 'sit');
      if (sitSt && sName !== 'sit') {
        if (!sitSt.transitions) sitSt.transitions = [];
        if (!sitSt.transitions.some(t => t.on === it.event && t.to === sName)) {
          sitSt.transitions.push({ on: it.event, to: sName });
        }
      }
    } else {
      let srcSt = state.currentAnimset.states.find(st => st.name === it.source);
      if (!srcSt && it.source === 'idle') {
        srcSt = { name: 'idle', clip: 'idle', loop: true, transitions: [] };
        state.currentAnimset.states.unshift(srcSt);
      }
      if (srcSt) {
        if (!srcSt.transitions) srcSt.transitions = [];
        if (!srcSt.transitions.some(t => t.on === it.event && t.to === sName)) {
          srcSt.transitions.push({ on: it.event, to: sName });
        }
      }
    }
  });

  stateModal.style.display = 'none';
  renderStatesList();
  showToast(`Состояние '${sName}' сохранено! Нажмите 'Сохранить всё', чтобы применить к Astra.`, 'success');
}

// Delete state
async function deleteState(stateName) {
  if (stateName === 'idle') {
    showToast('Состояние покоя (idle) нельзя удалить — оно базовое для Astra.', 'error');
    return;
  }

  if (await showConfirm(`Удалить состояние '${stateName}'?`, 'Удаление состояния')) {
    state.currentAnimset.states = (state.currentAnimset.states || []).filter(st => st.name !== stateName);

    // Remove transitions pointing to this state
    state.currentAnimset.states.forEach(st => {
      if (st.transitions) {
        st.transitions = st.transitions.filter(t => t.to !== stateName);
      }
    });

    renderStatesList();
    showToast(`Состояние '${stateName}' удалено. Не забудьте нажать 'Сохранить всё'!`, 'info');
  }
}

// Load sprite image into cache and image element
async function loadSpriteImage(filename) {
  const cleanFilename = filename.replace(/^sprites\//, '').replace(/^clips\//, '');
  const cacheKey = `${state.selectedCharacterId}:${cleanFilename}`;
  if (state.imageCache.has(cacheKey)) {
    onSpriteReady(cleanFilename);
    return;
  }

  try {
    const res = await astra.callBackend('get_sprite_data', {
      character_id: state.selectedCharacterId,
      path: cleanFilename
    });

    if (res && res.ok && res.data_url) {
      const img = new Image();
      img.src = res.data_url;
      img.onload = () => {
        state.imageCache.set(cacheKey, img);
        onSpriteReady(cleanFilename);
      };
    }
  } catch (err) {
    console.error('Failed to load sprite image:', err);
  }
}

function onSpriteReady(filename) {
  const cleanFilename = filename.replace(/^sprites\//, '').replace(/^clips\//, '');
  const cacheKey = `${state.selectedCharacterId}:${cleanFilename}`;
  const img = state.imageCache.get(cacheKey) || state.imageCache.get(cleanFilename) || state.imageCache.get(filename);
  if (!img) return;

  const frameSize = parseInt(inputFrameSize.value) || 64;
  const cols = Math.max(1, Math.floor(img.width / frameSize));
  const rows = Math.max(1, Math.floor(img.height / frameSize));
  const framesCount = Math.max(1, cols * rows);

  frameScrubber.max = framesCount - 1;
  state.currentFrame = 0;
  frameScrubber.value = 0;
  frameCounter.textContent = `Кадр 1 / ${framesCount}`;
  playingResolutionBadge.textContent = `${frameSize}x${frameSize} (${framesCount} кадров)`;
  sheetDimensionsLabel.textContent = `${img.width}x${img.height} px (${framesCount} кадров, сетка ${cols}x${rows})`;

  // Update seat indicator and inspectors
  updateSeatIndicator();
  drawSheetInspector();
  renderPreview();
}

function updateSeatIndicator() {
  if (!state.currentClip) return;
  const seatMilli = state.currentClip.seat_milli || 52000;
  const seatPx = seatMilli / 1000;
  seatIndicatorLabel.textContent = `Seat: ${seatPx}px`;

  const frameSize = parseInt(inputFrameSize.value) || 64;
  const zoom = state.zoom;
  const canvasHeight = frameSize * zoom;
  const topPos = (seatPx / frameSize) * canvasHeight;

  seatIndicator.style.top = `calc(50% - ${canvasHeight / 2}px + ${topPos}px)`;
  seatIndicator.style.display = state.showSeatLine ? 'flex' : 'none';
}

// Animation loop
function animationLoop(timestamp) {
  if (!state.lastFrameTime) state.lastFrameTime = timestamp;
  const delta = (timestamp - state.lastFrameTime) * state.playbackSpeed;
  state.lastFrameTime = timestamp;

  if (state.isPlaying && state.currentClip) {
    const fps = (state.currentClip.fps_milli ? state.currentClip.fps_milli / 1000 : 8);
    const frameDuration = 1000 / fps;

    state.elapsedTimeInFrame += delta;
    if (state.elapsedTimeInFrame >= frameDuration) {
      state.elapsedTimeInFrame = 0;
      stepFrame(1);
    }
  }

  renderPreview();
  requestAnimationFrame(animationLoop);
}

function stepFrame(dir) {
  const img = getActiveImage();
  if (!img) return;

  const frameSize = parseInt(inputFrameSize.value) || 64;
  const cols = Math.max(1, Math.floor(img.width / frameSize));
  const rows = Math.max(1, Math.floor(img.height / frameSize));
  const framesCount = Math.max(1, cols * rows);

  state.currentFrame += dir;
  if (state.currentFrame >= framesCount) {
    if (state.sequenceQueue && state.sequenceQueue.length > 0) {
      const curStep = state.sequenceQueue[state.sequenceStep];
      state.sequenceLoopCount++;
      if (curStep && curStep.loops && state.sequenceLoopCount < curStep.maxLoops) {
        state.currentFrame = 0;
      } else {
        // Advance to next sequence step
        state.sequenceStep++;
        state.sequenceLoopCount = 0;
        if (state.sequenceStep < state.sequenceQueue.length) {
          const nextStep = state.sequenceQueue[state.sequenceStep];
          setPlayingClip(nextStep.clipName, true);
          return;
        } else {
          // Finished entire sequence!
          state.sequenceQueue = [];
          state.sequenceStep = 0;
          state.sequenceLoopCount = 0;
          state.currentStateName = 'idle';
          document.querySelectorAll('.state-trigger-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.state === 'idle');
          });
          showToast('Тест цепочки завершён (возврат в idle)', 'info');
          setPlayingClip('idle', true);
          return;
        }
      }
    } else {
      state.currentFrame = 0;
    }
  } else if (state.currentFrame < 0) {
    state.currentFrame = framesCount - 1;
  }

  frameScrubber.max = framesCount - 1;
  frameScrubber.value = state.currentFrame;
  frameCounter.textContent = `Кадр ${state.currentFrame + 1} / ${framesCount}`;
  drawSheetInspector();
}

function getActiveImage() {
  if (!state.currentClip) return null;
  const rawFile = state.currentClip.file || '';
  const cleanFilename = rawFile.replace(/^sprites\//, '').replace(/^clips\//, '');
  const cacheKey = `${state.selectedCharacterId}:${cleanFilename}`;
  return state.imageCache.get(cacheKey) || state.imageCache.get(cleanFilename) || state.imageCache.get(rawFile) || null;
}

// Render Preview Canvas
function renderPreview() {
  const frameSize = parseInt(inputFrameSize.value) || 64;
  const zoom = state.zoom;
  const w = frameSize * zoom;
  const h = frameSize * zoom;

  if (previewCanvas.width !== w || previewCanvas.height !== h) {
    previewCanvas.width = w;
    previewCanvas.height = h;
  }

  ctxPreview.imageSmoothingEnabled = false;
  ctxPreview.clearRect(0, 0, w, h);

  const img = getActiveImage();
  if (!img) return;

  // Ground shadow
  if (state.showShadow) {
    ctxPreview.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctxPreview.beginPath();
    ctxPreview.ellipse(w / 2, h - 6 * zoom, 18 * zoom, 5 * zoom, 0, 0, Math.PI * 2);
    ctxPreview.fill();
  }

  const cols = Math.max(1, Math.floor(img.width / frameSize));
  const rows = Math.max(1, Math.floor(img.height / frameSize));
  const totalFrames = cols * rows;

  const currentFrame = state.currentFrame % totalFrames;
  const col = currentFrame % cols;
  const row = Math.floor(currentFrame / cols);

  const sx = col * frameSize;
  const sy = row * frameSize;
  const sw = frameSize;
  const sh = frameSize;

  ctxPreview.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  // Bounding box / Grid
  if (state.showGrid) {
    ctxPreview.strokeStyle = 'rgba(99, 102, 241, 0.6)';
    ctxPreview.lineWidth = 1;
    ctxPreview.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
}

// Draw full sheet inspector at bottom
function drawSheetInspector() {
  const img = getActiveImage();
  if (!img) return;

  const frameSize = parseInt(inputFrameSize.value) || 64;
  const cols = Math.max(1, Math.floor(img.width / frameSize));
  const rows = Math.max(1, Math.floor(img.height / frameSize));
  const totalFrames = cols * rows;

  sheetCanvas.width = img.width;
  sheetCanvas.height = img.height;

  ctxSheet.imageSmoothingEnabled = false;
  ctxSheet.clearRect(0, 0, img.width, img.height);
  ctxSheet.drawImage(img, 0, 0);

  // Highlight current frame in sheet
  const currentFrame = state.currentFrame % totalFrames;
  const col = currentFrame % cols;
  const row = Math.floor(currentFrame / cols);

  ctxSheet.strokeStyle = '#ef4444';
  ctxSheet.lineWidth = 2;
  ctxSheet.strokeRect(col * frameSize, row * frameSize, frameSize, frameSize);
}

// Tabs setup
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      if (targetId === 'tab-pixel-studio') {
        // Handled separately by Pixel Studio launch button; keep current left-panel tab intact
        return;
      }
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const target = document.getElementById(targetId);
      if (target) target.classList.add('active');
    });
  });
}

// Event Listeners setup
function setupEventListeners() {
  // Pixel Animator Pro Launch Buttons
  const btnOpenPixelStudio = document.getElementById('btnOpenPixelStudio');
  if (btnOpenPixelStudio) {
    btnOpenPixelStudio.addEventListener('click', () => {
      if (window.pixelEditor) {
        window.pixelEditor.open(state.currentClipName || 'idle');
      }
    });
  }

  const tabBtnPixelStudio = document.getElementById('tabBtnPixelStudio');
  if (tabBtnPixelStudio) {
    tabBtnPixelStudio.addEventListener('click', () => {
      if (window.pixelEditor) {
        window.pixelEditor.open(state.currentClipName || 'idle');
      }
    });
  }

  // Zoom
  document.querySelectorAll('.zoom-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.zoom-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.zoom = parseInt(btn.dataset.zoom) || 4;
      updateSeatIndicator();
    });
  });

  // State Triggers
  document.querySelectorAll('.state-trigger-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerState(btn.dataset.state);
    });
  });

  // Playback Controls
  btnPlayPause.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    btnPlayPause.textContent = state.isPlaying ? '⏸' : '▶';
  });

  btnPrevFrame.addEventListener('click', () => stepFrame(-1));
  btnNextFrame.addEventListener('click', () => stepFrame(1));

  frameScrubber.addEventListener('input', (e) => {
    state.currentFrame = parseInt(e.target.value) || 0;
    const img = getActiveImage();
    const frameSize = parseInt(inputFrameSize.value) || 64;
    const cols = img ? Math.max(1, Math.floor(img.width / frameSize)) : 1;
    const rows = img ? Math.max(1, Math.floor(img.height / frameSize)) : 1;
    const framesCount = cols * rows;
    frameCounter.textContent = `Кадр ${state.currentFrame + 1} / ${framesCount}`;
    drawSheetInspector();
  });

  selectSpeed.addEventListener('change', (e) => {
    state.playbackSpeed = parseFloat(e.target.value) || 1.0;
  });

  toggleGrid.addEventListener('change', (e) => {
    state.showGrid = e.target.checked;
  });

  toggleSeatLine.addEventListener('change', (e) => {
    state.showSeatLine = e.target.checked;
    updateSeatIndicator();
  });

  toggleShadow.addEventListener('change', (e) => {
    state.showShadow = e.target.checked;
  });

  // Clone Nayu 2D Modal Handlers
  function openCloneModal() {
    cloneCharName.value = 'Nayu (Кастомная)';
    cloneCharId.value = 'nayu-custom';
    cloneModal.style.display = 'flex';
    cloneCharName.focus();
    cloneCharName.select();
  }

  function closeCloneModal() {
    cloneModal.style.display = 'none';
  }

  btnCloneNayu.addEventListener('click', openCloneModal);
  btnCloseCloneModal.addEventListener('click', closeCloneModal);
  btnCancelClone.addEventListener('click', closeCloneModal);
  cloneModal.addEventListener('click', (e) => {
    if (e.target === cloneModal) closeCloneModal();
  });

  cloneCharName.addEventListener('input', () => {
    const slug = translitToSlug(cloneCharName.value.trim());
    cloneCharId.value = slug || 'nayu-custom';
  });

  btnConfirmClone.addEventListener('click', async () => {
    const name = cloneCharName.value.trim() || 'Nayu (Кастомная)';
    let id = cloneCharId.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!id) id = 'nayu-custom';

    try {
      showToast('Клонирование и подготовка спрайтов...', 'info');
      closeCloneModal();
      const res = await astra.callBackend('clone_builtin_character', {
        target_id: id,
        target_name: name
      });
      if (res && res.ok) {
        showToast(res.message, 'success');
        await refreshStatus();
        state.selectedCharacterId = res.character_id;
        renderCharacterList();
        await loadCharacter(res.character_id);
      } else {
        showToast(res ? res.error : 'Ошибка клонирования', 'error');
      }
    } catch (err) {
      showToast(`Ошибка: ${err.message}`, 'error');
    }
  });

  // Header Character Dropdown Selector
  if (headerCharSelect) {
    headerCharSelect.addEventListener('change', async (e) => {
      const newId = e.target.value;
      if (newId && newId !== state.selectedCharacterId) {
        state.selectedCharacterId = newId;
        renderCharacterList();
        await loadCharacter(newId);
        showToast(`В студии открыт: ${formatCharName(newId)}`, 'info');
      }
    });
  }

  // Set Active Character
  btnSetActive.addEventListener('click', async () => {
    if (!state.selectedCharacterId) return;
    try {
      showToast(`Надеваем ${formatCharName(state.selectedCharacterId)} на рабочий стол...`, 'info');
      const res = await astra.callBackend('set_active_character', { character_id: state.selectedCharacterId });
      if (res && res.ok) {
        showToast(res.message, 'success');
        state.activeCharacterId = state.selectedCharacterId;
        updateHeaderCharSelect();
        await refreshStatus();
        await loadCharacter(state.selectedCharacterId);
      } else {
        showToast(res ? res.error : 'Ошибка применения', 'error');
      }
    } catch (err) {
      showToast(`Ошибка: ${err.message}`, 'error');
    }
  });

  // Save All Changes
  btnSaveAll.addEventListener('click', async () => {
    if (!state.currentCharacter || state.currentCharacter.is_builtin) {
      showToast('Встроенного персонажа нельзя перезаписать. Клонируйте его кнопкой вверху!', 'error');
      return;
    }

    try {
      showToast('Сохранение изменений...', 'info');
      // Build animset toml object
      const animset = {
        name: `${inputCharName.value} Anims`,
        sprite: {
          frame: parseInt(inputFrameSize.value) || 64,
          scale_pct: parseInt(inputScalePct.value) || 400,
          fps_milli: (parseFloat(inputFpsMilli.value) || 10) * 1000,
          seat_offset_milli: (parseFloat(inputSeatOffset.value) || 0) * 1000,
        },
        clips: state.currentAnimset.clips || [],
        states: state.currentAnimset.states || [],
      };

      const res = await astra.callBackend('save_character_and_animset', {
        character_id: state.selectedCharacterId,
        name: inputCharName.value,
        animset: animset
      });

      if (res && res.ok) {
        showToast(res.message, 'success');
        await refreshStatus();
        await loadCharacter(state.selectedCharacterId);
      } else {
        showToast(res ? res.error : 'Ошибка сохранения', 'error');
      }
    } catch (err) {
      showToast(`Ошибка сохранения: ${err.message}`, 'error');
    }
  });

  // Click directly on bottom spritesheet inspector to jump to frame
  sheetCanvas.addEventListener('click', (e) => {
    const img = getActiveImage();
    if (!img) return;
    const rect = sheetCanvas.getBoundingClientRect();
    const scaleX = sheetCanvas.width / rect.width;
    const scaleY = sheetCanvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const frameSize = parseInt(inputFrameSize.value) || 64;
    const cols = Math.max(1, Math.floor(img.width / frameSize));
    const rows = Math.max(1, Math.floor(img.height / frameSize));
    const totalFrames = cols * rows;
    const col = Math.min(cols - 1, Math.max(0, Math.floor(x / frameSize)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(y / frameSize)));
    const idx = Math.min(totalFrames - 1, row * cols + col);
    state.currentFrame = idx;
    frameScrubber.max = totalFrames - 1;
    frameScrubber.value = idx;
    frameCounter.textContent = `Кадр ${idx + 1} / ${totalFrames}`;
    drawSheetInspector();
    renderPreview();
  });

  // Escape closes any open modal cleanly
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      [triggerGuideModal, stateModal, quickStateModal, stateChoiceModal, clipModal, cloneModal].forEach(m => {
        if (m && m.style.display === 'flex') {
          m.style.display = 'none';
        }
      });
    }
  });

  // Delete Character
  btnDeleteChar.addEventListener('click', async () => {
    if (await showConfirm(`Вы уверены, что хотите удалить персонажа '${state.selectedCharacterId}'? Это действие необратимо.`, 'Удаление персонажа')) {
      try {
        const res = await astra.callBackend('delete_character', { character_id: state.selectedCharacterId });
        if (res && res.ok) {
          showToast(res.message, 'success');
          state.imageCache.clear();
          state.selectedCharacterId = 'builtin:nayu-2d';
          await refreshStatus();
          await loadCharacter('builtin:nayu-2d');
        } else {
          showToast(res ? res.error : 'Ошибка удаления персонажа', 'error');
        }
      } catch (err) {
        showToast(`Ошибка удаления: ${err.message}`, 'error');
      }
    }
  });

  // Drag & Drop Upload
  spriteDropzone.addEventListener('click', () => fileInput.click());

  ['dragenter', 'dragover'].forEach(name => {
    spriteDropzone.addEventListener(name, (e) => {
      e.preventDefault();
      spriteDropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(name => {
    spriteDropzone.addEventListener(name, (e) => {
      e.preventDefault();
      spriteDropzone.classList.remove('dragover');
    });
  });

  spriteDropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) handleSpriteUpload(file);
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleSpriteUpload(file);
    e.target.value = '';
  });

  // Add Clip Modal Handlers
  function openClipModal() {
    if (state.currentCharacter && state.currentCharacter.is_builtin) {
      showToast('Встроенного персонажа нельзя изменять. Сначала клонируйте его кнопкой "Клонировать 2D Nayu"!', 'error');
      return;
    }

    clipNameInput.value = '';
    clipFpsInput.value = '8.0';
    clipSeatInput.value = '52';
    clipLoopsInput.checked = true;

    // Populate sprite select dropdown
    clipFileSelect.innerHTML = '';
    const sprites = state.sprites || [];
    if (sprites.length === 0) {
      // Fallback to known default sprites if empty
      ['heart_cheer.png', 'idle.png', 'walk.png', 'greet.png', 'dance.png', 'reminder.png'].forEach(f => {
        const opt = document.createElement('option');
        opt.value = f;
        opt.textContent = f;
        clipFileSelect.appendChild(opt);
      });
    } else {
      sprites.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.name;
        opt.textContent = `${s.name} (${s.width}x${s.height})`;
        clipFileSelect.appendChild(opt);
      });
    }

    clipModal.style.display = 'flex';
    clipNameInput.focus();
  }

  function closeClipModal() {
    clipModal.style.display = 'none';
  }

  btnAddClipBtn.addEventListener('click', openClipModal);
  btnCloseClipModal.addEventListener('click', closeClipModal);
  btnCancelClip.addEventListener('click', closeClipModal);
  clipModal.addEventListener('click', (e) => {
    if (e.target === clipModal) closeClipModal();
  });

  btnConfirmAddClip.addEventListener('click', () => {
    const rawName = clipNameInput.value.trim();
    if (!rawName) {
      showToast('Укажите название клипа', 'error');
      return;
    }

    const clipName = sanitizeIdentifier(rawName) || rawName.toLowerCase();
    const selectedFile = clipFileSelect.value || (state.sprites[0] ? state.sprites[0].name : 'idle.png');
    const fps = parseFloat(clipFpsInput.value) || 8.0;
    const seat = parseInt(clipSeatInput.value) || 52;
    const loops = clipLoopsInput.checked;

    const newClip = {
      name: clipName,
      file: `clips/${selectedFile}`,
      format: 'sprite',
      loops: loops,
      fps_milli: Math.round(fps * 1000),
      seat_milli: seat * 1000
    };

    if (!state.currentAnimset.clips) state.currentAnimset.clips = [];
    
    // Check if clip name already exists
    const existingIndex = state.currentAnimset.clips.findIndex(c => c.name === clipName);
    if (existingIndex >= 0) {
      state.currentAnimset.clips[existingIndex] = newClip;
      showToast(`Клип '${clipName}' обновлен! Не забудьте нажать 'Сохранить всё'`, 'info');
    } else {
      state.currentAnimset.clips.push(newClip);
      showToast(`Клип '${clipName}' успешно добавлен! Нажмите 'Сохранить всё', чтобы применить.`, 'success');
    }

    closeClipModal();
    renderClipsList();
    setPlayingClip(clipName);
  });

  // State Mode Choice Modal Handlers (Quick vs Advanced)
  btnAddStateBtn.addEventListener('click', () => openStateChoiceModal(null, true));
  btnCloseChoiceModal.addEventListener('click', () => { stateChoiceModal.style.display = 'none'; });
  btnCancelChoiceModal.addEventListener('click', () => { stateChoiceModal.style.display = 'none'; });
  stateChoiceModal.addEventListener('click', (e) => {
    if (e.target === stateChoiceModal) stateChoiceModal.style.display = 'none';
  });

  btnPickQuickSetup.addEventListener('click', () => {
    stateChoiceModal.style.display = 'none';
    openQuickStateModal(state.pendingEditState, state.pendingIsNew);
  });

  btnPickAdvancedSetup.addEventListener('click', () => {
    stateChoiceModal.style.display = 'none';
    openStateModal(state.pendingEditState, state.pendingIsNew);
  });

  // Quick State Modal Handlers
  btnCloseQuickStateModal.addEventListener('click', () => { quickStateModal.style.display = 'none'; });
  btnCancelQuickStateModal.addEventListener('click', () => { quickStateModal.style.display = 'none'; });
  quickStateModal.addEventListener('click', (e) => {
    if (e.target === quickStateModal) quickStateModal.style.display = 'none';
  });
  btnSaveQuickStateModal.addEventListener('click', saveQuickStateModal);

  // Switch between modes (preserving existing transitions!)
  btnSwitchToAdvancedFromQuick.addEventListener('click', () => {
    const origName = quickStateOrigNameInput.value.trim();
    const existing = origName && state.currentAnimset?.states
      ? state.currentAnimset.states.find(st => st.name === origName)
      : null;
    const intermediate = Object.assign({}, existing || {}, {
      name: quickStateNameInput.value.trim() || origName,
      start: quickStateStartSelect.value || undefined,
      clip: quickStateClipSelect.value || '',
      loop: quickStateLoopInput.checked,
      end: quickStateEndSelect.value || undefined
    });
    const isNew = !origName;
    quickStateModal.style.display = 'none';
    openStateModal(intermediate, isNew);
  });

  btnSwitchToQuickFromAdvanced.addEventListener('click', () => {
    const origName = stateOrigNameInput.value.trim();
    const existing = origName && state.currentAnimset?.states
      ? state.currentAnimset.states.find(st => st.name === origName)
      : null;
    const intermediate = Object.assign({}, existing || {}, {
      name: stateNameInput.value.trim() || origName,
      start: stateStartSelect.value || undefined,
      clip: stateClipSelect.value || '',
      loop: stateLoopInput.checked,
      end: stateEndSelect.value || undefined
    });
    const isNew = !origName;
    stateModal.style.display = 'none';
    openQuickStateModal(intermediate, isNew);
  });

  // Quick trigger tiles checkbox toggle visual class
  QUICK_TRIGGER_IDS.forEach(trigId => {
    const cb = document.getElementById(`qtrig_${trigId}`);
    const tile = document.getElementById(`tile_${trigId}`);
    if (cb && tile) {
      cb.addEventListener('change', () => {
        tile.classList.toggle('checked', cb.checked);
      });
    }
  });

  // Quick state desktop test button
  if (btnTestOnDesktopInQuickModal) {
    btnTestOnDesktopInQuickModal.addEventListener('click', () => {
      const sName = (quickStateNameInput.value || '').trim() || (quickStateClipSelect.value || '').trim();
      if (!sName) {
        showToast('Укажите имя состояния или выберите клип', 'error');
        return;
      }
      triggerDesktopCompanionAnimation(sName, 'state');
    });
  }

  // Trigger Guide Modal Handlers
  if (btnOpenTriggerGuideQuick) {
    btnOpenTriggerGuideQuick.addEventListener('click', () => {
      triggerGuideModal.style.display = 'flex';
    });
  }
  if (btnOpenTriggerGuideAdvanced) {
    btnOpenTriggerGuideAdvanced.addEventListener('click', () => {
      triggerGuideModal.style.display = 'flex';
    });
  }
  if (btnCloseTriggerGuideModal) {
    btnCloseTriggerGuideModal.addEventListener('click', () => {
      triggerGuideModal.style.display = 'none';
    });
  }
  if (btnOkTriggerGuideModal) {
    btnOkTriggerGuideModal.addEventListener('click', () => {
      triggerGuideModal.style.display = 'none';
    });
  }
  if (triggerGuideModal) {
    triggerGuideModal.addEventListener('click', (e) => {
      if (e.target === triggerGuideModal) triggerGuideModal.style.display = 'none';
    });
  }

  // Advanced State Mood Buttons
  document.querySelectorAll('#moodsContainer .mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
    });
  });

  // Advanced State Quick-Add Trigger Buttons (from guide)
  document.querySelectorAll('.quick-add-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const trig = btn.dataset.trigger;
      if (trig) {
        addIncomingTriggerRow(trig, 'idle');
        showToast(`Добавлен триггер: ${trig}`, 'info');
      }
    });
  });

  // Advanced State Modal Handlers
  btnCloseStateModal.addEventListener('click', () => { stateModal.style.display = 'none'; });
  btnCancelStateModal.addEventListener('click', () => { stateModal.style.display = 'none'; });
  stateModal.addEventListener('click', (e) => {
    if (e.target === stateModal) stateModal.style.display = 'none';
  });

  btnAddIncomingTriggerBtn.addEventListener('click', () => addIncomingTriggerRow('dragged', 'idle'));
  btnAddTransitionRowBtn.addEventListener('click', () => addTransitionRow('any_input', 'idle'));

  if (btnTestSequenceInModal) {
    btnTestSequenceInModal.addEventListener('click', () => {
      const testStateObj = {
        name: stateNameInput.value || 'test',
        clip: stateClipSelect.value,
        loop: stateLoopInput.checked,
        start: stateStartSelect.value || undefined,
        end: stateEndSelect.value || undefined
      };
      playStateSequence(testStateObj);
    });
  }

  if (btnTestOnDesktopInModal) {
    btnTestOnDesktopInModal.addEventListener('click', () => {
      const sName = (stateNameInput.value || '').trim() || (stateClipSelect.value || '').trim();
      if (!sName) {
        showToast('Укажите имя состояния или выберите клип', 'error');
        return;
      }
      triggerDesktopCompanionAnimation(sName, 'state');
    });
  }

  if (btnTriggerActiveOnDesktop) {
    btnTriggerActiveOnDesktop.addEventListener('click', () => {
      const targetState = state.currentStateName || state.currentClipName || 'idle';
      triggerDesktopCompanionAnimation(targetState, 'state');
    });
  }

  btnSaveStateModal.addEventListener('click', saveStateFromModal);
}

// Handle file upload
function handleSpriteUpload(file) {
  if (!file.name.toLowerCase().endsWith('.png')) {
    showToast('Поддерживаются только PNG изображения', 'error');
    return;
  }

  if (state.currentCharacter && state.currentCharacter.is_builtin) {
    showToast('Сначала клонируйте персонажа кнопкой "Клонировать 2D Nayu"', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      showToast('Загрузка спрайта...', 'info');
      const res = await astra.callBackend('upload_sprite', {
        character_id: state.selectedCharacterId,
        filename: file.name,
        base64_data: reader.result
      });

      if (res && res.ok) {
        showToast(res.message, 'success');
        state.imageCache.clear();
        await loadCharacter(state.selectedCharacterId);
      } else {
        showToast(res ? res.error : 'Ошибка загрузки', 'error');
      }
    } catch (err) {
      showToast(`Ошибка загрузки: ${err.message}`, 'error');
    }
  };
  reader.readAsDataURL(file);
}

// Start
init();
