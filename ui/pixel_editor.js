/**
 * Pixel Animator Pro — Studio-grade Pixel Art & Animation Editor
 * Embedded inside Astra 2D Companion Studio
 */

export class PixelEditor {
  constructor(app) {
    this.app = app;
    this.container = document.getElementById('pixelStudioView');
    
    // Canvas dimensions & state
    this.width = 64;
    this.height = 64;
    this.zoom = 11; // Display zoom multiplier
    this.panX = 0;
    this.panY = 0;

    // Animation & Frames
    // Each frame is an array of size width*height with [r, g, b, a] (0..255)
    this.frames = [];
    this.currentFrameIdx = 0;
    this.fps = 8;
    this.isPlaying = false;
    this.animTimer = null;
    this.previewFrameIdx = 0;

    // Drawing Tool State
    this.activeTool = 'pencil'; // pencil, brush2, line, rect, rect_fill, circle, circle_fill, eraser, bucket, picker, shade_dark, shade_light, stamp
    this.currentColor = '#e43b44';
    this.currentRgba = [228, 59, 68, 255];
    this.isMirrorX = false;
    this.isMirrorY = false;
    this.showGrid = true;
    this.showSeatGuide = true;
    this.seatY = 52; // Default seat line for companion
    this.showOnionSkin = true;

    // Mouse Interaction
    this.isMouseDown = false;
    this.isRightMouseDown = false;
    this.dragStartPos = null;
    this.lastDrawPos = null;
    this.hoverPos = null;
    this.strokePixels = []; // Pixels modified in current stroke for Undo
    this.undoStack = [];
    this.redoStack = [];

    // Stencils library
    this.activeStencil = null;
    this.stencils = this.initStencils();

    // Palettes
    this.palettes = this.initPalettes();
    this.activePaletteKey = 'nayu';
    this.customPalette = ['#ffffff', '#000000', '#e43b44', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
    this.recentColors = [];

    // Clip metadata
    this.clipName = 'my_animation';

    this.initDOM();
    this.initEvents();
    this.newProject(64, 64, 4, false);
  }

  /* -------------------------------------------------------------
   * PALETTES & STENCILS DEFINITIONS
   * ------------------------------------------------------------- */
  initPalettes() {
    return {
      nayu: {
        name: 'Nayu Canon',
        colors: [
          '#312240', '#45354c', '#735775', '#9c8196', '#d1c3d6',
          '#f0eef4', '#f2e8e6', '#e8d7cb', '#f1d3cf', '#d3b5b3',
          '#5e97d8', '#3b82f6', '#1d4ed8', '#10b981', '#059669'
        ]
      },
      weather: {
        name: 'Погода и Эффекты',
        colors: [
          '#8ba0db', '#b4cdff', '#f0f5ff', '#a0b9e6', '#ebf5ff',
          '#ffffff', '#b4e6ff', '#8cbeff', '#a0d2ff', '#f59e0b',
          '#fbbf24', '#fef08a', '#60a5fa', '#38bdf8', '#1e293b'
        ]
      },
      pico8: {
        name: 'PICO-8 / DB32',
        colors: [
          '#000000', '#1D2B53', '#7E2553', '#008751', '#AB5236',
          '#5F574F', '#C2C3C7', '#FFF1E8', '#FF004D', '#FFA300',
          '#FFEC27', '#00E436', '#29ADFF', '#83769C', '#FF77A8',
          '#FFCCAA', '#222034', '#45283c', '#663931', '#8f563b',
          '#df7126', '#d9a066', '#eec39a', '#fbf236', '#99e550',
          '#6abe30', '#37946e', '#4b692f', '#524b24', '#323c39',
          '#3f3f74', '#306082'
        ]
      }
    };
  }

  initStencils() {
    return [
      {
        id: 'heart',
        name: 'Сердечко',
        icon: '❤️',
        w: 9, h: 8,
        data: [
          [0,1,1,0,0,0,1,1,0],
          [1,2,2,1,0,1,2,2,1],
          [1,2,2,2,1,2,2,2,1],
          [1,2,2,2,2,2,2,2,1],
          [0,1,2,2,2,2,2,1,0],
          [0,0,1,2,2,2,1,0,0],
          [0,0,0,1,2,1,0,0,0],
          [0,0,0,0,1,0,0,0,0]
        ],
        colors: { 1: '#991b1b', 2: '#ef4444' }
      },
      {
        id: 'star',
        name: 'Звезда',
        icon: '⭐',
        w: 9, h: 9,
        data: [
          [0,0,0,0,1,0,0,0,0],
          [0,0,0,1,2,1,0,0,0],
          [1,1,1,1,2,1,1,1,1],
          [0,1,2,2,2,2,2,1,0],
          [0,0,1,2,2,2,1,0,0],
          [0,1,2,2,2,2,2,1,0],
          [1,2,1,0,0,0,1,2,1],
          [1,1,0,0,0,0,0,1,1],
          [0,0,0,0,0,0,0,0,0]
        ],
        colors: { 1: '#b45309', 2: '#fbbf24' }
      },
      {
        id: 'smile',
        name: 'Смайлик',
        icon: '😊',
        w: 9, h: 9,
        data: [
          [0,0,1,1,1,1,1,0,0],
          [0,1,2,2,2,2,2,1,0],
          [1,2,1,2,2,2,1,2,1],
          [1,2,1,2,2,2,1,2,1],
          [1,2,2,2,2,2,2,2,1],
          [1,2,1,2,2,2,1,2,1],
          [1,2,2,1,1,1,2,2,1],
          [0,1,2,2,2,2,2,1,0],
          [0,0,1,1,1,1,1,0,0]
        ],
        colors: { 1: '#78350f', 2: '#fde047' }
      },
      {
        id: 'cat',
        name: 'Котик',
        icon: '🐱',
        w: 9, h: 8,
        data: [
          [1,0,0,0,0,0,0,0,1],
          [1,1,0,0,0,0,0,1,1],
          [1,2,1,1,1,1,1,2,1],
          [1,2,2,2,2,2,2,2,1],
          [1,2,3,2,2,2,3,2,1],
          [1,2,2,2,4,2,2,2,1],
          [1,2,1,2,2,2,1,2,1],
          [0,1,1,1,1,1,1,1,0]
        ],
        colors: { 1: '#312240', 2: '#f2e8e6', 3: '#5e97d8', 4: '#f43f5e' }
      },
      {
        id: 'umbrella',
        name: 'Зонтик',
        icon: '☂️',
        w: 13, h: 10,
        data: [
          [0,0,0,0,0,0,1,0,0,0,0,0,0],
          [0,0,0,1,1,1,1,1,1,1,0,0,0],
          [0,1,1,2,2,1,2,1,2,2,1,1,0],
          [1,2,2,2,2,1,2,1,2,2,2,2,1],
          [1,1,1,1,1,1,1,1,1,1,1,1,1],
          [0,0,0,0,0,0,1,0,0,0,0,0,0],
          [0,0,0,0,0,0,1,0,0,0,0,0,0],
          [0,0,0,0,0,0,1,0,0,0,0,0,0],
          [0,0,0,0,0,1,1,0,0,0,0,0,0],
          [0,0,0,0,0,0,1,1,0,0,0,0,0]
        ],
        colors: { 1: '#312240', 2: '#735775' }
      },
      {
        id: 'raindrop',
        name: 'Капля дождя',
        icon: '💧',
        w: 5, h: 7,
        data: [
          [0,0,1,0,0],
          [0,1,2,1,0],
          [1,2,3,2,1],
          [1,2,3,2,1],
          [1,2,2,2,1],
          [0,1,2,1,0],
          [0,0,1,0,0]
        ],
        colors: { 1: '#8ba0db', 2: '#b4cdff', 3: '#ffffff' }
      },
      {
        id: 'sparkle',
        name: 'Сияние / Искра',
        icon: '✨',
        w: 7, h: 7,
        data: [
          [0,0,0,1,0,0,0],
          [0,0,1,2,1,0,0],
          [0,1,2,3,2,1,0],
          [1,2,3,3,3,2,1],
          [0,1,2,3,2,1,0],
          [0,0,1,2,1,0,0],
          [0,0,0,1,0,0,0]
        ],
        colors: { 1: '#a0d2ff', 2: '#b4e6ff', 3: '#ffffff' }
      },
      {
        id: 'flower',
        name: 'Цветок',
        icon: '🌸',
        w: 9, h: 9,
        data: [
          [0,0,1,1,0,1,1,0,0],
          [0,1,2,2,1,2,2,1,0],
          [1,2,2,2,3,2,2,2,1],
          [1,2,2,3,4,3,2,2,1],
          [0,1,3,4,4,4,3,1,0],
          [1,2,2,3,4,3,2,2,1],
          [1,2,2,2,3,2,2,2,1],
          [0,1,2,2,1,2,2,1,0],
          [0,0,1,1,0,1,1,0,0]
        ],
        colors: { 1: '#9d174d', 2: '#f472b6', 3: '#fbcfe8', 4: '#fbbf24' }
      },
      {
        id: 'sword',
        name: 'Меч',
        icon: '🗡️',
        w: 9, h: 9,
        data: [
          [0,0,0,0,0,0,0,1,2],
          [0,0,0,0,0,0,1,2,1],
          [0,0,0,0,0,1,2,1,0],
          [0,0,0,0,1,2,1,0,0],
          [0,1,0,1,2,1,0,0,0],
          [0,1,1,2,1,0,0,0,0],
          [1,3,1,1,0,0,0,0,0],
          [0,1,3,1,0,0,0,0,0],
          [0,0,1,0,0,0,0,0,0]
        ],
        colors: { 1: '#334155', 2: '#94a3b8', 3: '#b45309' }
      },
      {
        id: 'nayu_blink',
        name: 'Глазки (^_^)',
        icon: '😌',
        w: 11, h: 4,
        data: [
          [0,1,1,0,0,0,0,0,1,1,0],
          [1,2,2,1,0,0,0,1,2,2,1],
          [1,0,0,1,0,0,0,1,0,0,1],
          [0,0,0,0,0,0,0,0,0,0,0]
        ],
        colors: { 1: '#312240', 2: '#45354c' }
      },
      {
        id: 'nayu_ahoge',
        name: 'Хохолок (Ахоге)',
        icon: '🌱',
        w: 6, h: 7,
        data: [
          [0,0,1,1,0,0],
          [0,1,2,2,1,0],
          [0,1,2,1,0,0],
          [0,0,1,2,1,0],
          [0,0,0,1,2,1],
          [0,0,1,2,2,1],
          [0,1,2,1,1,0]
        ],
        colors: { 1: '#d3b5b3', 2: '#f1d3cf' }
      }
    ];
  }

  /* -------------------------------------------------------------
   * INITIALIZATION & DOM
   * ------------------------------------------------------------- */
  initDOM() {
    this.mainCanvas = document.getElementById('psMainCanvas');
    this.mainCtx = this.mainCanvas.getContext('2d', { willReadFrequently: true });
    
    this.onionCanvas = document.getElementById('psOnionCanvas');
    this.onionCtx = this.onionCanvas.getContext('2d');

    this.guideCanvas = document.getElementById('psGuideCanvas');
    this.guideCtx = this.guideCanvas.getContext('2d');

    this.previewCanvas = document.getElementById('psPreviewCanvas');
    this.previewCtx = this.previewCanvas.getContext('2d');

    this.scrollContainer = document.getElementById('psScrollContainer');
    this.frameStrip = document.getElementById('psFrameStrip');
    this.swatchesGrid = document.getElementById('psSwatchesGrid');
    this.stencilsGrid = document.getElementById('psStencilsGrid');
    this.paletteTabs = document.getElementById('psPaletteTabs');
    this.statusCoords = document.getElementById('psStatusCoords');

    // Controls
    this.colorLarge = document.getElementById('psColorSwatchLarge');
    this.nativeColorInput = document.getElementById('psNativeColorInput');
    this.hexInput = document.getElementById('psHexInput');
    this.fpsSlider = document.getElementById('psFpsSlider');
    this.fpsValueText = document.getElementById('psFpsValueText');
    this.clipNameInput = document.getElementById('psClipNameInput');
    this.clipDropdown = document.getElementById('psClipDropdown');

    this.renderPaletteTabs();
    this.renderSwatches();
    this.renderStencils();
  }

  initEvents() {
    // Return button
    document.getElementById('btnExitPixelStudio')?.addEventListener('click', () => {
      this.close();
    });

    // Tool switching
    document.querySelectorAll('.ps-tool-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool;
        if (tool) this.setTool(tool);
      });
    });

    // Size switching (8x8, 16x16, 32x32, 64x64)
    document.querySelectorAll('.ps-size-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const size = parseInt(btn.dataset.size, 10);
        if (size && size !== this.width) {
          const ok = this.app?.showConfirm
            ? await this.app.showConfirm(`Изменить размер холста на ${size}x${size}? Текущие кадры будут масштабированы/обрезаны.`, 'Размер холста')
            : true;
          if (ok) {
            this.resizeCanvas(size, size);
            this.fitZoom();
          }
        }
      });
    });

    // Mirror toggles
    document.getElementById('chkMirrorX')?.addEventListener('change', (e) => {
      this.isMirrorX = e.target.checked;
      this.renderGuide();
    });
    document.getElementById('chkMirrorY')?.addEventListener('change', (e) => {
      this.isMirrorY = e.target.checked;
      this.renderGuide();
    });

    // Grid toggle
    document.getElementById('chkShowGrid')?.addEventListener('change', (e) => {
      this.showGrid = e.target.checked;
      this.renderGuide();
    });

    // Seat guide toggle
    document.getElementById('chkSeatGuide')?.addEventListener('change', (e) => {
      this.showSeatGuide = e.target.checked;
      this.renderGuide();
    });

    // Onion skin toggle
    document.getElementById('chkOnionSkin')?.addEventListener('change', (e) => {
      this.showOnionSkin = e.target.checked;
      this.renderOnionSkin();
    });

    // Clear frame
    document.getElementById('btnPsClear')?.addEventListener('click', () => {
      this.clearCurrentFrame();
    });

    // Undo / Redo
    document.getElementById('btnPsUndo')?.addEventListener('click', () => this.undo());
    document.getElementById('btnPsRedo')?.addEventListener('click', () => this.redo());

    // Color inputs
    this.nativeColorInput?.addEventListener('input', (e) => {
      this.setColor(e.target.value);
    });
    this.hexInput?.addEventListener('change', (e) => {
      this.setColor(e.target.value);
    });

    // Frame timeline actions
    document.getElementById('btnPsAddFrame')?.addEventListener('click', () => this.addFrame());
    document.getElementById('btnPsDupFrame')?.addEventListener('click', () => this.duplicateFrame());
    document.getElementById('btnPsDelFrame')?.addEventListener('click', () => this.deleteFrame());
    document.getElementById('btnPsFlipH')?.addEventListener('click', () => this.flipCurrentFrame('h'));
    document.getElementById('btnPsFlipV')?.addEventListener('click', () => this.flipCurrentFrame('v'));
    document.getElementById('btnPsNudgeUp')?.addEventListener('click', () => this.nudgeCurrentFrame(0, -1));
    document.getElementById('btnPsNudgeDown')?.addEventListener('click', () => this.nudgeCurrentFrame(0, 1));
    document.getElementById('btnPsNudgeLeft')?.addEventListener('click', () => this.nudgeCurrentFrame(-1, 0));
    document.getElementById('btnPsNudgeRight')?.addEventListener('click', () => this.nudgeCurrentFrame(1, 0));

    // Animation preview player
    document.getElementById('btnPsPlayPause')?.addEventListener('click', () => this.togglePlay());
    document.getElementById('btnPsPrevFrame')?.addEventListener('click', () => this.stepFrame(-1));
    document.getElementById('btnPsNextFrame')?.addEventListener('click', () => this.stepFrame(1));
    this.fpsSlider?.addEventListener('input', (e) => {
      this.fps = parseInt(e.target.value, 10) || 8;
      if (this.fpsValueText) this.fpsValueText.textContent = this.fps;
      if (this.isPlaying) {
        this.stopAnimation();
        this.startAnimation();
      }
    });

    // Zoom controls
    document.getElementById('btnPsZoomIn')?.addEventListener('click', () => this.setZoom(Math.min(32, this.zoom + 2)));
    document.getElementById('btnPsZoomOut')?.addEventListener('click', () => this.setZoom(Math.max(2, this.zoom - 2)));
    document.getElementById('btnPsZoomReset')?.addEventListener('click', () => this.fitZoom());

    // Main Canvas Mouse Drawing
    this.mainCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.mainCanvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    window.addEventListener('mouseup', (e) => this.handleMouseUp(e));

    // Mouse wheel zoom over canvas
    this.scrollContainer?.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 1 : -1;
        this.setZoom(Math.min(32, Math.max(2, this.zoom + delta)));
      }
    }, { passive: false });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (!this.container.classList.contains('active')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.redo();
      } else if (e.key === ' ') {
        e.preventDefault();
        this.togglePlay();
      } else if (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'p') {
        this.setTool('pencil');
      } else if (e.key.toLowerCase() === 'e') {
        this.setTool('eraser');
      } else if (e.key.toLowerCase() === 'g') {
        this.setTool('bucket');
      } else if (e.key.toLowerCase() === 'i') {
        this.setTool('picker');
      } else if (e.key.toLowerCase() === 'l') {
        this.setTool('line');
      }
    });

    // Save to Astra button
    document.getElementById('btnPsSaveAstra')?.addEventListener('click', () => this.saveToAstra());

    // Live test on desktop button
    document.getElementById('btnPsTestDesktop')?.addEventListener('click', () => this.testLiveOnDesktop());

    // Export GIF / PNG
    document.getElementById('btnPsExportGif')?.addEventListener('click', () => this.exportGif());
    document.getElementById('btnPsExportPng')?.addEventListener('click', () => this.exportPngSheet());

    // Clip dropdown selection
    this.clipDropdown?.addEventListener('change', (e) => {
      const clipName = e.target.value;
      if (clipName === '__NEW__') {
        this.clipName = 'new_clip';
        if (this.clipNameInput) {
          this.clipNameInput.value = 'new_clip';
          this.clipNameInput.focus();
          this.clipNameInput.select();
        }
        this.newProject(64, 64, 4, true);
        this.fitZoom();
        this.app?.showToast?.('Создан новый пустой клип (64x64, 4 кадра).', 'info');
      } else if (clipName) {
        this.loadExistingClip(clipName);
      }
    });
  }

  /* -------------------------------------------------------------
   * PROJECT & CANVAS MANAGEMENT
   * ------------------------------------------------------------- */
  newProject(w = 64, h = 64, frameCount = 1, autoPlay = true) {
    this.stopAnimation();
    this.width = w;
    this.height = h;
    this.frames = [];
    for (let i = 0; i < frameCount; i++) {
      this.frames.push(this.createEmptyFrame(w, h));
    }
    this.currentFrameIdx = 0;
    this.previewFrameIdx = 0;
    this.undoStack = [];
    this.redoStack = [];

    this.updateCanvasDimensions();
    this.renderCurrentFrame();
    this.renderTimeline();
    this.renderPreviewFrame(0);
    if (autoPlay && this.container?.classList.contains('active')) {
      this.startAnimation();
    }
  }

  createEmptyFrame(w, h) {
    const total = w * h * 4;
    return new Uint8ClampedArray(total);
  }

  cloneFrame(srcFrame) {
    const clone = new Uint8ClampedArray(srcFrame.length);
    clone.set(srcFrame);
    return clone;
  }

  updateCanvasDimensions() {
    this.mainCanvas.width = this.width;
    this.mainCanvas.height = this.height;

    this.onionCanvas.width = this.width;
    this.onionCanvas.height = this.height;

    this.guideCanvas.width = this.width * this.zoom;
    this.guideCanvas.height = this.height * this.zoom;

    const displayW = this.width * this.zoom;
    const displayH = this.height * this.zoom;

    const wrap = document.getElementById('psCanvasWrap');
    if (wrap) {
      wrap.style.width = `${displayW}px`;
      wrap.style.height = `${displayH}px`;
    }

    this.mainCanvas.style.width = `${displayW}px`;
    this.mainCanvas.style.height = `${displayH}px`;

    this.onionCanvas.style.width = `${displayW}px`;
    this.onionCanvas.style.height = `${displayH}px`;

    // Sync active resolution button and zoom label
    document.querySelectorAll('.ps-size-btn').forEach(b => {
      b.classList.toggle('active', parseInt(b.dataset.size, 10) === this.width);
    });
    const zoomText = document.getElementById('psZoomValueText');
    if (zoomText) zoomText.textContent = `${Math.round(this.zoom * 100)}%`;

    this.renderGuide();
  }

  fitZoom() {
    if (!this.scrollContainer) {
      this.setZoom(8);
      return;
    }
    const availW = Math.max(200, this.scrollContainer.clientWidth - 48);
    const availH = Math.max(200, this.scrollContainer.clientHeight - 72);
    const best = Math.floor(Math.min(availW / this.width, availH / this.height));
    this.setZoom(Math.min(24, Math.max(2, best || 8)));
  }

  setZoom(z) {
    this.zoom = Math.min(32, Math.max(2, z));
    this.updateCanvasDimensions();
    this.renderCurrentFrame();
  }

  resizeCanvas(newW, newH) {
    this.saveUndoState('all');
    const oldW = this.width;
    const oldH = this.height;
    this.width = newW;
    this.height = newH;
    this.seatY = Math.min(this.seatY, newH);

    this.frames = this.frames.map(oldFrame => {
      const newFrame = this.createEmptyFrame(newW, newH);
      for (let y = 0; y < Math.min(oldH, newH); y++) {
        for (let x = 0; x < Math.min(oldW, newW); x++) {
          const oldIdx = (y * oldW + x) * 4;
          const newIdx = (y * newW + x) * 4;
          newFrame[newIdx] = oldFrame[oldIdx];
          newFrame[newIdx + 1] = oldFrame[oldIdx + 1];
          newFrame[newIdx + 2] = oldFrame[oldIdx + 2];
          newFrame[newIdx + 3] = oldFrame[oldIdx + 3];
        }
      }
      return newFrame;
    });

    this.updateCanvasDimensions();
    this.renderCurrentFrame();
    this.renderTimeline();
    this.renderPreviewFrame(this.currentFrameIdx);
  }

  /* -------------------------------------------------------------
   * TOOL & COLOR LOGIC
   * ------------------------------------------------------------- */
  setTool(tool) {
    this.activeTool = tool;
    this.activeStencil = null;
    document.querySelectorAll('.ps-tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    document.querySelectorAll('.ps-stencil-btn').forEach(btn => btn.classList.remove('active'));
    this.updateStatus();
  }

  setStencil(stencil) {
    this.activeStencil = stencil;
    this.activeTool = 'stamp';
    document.querySelectorAll('.ps-tool-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.ps-stencil-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stencilId === stencil.id);
    });
    this.updateStatus();
  }

  setColor(hex) {
    if (!hex) return;
    let cleanHex = hex.trim();
    if (!cleanHex.startsWith('#')) cleanHex = '#' + cleanHex;
    const rgb = this.hexToRgb(cleanHex);
    if (!rgb) {
      if (this.hexInput) this.hexInput.value = this.currentColor.toUpperCase();
      return;
    }
    this.currentColor = cleanHex.toLowerCase();
    this.currentRgba = [rgb.r, rgb.g, rgb.b, 255];
    if (this.colorLarge) this.colorLarge.style.backgroundColor = this.currentColor;
    if (this.nativeColorInput) this.nativeColorInput.value = this.currentColor;
    if (this.hexInput) this.hexInput.value = this.currentColor.toUpperCase();

    // Add to recent colors
    if (!this.recentColors.includes(this.currentColor)) {
      this.recentColors.unshift(this.currentColor);
      if (this.recentColors.length > 8) this.recentColors.pop();
    }

    // Highlight matching swatch
    document.querySelectorAll('.ps-swatch').forEach(sw => {
      sw.classList.toggle('active', sw.dataset.color.toLowerCase() === this.currentColor);
    });
  }

  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }

  rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  /* -------------------------------------------------------------
   * DRAWING ENGINE
   * ------------------------------------------------------------- */
  getCanvasCoords(e) {
    const rect = this.mainCanvas.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;
    const x = Math.floor((clientX - rect.left) / this.zoom);
    const y = Math.floor((clientY - rect.top) / this.zoom);
    return { x, y };
  }

  handleMouseDown(e) {
    if (e.button === 1 || e.spaceKey) return; // Middle mouse / panning
    const coords = this.getCanvasCoords(e);
    if (coords.x < 0 || coords.x >= this.width || coords.y < 0 || coords.y >= this.height) return;

    this.isMouseDown = true;
    this.isRightMouseDown = (e.button === 2);
    this.dragStartPos = coords;
    this.lastDrawPos = coords;

    // Determine effective tool (RMB = Eraser, Shift+LMB = Flood Fill)
    const effectiveTool = this.isRightMouseDown
      ? 'eraser'
      : (e.shiftKey && e.button === 0 ? 'bucket' : this.activeTool);

    if (effectiveTool !== 'picker') {
      this.saveUndoState('frame');
    }

    if (['line', 'rect', 'rect_fill', 'circle', 'circle_fill'].includes(effectiveTool)) {
      this.renderPreviewShape(this.dragStartPos, coords, effectiveTool);
    } else {
      this.applyDrawing(coords.x, coords.y, effectiveTool, this.isRightMouseDown);
      this.renderCurrentFrame();
    }
  }

  handleMouseMove(e) {
    const coords = this.getCanvasCoords(e);
    this.hoverPos = coords;
    this.updateStatus();

    if (this.isMouseDown) {
      const clampedX = Math.max(0, Math.min(this.width - 1, coords.x));
      const clampedY = Math.max(0, Math.min(this.height - 1, coords.y));
      const effectiveTool = this.isRightMouseDown ? 'eraser' : this.activeTool;

      if (['pencil', 'brush2', 'eraser', 'shade_dark', 'shade_light'].includes(effectiveTool)) {
        if (this.lastDrawPos) {
          this.drawStrokeInterpolated(this.lastDrawPos.x, this.lastDrawPos.y, clampedX, clampedY, effectiveTool, this.isRightMouseDown);
        } else {
          this.applyDrawing(clampedX, clampedY, effectiveTool, this.isRightMouseDown);
        }
        this.lastDrawPos = { x: clampedX, y: clampedY };
        this.renderCurrentFrame();
      } else if (['line', 'rect', 'rect_fill', 'circle', 'circle_fill'].includes(effectiveTool)) {
        // Preview temporary shape overlay
        this.renderPreviewShape(this.dragStartPos, { x: clampedX, y: clampedY }, effectiveTool);
      }
    } else {
      this.renderGuide(); // Redraws cursor hover box and guide lines
    }
  }

  handleMouseUp(e) {
    if (!this.isMouseDown) return;
    const wasRight = this.isRightMouseDown;
    this.isMouseDown = false;
    this.isRightMouseDown = false;
    const coords = this.getCanvasCoords(e);
    const clamped = {
      x: Math.max(0, Math.min(this.width - 1, coords.x)),
      y: Math.max(0, Math.min(this.height - 1, coords.y))
    };

    if (!wasRight && this.dragStartPos && ['line', 'rect', 'rect_fill', 'circle', 'circle_fill'].includes(this.activeTool)) {
      this.applyShape(this.dragStartPos, clamped, this.activeTool);
      this.renderCurrentFrame();
    }

    this.dragStartPos = null;
    this.lastDrawPos = null;
    this.renderGuide();
    this.updateThumbnail(this.currentFrameIdx);
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  drawStrokeInterpolated(x0, y0, x1, y1, tool, isRightClick) {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = (x0 < x1) ? 1 : -1;
    const sy = (y0 < y1) ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.applyDrawing(x0, y0, tool, isRightClick);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  applyDrawing(x, y, tool, isRightClick = false) {
    const frame = this.frames[this.currentFrameIdx];
    const col = (tool === 'eraser' || isRightClick) ? [0, 0, 0, 0] : this.currentRgba;

    if (tool === 'pencil' || tool === 'eraser') {
      this.setPixelMirrored(frame, x, y, col);
    } else if (tool === 'brush2') {
      for (let dx = 0; dx <= 1; dx++) {
        for (let dy = 0; dy <= 1; dy++) {
          this.setPixelMirrored(frame, x + dx, y + dy, col);
        }
      }
    } else if (tool === 'bucket') {
      this.floodFill(frame, x, y, col);
    } else if (tool === 'picker') {
      const idx = (y * this.width + x) * 4;
      if (frame[idx + 3] > 0) {
        const hex = this.rgbToHex(frame[idx], frame[idx + 1], frame[idx + 2]);
        this.setColor(hex);
      }
      this.setTool('pencil');
    } else if (tool === 'shade_dark' || tool === 'shade_light') {
      const lighten = tool === 'shade_light';
      this.shadePixel(frame, x, y, lighten);
      if (this.isMirrorX) this.shadePixel(frame, this.width - 1 - x, y, lighten);
      if (this.isMirrorY) this.shadePixel(frame, x, this.height - 1 - y, lighten);
      if (this.isMirrorX && this.isMirrorY) this.shadePixel(frame, this.width - 1 - x, this.height - 1 - y, lighten);
    } else if (tool === 'stamp' && this.activeStencil) {
      this.stampStencilOnFrame(frame, x, y, this.activeStencil);
    }
  }

  setPixel(frame, x, y, [r, g, b, a]) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const idx = (y * this.width + x) * 4;
    frame[idx] = r;
    frame[idx + 1] = g;
    frame[idx + 2] = b;
    frame[idx + 3] = a;
  }

  setPixelMirrored(frame, x, y, col) {
    this.setPixel(frame, x, y, col);
    if (this.isMirrorX) this.setPixel(frame, this.width - 1 - x, y, col);
    if (this.isMirrorY) this.setPixel(frame, x, this.height - 1 - y, col);
    if (this.isMirrorX && this.isMirrorY) this.setPixel(frame, this.width - 1 - x, this.height - 1 - y, col);
  }

  shadePixel(frame, x, y, isLighten) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const idx = (y * this.width + x) * 4;
    if (frame[idx + 3] === 0) return;
    const factor = isLighten ? 1.15 : 0.85;
    frame[idx] = Math.min(255, Math.max(0, Math.round(frame[idx] * factor)));
    frame[idx + 1] = Math.min(255, Math.max(0, Math.round(frame[idx + 1] * factor)));
    frame[idx + 2] = Math.min(255, Math.max(0, Math.round(frame[idx + 2] * factor)));
  }

  floodFill(frame, startX, startY, [r, g, b, a]) {
    const startIdx = (startY * this.width + startX) * 4;
    const targetR = frame[startIdx];
    const targetG = frame[startIdx + 1];
    const targetB = frame[startIdx + 2];
    const targetA = frame[startIdx + 3];

    if (targetR === r && targetG === g && targetB === b && targetA === a) return;

    const queue = [[startX, startY]];
    const visited = new Uint8Array(this.width * this.height);

    while (queue.length > 0) {
      const [cx, cy] = queue.pop();
      if (cx < 0 || cx >= this.width || cy < 0 || cy >= this.height) continue;
      const pos = cy * this.width + cx;
      if (visited[pos]) continue;
      visited[pos] = 1;

      const idx = pos * 4;
      if (
        frame[idx] === targetR &&
        frame[idx + 1] === targetG &&
        frame[idx + 2] === targetB &&
        frame[idx + 3] === targetA
      ) {
        frame[idx] = r;
        frame[idx + 1] = g;
        frame[idx + 2] = b;
        frame[idx + 3] = a;

        queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
    }
  }

  applyShape(start, end, tool) {
    const frame = this.frames[this.currentFrameIdx];
    this.applyShapeOnBuffer(frame, start, end, tool);
  }

  drawLineBresenham(frame, x0, y0, x1, y1, col) {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = (x0 < x1) ? 1 : -1;
    const sy = (y0 < y1) ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.setPixelMirrored(frame, x0, y0, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  drawEllipse(frame, x0, y0, x1, y1, col, filled) {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const rx = Math.abs(x1 - x0) / 2;
    const ry = Math.abs(y1 - y0) / 2;
    if (rx === 0 || ry === 0) {
      this.drawLineBresenham(frame, x0, y0, x1, y1, col);
      return;
    }

    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const val = Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2);
        if (filled) {
          if (val <= 1.05) this.setPixelMirrored(frame, x, y, col);
        } else {
          if (val >= 0.75 && val <= 1.25) this.setPixelMirrored(frame, x, y, col);
        }
      }
    }
  }

  stampStencilOnFrame(frame, startX, startY, stencil) {
    const offX = Math.floor(startX - stencil.w / 2);
    const offY = Math.floor(startY - stencil.h / 2);

    for (let sy = 0; sy < stencil.h; sy++) {
      for (let sx = 0; sx < stencil.w; sx++) {
        const val = stencil.data[sy][sx];
        if (val > 0) {
          const colHex = stencil.colors[val] || this.currentColor;
          const rgb = this.hexToRgb(colHex) || { r: 255, g: 255, b: 255 };
          this.setPixelMirrored(frame, offX + sx, offY + sy, [rgb.r, rgb.g, rgb.b, 255]);
        }
      }
    }
  }

  /* -------------------------------------------------------------
   * RENDERING & GUIDES
   * ------------------------------------------------------------- */
  renderCurrentFrame() {
    const frame = this.frames[this.currentFrameIdx];
    const imgData = new ImageData(frame, this.width, this.height);
    this.mainCtx.putImageData(imgData, 0, 0);

    this.renderOnionSkin();
    this.renderGuide();
    this.updateThumbnail(this.currentFrameIdx);
  }

  renderOnionSkin() {
    this.onionCtx.clearRect(0, 0, this.width, this.height);
    if (!this.showOnionSkin || this.frames.length <= 1) return;

    // Previous frame (tinted faint red/blue)
    const prevIdx = (this.currentFrameIdx - 1 + this.frames.length) % this.frames.length;
    const prevFrame = this.frames[prevIdx];
    const ghost = new Uint8ClampedArray(prevFrame.length);

    for (let i = 0; i < prevFrame.length; i += 4) {
      if (prevFrame[i + 3] > 0) {
        ghost[i] = Math.min(255, prevFrame[i] + 60);     // Red tint
        ghost[i + 1] = Math.max(0, prevFrame[i + 1] - 30);
        ghost[i + 2] = Math.max(0, prevFrame[i + 2] - 30);
        ghost[i + 3] = 110; // Faint alpha
      }
    }

    const imgData = new ImageData(ghost, this.width, this.height);
    this.onionCtx.putImageData(imgData, 0, 0);
  }

  renderGuide() {
    this.guideCtx.clearRect(0, 0, this.guideCanvas.width, this.guideCanvas.height);
    const z = this.zoom;

    // Grid lines
    if (this.showGrid && z >= 5) {
      this.guideCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      this.guideCtx.lineWidth = 1;
      this.guideCtx.beginPath();
      for (let x = 0; x <= this.width; x++) {
        this.guideCtx.moveTo(x * z + 0.5, 0);
        this.guideCtx.lineTo(x * z + 0.5, this.height * z);
      }
      for (let y = 0; y <= this.height; y++) {
        this.guideCtx.moveTo(0, y * z + 0.5);
        this.guideCtx.lineTo(this.width * z, y * z + 0.5);
      }
      this.guideCtx.stroke();
    }

    // Mirror X symmetry line
    if (this.isMirrorX) {
      this.guideCtx.strokeStyle = '#2dd4bf';
      this.guideCtx.lineWidth = 1;
      this.guideCtx.setLineDash([4, 4]);
      this.guideCtx.beginPath();
      const midX = (this.width / 2) * z;
      this.guideCtx.moveTo(midX, 0);
      this.guideCtx.lineTo(midX, this.height * z);
      this.guideCtx.stroke();
      this.guideCtx.setLineDash([]);
    }

    // Mirror Y symmetry line
    if (this.isMirrorY) {
      this.guideCtx.strokeStyle = '#2dd4bf';
      this.guideCtx.lineWidth = 1;
      this.guideCtx.setLineDash([4, 4]);
      this.guideCtx.beginPath();
      const midY = (this.height / 2) * z;
      this.guideCtx.moveTo(0, midY);
      this.guideCtx.lineTo(this.width * z, midY);
      this.guideCtx.stroke();
      this.guideCtx.setLineDash([]);
    }

    // Seat reference guide line (at Y=52)
    if (this.showSeatGuide && this.seatY < this.height) {
      this.guideCtx.strokeStyle = '#f59e0b';
      this.guideCtx.lineWidth = 1.5;
      this.guideCtx.setLineDash([6, 3]);
      this.guideCtx.beginPath();
      const sY = this.seatY * z;
      this.guideCtx.moveTo(0, sY);
      this.guideCtx.lineTo(this.width * z, sY);
      this.guideCtx.stroke();
      this.guideCtx.setLineDash([]);

      // Label
      this.guideCtx.fillStyle = '#f59e0b';
      this.guideCtx.font = '9px monospace';
      this.guideCtx.fillText(`Опора (Seat: ${this.seatY}px)`, 6, sY - 4);
    }

    // Cursor hover highlight
    if (this.hoverPos && this.hoverPos.x >= 0 && this.hoverPos.x < this.width && this.hoverPos.y >= 0 && this.hoverPos.y < this.height) {
      if (this.activeTool === 'stamp' && this.activeStencil) {
        // Stamp outline preview
        const st = this.activeStencil;
        const offX = Math.floor(this.hoverPos.x - st.w / 2);
        const offY = Math.floor(this.hoverPos.y - st.h / 2);
        this.guideCtx.fillStyle = 'rgba(45, 212, 191, 0.35)';
        for (let sy = 0; sy < st.h; sy++) {
          for (let sx = 0; sx < st.w; sx++) {
            if (st.data[sy][sx] > 0) {
              this.guideCtx.fillRect((offX + sx) * z, (offY + sy) * z, z, z);
            }
          }
        }
      } else {
        // Single or 2x2 hover pixel box
        const size = (this.activeTool === 'brush2') ? 2 : 1;
        this.guideCtx.strokeStyle = '#ffffff';
        this.guideCtx.lineWidth = 1.5;
        this.guideCtx.strokeRect(this.hoverPos.x * z + 0.5, this.hoverPos.y * z + 0.5, z * size, z * size);
      }
    }
  }

  renderPreviewShape(start, end, tool) {
    this.renderCurrentFrame();
    const tempFrame = this.cloneFrame(this.frames[this.currentFrameIdx]);
    this.applyShapeOnBuffer(tempFrame, start, end, tool);
    const imgData = new ImageData(tempFrame, this.width, this.height);
    this.mainCtx.putImageData(imgData, 0, 0);
  }

  applyShapeOnBuffer(buf, start, end, tool) {
    const col = this.currentRgba;
    if (tool === 'line') {
      this.drawLineBresenham(buf, start.x, start.y, end.x, end.y, col);
    } else if (tool === 'rect' || tool === 'rect_fill') {
      const x0 = Math.min(start.x, end.x);
      const x1 = Math.max(start.x, end.x);
      const y0 = Math.min(start.y, end.y);
      const y1 = Math.max(start.y, end.y);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (tool === 'rect_fill' || x === x0 || x === x1 || y === y0 || y === y1) {
            this.setPixelMirrored(buf, x, y, col);
          }
        }
      }
    } else if (tool === 'circle' || tool === 'circle_fill') {
      this.drawEllipse(buf, start.x, start.y, end.x, end.y, col, tool === 'circle_fill');
    }
  }

  /* -------------------------------------------------------------
   * UNDO / REDO (supports both single-frame and structural snapshots)
   * ------------------------------------------------------------- */
  saveUndoState(mode = 'frame') {
    if (mode === 'all') {
      this.undoStack.push({
        type: 'all',
        width: this.width,
        height: this.height,
        currentFrameIdx: this.currentFrameIdx,
        frames: this.frames.map(f => this.cloneFrame(f))
      });
    } else {
      const snapshot = this.cloneFrame(this.frames[this.currentFrameIdx]);
      this.undoStack.push({
        type: 'frame',
        frameIdx: this.currentFrameIdx,
        data: snapshot
      });
    }
    if (this.undoStack.length > 35) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const last = this.undoStack.pop();

    if (last.type === 'all') {
      this.redoStack.push({
        type: 'all',
        width: this.width,
        height: this.height,
        currentFrameIdx: this.currentFrameIdx,
        frames: this.frames.map(f => this.cloneFrame(f))
      });
      this.width = last.width;
      this.height = last.height;
      this.frames = last.frames.map(f => this.cloneFrame(f));
      this.currentFrameIdx = Math.min(last.currentFrameIdx, this.frames.length - 1);
      this.updateCanvasDimensions();
    } else {
      if (last.frameIdx < 0 || last.frameIdx >= this.frames.length) return;
      const currentSnapshot = this.cloneFrame(this.frames[last.frameIdx]);
      this.redoStack.push({ type: 'frame', frameIdx: last.frameIdx, data: currentSnapshot });
      this.currentFrameIdx = last.frameIdx;
      this.frames[last.frameIdx] = last.data;
    }

    this.renderCurrentFrame();
    this.renderTimeline();
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  redo() {
    if (this.redoStack.length === 0) return;
    const next = this.redoStack.pop();

    if (next.type === 'all') {
      this.undoStack.push({
        type: 'all',
        width: this.width,
        height: this.height,
        currentFrameIdx: this.currentFrameIdx,
        frames: this.frames.map(f => this.cloneFrame(f))
      });
      this.width = next.width;
      this.height = next.height;
      this.frames = next.frames.map(f => this.cloneFrame(f));
      this.currentFrameIdx = Math.min(next.currentFrameIdx, this.frames.length - 1);
      this.updateCanvasDimensions();
    } else {
      if (next.frameIdx < 0 || next.frameIdx >= this.frames.length) return;
      const currentSnapshot = this.cloneFrame(this.frames[next.frameIdx]);
      this.undoStack.push({ type: 'frame', frameIdx: next.frameIdx, data: currentSnapshot });
      this.currentFrameIdx = next.frameIdx;
      this.frames[next.frameIdx] = next.data;
    }

    this.renderCurrentFrame();
    this.renderTimeline();
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  clearCurrentFrame() {
    this.saveUndoState('frame');
    this.frames[this.currentFrameIdx] = this.createEmptyFrame(this.width, this.height);
    this.renderCurrentFrame();
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  /* -------------------------------------------------------------
   * TIMELINE & FRAME MANAGEMENT
   * ------------------------------------------------------------- */
  addFrame() {
    this.saveUndoState('all');
    const newF = this.createEmptyFrame(this.width, this.height);
    this.frames.splice(this.currentFrameIdx + 1, 0, newF);
    this.currentFrameIdx++;
    this.renderTimeline();
    this.renderCurrentFrame();
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  duplicateFrame() {
    this.saveUndoState('all');
    const dup = this.cloneFrame(this.frames[this.currentFrameIdx]);
    this.frames.splice(this.currentFrameIdx + 1, 0, dup);
    this.currentFrameIdx++;
    this.renderTimeline();
    this.renderCurrentFrame();
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  deleteFrame() {
    if (this.frames.length <= 1) {
      this.app?.showToast?.('Нельзя удалить единственный кадр!', 'error');
      return;
    }
    this.saveUndoState('all');
    this.frames.splice(this.currentFrameIdx, 1);
    if (this.currentFrameIdx >= this.frames.length) {
      this.currentFrameIdx = this.frames.length - 1;
    }
    this.renderTimeline();
    this.renderCurrentFrame();
    if (!this.isPlaying) this.renderPreviewFrame(this.currentFrameIdx);
  }

  selectFrame(idx) {
    if (idx < 0 || idx >= this.frames.length) return;
    this.currentFrameIdx = idx;
    this.renderTimeline();
    this.renderCurrentFrame();
    if (!this.isPlaying) this.renderPreviewFrame(idx);
  }

  flipCurrentFrame(axis = 'h') {
    this.saveUndoState();
    const f = this.frames[this.currentFrameIdx];
    const copy = this.cloneFrame(f);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const srcX = (axis === 'h') ? (this.width - 1 - x) : x;
        const srcY = (axis === 'v') ? (this.height - 1 - y) : y;
        const srcIdx = (srcY * this.width + srcX) * 4;
        const destIdx = (y * this.width + x) * 4;
        f[destIdx] = copy[srcIdx];
        f[destIdx + 1] = copy[srcIdx + 1];
        f[destIdx + 2] = copy[srcIdx + 2];
        f[destIdx + 3] = copy[srcIdx + 3];
      }
    }
    this.renderCurrentFrame();
  }

  nudgeCurrentFrame(dx, dy) {
    this.saveUndoState();
    const f = this.frames[this.currentFrameIdx];
    const copy = this.cloneFrame(f);
    f.fill(0); // Clear

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const targetX = x + dx;
        const targetY = y + dy;
        if (targetX >= 0 && targetX < this.width && targetY >= 0 && targetY < this.height) {
          const srcIdx = (y * this.width + x) * 4;
          const destIdx = (targetY * this.width + targetX) * 4;
          f[destIdx] = copy[srcIdx];
          f[destIdx + 1] = copy[srcIdx + 1];
          f[destIdx + 2] = copy[srcIdx + 2];
          f[destIdx + 3] = copy[srcIdx + 3];
        }
      }
    }
    this.renderCurrentFrame();
  }

  renderTimeline() {
    if (!this.frameStrip) return;
    this.frameStrip.innerHTML = '';

    this.frames.forEach((f, idx) => {
      const card = document.createElement('div');
      card.className = `ps-frame-thumb-card ${idx === this.currentFrameIdx ? 'active' : ''}`;
      card.title = `Кадр ${idx + 1}`;

      const miniCanvas = document.createElement('canvas');
      miniCanvas.className = 'ps-frame-canvas-mini';
      miniCanvas.width = this.width;
      miniCanvas.height = this.height;
      miniCanvas.id = `psMiniCanvas_${idx}`;
      const mctx = miniCanvas.getContext('2d');
      const imgData = new ImageData(f, this.width, this.height);
      mctx.putImageData(imgData, 0, 0);

      const numSpan = document.createElement('span');
      numSpan.className = 'ps-frame-num';
      numSpan.textContent = `${idx + 1}`;

      card.appendChild(miniCanvas);
      card.appendChild(numSpan);

      card.addEventListener('click', () => {
        this.selectFrame(idx);
      });

      this.frameStrip.appendChild(card);
    });

    const frameCountText = document.getElementById('psFrameCountText');
    if (frameCountText) {
      frameCountText.textContent = `${this.currentFrameIdx + 1} / ${this.frames.length}`;
    }
    this.updateStatus();
  }

  updateThumbnail(idx) {
    const mini = document.getElementById(`psMiniCanvas_${idx}`);
    if (mini) {
      const mctx = mini.getContext('2d');
      const imgData = new ImageData(this.frames[idx], this.width, this.height);
      mctx.putImageData(imgData, 0, 0);
    }
  }

  /* -------------------------------------------------------------
   * ANIMATION PREVIEW PLAYER
   * ------------------------------------------------------------- */
  startAnimation() {
    this.isPlaying = true;
    const playBtn = document.getElementById('btnPsPlayPause');
    if (playBtn) playBtn.innerHTML = '<span>⏸</span> <span>Пауза</span>';
    const statusEl = document.getElementById('psPreviewStatus');
    if (statusEl) statusEl.textContent = 'Зациклено';

    if (this.animTimer) clearInterval(this.animTimer);
    const interval = Math.max(25, 1000 / this.fps);
    this.animTimer = setInterval(() => {
      this.stepPreview();
    }, interval);
  }

  stopAnimation() {
    this.isPlaying = false;
    const playBtn = document.getElementById('btnPsPlayPause');
    if (playBtn) playBtn.innerHTML = '<span>▶</span> <span>Старт</span>';
    const statusEl = document.getElementById('psPreviewStatus');
    if (statusEl) statusEl.textContent = 'Пауза';

    if (this.animTimer) {
      clearInterval(this.animTimer);
      this.animTimer = null;
    }
  }

  togglePlay() {
    if (this.isPlaying) this.stopAnimation();
    else this.startAnimation();
  }

  stepFrame(dir) {
    this.stopAnimation();
    let next = this.currentFrameIdx + dir;
    if (next < 0) next = this.frames.length - 1;
    if (next >= this.frames.length) next = 0;
    this.selectFrame(next);
  }

  renderPreviewFrame(idx) {
    if (this.frames.length === 0) return;
    const safeIdx = ((idx % this.frames.length) + this.frames.length) % this.frames.length;
    const frame = this.frames[safeIdx];
    this.previewCanvas.width = this.width;
    this.previewCanvas.height = this.height;
    const imgData = new ImageData(frame, this.width, this.height);
    this.previewCtx.putImageData(imgData, 0, 0);
  }

  stepPreview() {
    if (this.frames.length === 0) return;
    this.previewFrameIdx = (this.previewFrameIdx + 1) % this.frames.length;
    this.renderPreviewFrame(this.previewFrameIdx);
  }

  /* -------------------------------------------------------------
   * SIDEBAR: PALETTES & STENCILS
   * ------------------------------------------------------------- */
  renderPaletteTabs() {
    if (!this.paletteTabs) return;
    this.paletteTabs.innerHTML = '';

    Object.keys(this.palettes).forEach(key => {
      const tab = document.createElement('button');
      tab.className = `ps-pal-tab ${key === this.activePaletteKey ? 'active' : ''}`;
      tab.textContent = this.palettes[key].name;
      tab.addEventListener('click', () => {
        this.activePaletteKey = key;
        document.querySelectorAll('.ps-pal-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.renderSwatches();
      });
      this.paletteTabs.appendChild(tab);
    });
  }

  renderSwatches() {
    if (!this.swatchesGrid) return;
    this.swatchesGrid.innerHTML = '';

    const colors = this.palettes[this.activePaletteKey]?.colors || [];
    colors.forEach(hex => {
      const sw = document.createElement('div');
      sw.className = `ps-swatch ${hex.toLowerCase() === this.currentColor.toLowerCase() ? 'active' : ''}`;
      sw.style.backgroundColor = hex;
      sw.dataset.color = hex;
      sw.title = hex;

      sw.addEventListener('click', () => {
        this.setColor(hex);
      });
      this.swatchesGrid.appendChild(sw);
    });
  }

  renderStencils() {
    if (!this.stencilsGrid) return;
    this.stencilsGrid.innerHTML = '';

    this.stencils.forEach(st => {
      const btn = document.createElement('button');
      btn.className = `ps-stencil-btn ${this.activeStencil && this.activeStencil.id === st.id ? 'active' : ''}`;
      btn.dataset.stencilId = st.id;
      btn.title = `${st.name} (${st.w}x${st.h})`;
      btn.textContent = st.icon;

      btn.addEventListener('click', () => {
        this.setStencil(st);
      });
      this.stencilsGrid.appendChild(btn);
    });
  }

  updateStatus() {
    if (!this.statusCoords) return;
    const x = this.hoverPos ? this.hoverPos.x : '-';
    const y = this.hoverPos ? this.hoverPos.y : '-';
    const toolName = this.activeStencil ? `Штамп: ${this.activeStencil.name}` : this.activeTool;
    this.statusCoords.textContent = `${this.width}x${this.height} | Кадр ${this.currentFrameIdx + 1}/${this.frames.length} | X: ${x}, Y: ${y} | ${toolName}`;
  }

  /* -------------------------------------------------------------
   * BACKEND INTEGRATION & PERSISTENCE
   * ------------------------------------------------------------- */
  async loadExistingClip(clipName) {
    if (!clipName) return;
    try {
      const charId = this.app?.state?.currentCharacter?.id || this.app?.state?.selectedCharacterId || 'nayu-custom';
      this.app?.showToast?.(`Загрузка клипа '${clipName}'...`, 'info');

      // Find clip object from current animset if available to also pass file
      const clips = this.app?.state?.currentAnimset?.clips || [];
      const clipObj = clips.find(c => c.name === clipName || c.file === clipName);
      const filePath = clipObj ? (clipObj.file || '') : '';

      if (window.astra && window.astra.callBackend) {
        const res = await window.astra.callBackend('split_clip_into_frames', {
          character_id: charId,
          clip_name: clipName,
          file: filePath,
          frame_size: 64
        });

        if (res && res.ok && res.frames && res.frames.length > 0) {
          await this.loadFramesFromDataUrls(res.frames, res.frame_size, res.fps, res.seat);
          this.clipName = res.clip_name;
          if (this.clipNameInput) this.clipNameInput.value = this.clipName;
          if (this.clipDropdown) this.clipDropdown.value = clipName;
          this.app?.showToast?.(`Клип '${clipName}' (${res.count} кадров) успешно загружен в редактор!`, 'success');
        } else {
          if (this.clipDropdown) this.clipDropdown.value = this.clipName || '';
          this.app?.showToast?.(res?.error || 'Не удалось нарезать клип', 'error');
        }
      }
    } catch (err) {
      if (this.clipDropdown) this.clipDropdown.value = this.clipName || '';
      console.error('[PixelEditor] loadExistingClip error:', err);
      this.app?.showToast?.('Ошибка загрузки клипа: ' + err.message, 'error');
    }
  }

  async loadFramesFromDataUrls(dataUrls, frameSize = 64, fps = 8, seat = 52) {
    this.stopAnimation();
    this.width = frameSize;
    this.height = frameSize;
    this.fps = fps || 8;
    this.seatY = seat || 52;
    if (this.fpsSlider) this.fpsSlider.value = this.fps;
    if (this.fpsValueText) this.fpsValueText.textContent = this.fps;

    const loadedFrames = [];
    for (const url of dataUrls) {
      const frameBuffer = await this.dataUrlToFrame(url, frameSize, frameSize);
      loadedFrames.push(frameBuffer);
    }

    this.frames = loadedFrames;
    this.currentFrameIdx = 0;
    this.previewFrameIdx = 0;
    this.undoStack = [];
    this.redoStack = [];

    this.fitZoom();
    this.renderCurrentFrame();
    this.renderTimeline();
    this.renderPreviewFrame(0);
    this.startAnimation();
  }

  dataUrlToFrame(url, w, h) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const u8 = new Uint8ClampedArray(imgData.data.length);
        u8.set(imgData.data);
        resolve(u8);
      };
      img.onerror = () => {
        console.warn('[PixelEditor] Failed to load data URL frame, creating empty frame fallback');
        resolve(new Uint8ClampedArray(w * h * 4));
      };
      img.src = url;
    });
  }

  async saveToAstra() {
    const rawName = this.clipNameInput?.value?.trim() || this.clipName || 'my_animation';
    const safeName = rawName.replace(/[^a-zA-Z0-9_\-]/g, '').toLowerCase();

    if (!safeName) {
      this.app?.showToast?.('Введите корректное имя анимации (латиница, цифры, _)!', 'error');
      return null;
    }

    try {
      this.app?.showToast?.(`Сохранение анимации '${safeName}' в Astra...`, 'info');

      // Export all frames as PNG data URLs
      const dataUrls = this.frames.map(f => {
        const cv = document.createElement('canvas');
        cv.width = this.width;
        cv.height = this.height;
        const ctx = cv.getContext('2d');
        const idata = new ImageData(f, this.width, this.height);
        ctx.putImageData(idata, 0, 0);
        return cv.toDataURL('image/png');
      });

      const charId = this.app?.state?.currentCharacter?.id || this.app?.state?.selectedCharacterId || 'nayu-custom';

      if (window.astra && window.astra.callBackend) {
        const res = await window.astra.callBackend('save_pixel_animation', {
          character_id: charId,
          clip_name: safeName,
          frames: dataUrls,
          fps: this.fps,
          seat: this.seatY,
          create_state: true
        });

        if (res && res.ok) {
          this.clipName = safeName;
          if (this.clipNameInput) this.clipNameInput.value = safeName;
          this.app?.showToast?.(res.message || 'Анимация сохранена!', 'success');
          // Clear image cache so the studio displays updated sprites
          if (this.app?.state?.imageCache) {
            this.app.state.imageCache.clear();
          }
          await this.app?.refreshCurrentCharacter?.(res.character_id || null);
          this.populateClipDropdown();
          if (this.clipDropdown) this.clipDropdown.value = safeName;
          return safeName;
        } else {
          this.app?.showToast?.(res?.error || 'Ошибка при сохранении анимации', 'error');
          return null;
        }
      }
      return null;
    } catch (err) {
      console.error('[PixelEditor] saveToAstra error:', err);
      this.app?.showToast?.('Ошибка при сохранении: ' + err.message, 'error');
      return null;
    }
  }

  async testLiveOnDesktop() {
    const rawName = this.clipNameInput?.value?.trim() || this.clipName;
    if (!rawName) {
      this.app?.showToast?.('Введите имя анимации перед тестом!', 'error');
      return;
    }
    // Auto-save first
    const savedName = await this.saveToAstra();
    if (!savedName) return;

    // Give Astra's avatar engine a brief moment to reload after restart
    await new Promise(r => setTimeout(r, 1200));

    try {
      if (window.astra && window.astra.callBackend) {
        const res = await window.astra.callBackend('cue_live_desktop_animation', {
          state_or_trigger: savedName,
          mode: 'state'
        });
        if (res && res.ok) {
          this.app?.showToast?.(`Анимация '${savedName}' запущена на рабочем столе!`, 'success');
        } else {
          this.app?.showToast?.(res?.error || 'Не удалось запустить анимацию на экране', 'error');
        }
      }
    } catch (err) {
      console.error('[PixelEditor] testLiveOnDesktop error:', err);
      this.app?.showToast?.('Ошибка запуска на экране: ' + err.message, 'error');
    }
  }

  async exportGif() {
    try {
      const dataUrls = this.frames.map(f => {
        const cv = document.createElement('canvas');
        cv.width = this.width;
        cv.height = this.height;
        const ctx = cv.getContext('2d');
        ctx.putImageData(new ImageData(f, this.width, this.height), 0, 0);
        return cv.toDataURL('image/png');
      });

      if (window.astra && window.astra.callBackend) {
        const res = await window.astra.callBackend('export_pixel_gif', {
          frames: dataUrls,
          fps: this.fps,
          scale: 4
        });
        if (res && res.ok && res.data_url) {
          const a = document.createElement('a');
          a.href = res.data_url;
          a.download = `${this.clipNameInput?.value || 'animation'}.gif`;
          a.click();
          this.app?.showToast?.('GIF успешно экспортирован!', 'success');
        } else {
          this.app?.showToast?.(res?.error || 'Не удалось экспортировать GIF', 'error');
        }
      }
    } catch (err) {
      this.app?.showToast?.('Ошибка экспорта GIF: ' + err.message, 'error');
    }
  }

  exportPngSheet() {
    const count = this.frames.length;
    const cv = document.createElement('canvas');
    cv.width = count * this.width;
    cv.height = this.height;
    const ctx = cv.getContext('2d');

    this.frames.forEach((f, i) => {
      const fcv = document.createElement('canvas');
      fcv.width = this.width;
      fcv.height = this.height;
      const fctx = fcv.getContext('2d');
      fctx.putImageData(new ImageData(f, this.width, this.height), 0, 0);
      ctx.drawImage(fcv, i * this.width, 0);
    });

    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = `${this.clipNameInput?.value || 'spritesheet'}.png`;
    a.click();
    this.app?.showToast?.('PNG спрайтшит экспортирован!', 'success');
  }

  populateClipDropdown() {
    if (!this.clipDropdown) return;
    this.clipDropdown.innerHTML = '<option value="">-- Выбрать клип --</option><option value="__NEW__">✨ + Новый пустой клип...</option>';

    const clips = this.app?.state?.currentAnimset?.clips || [];
    clips.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.dataset.file = c.file || '';
      const fps = c.fps ? c.fps : (c.fps_milli ? (c.fps_milli / 1000).toFixed(1) : 8);
      opt.textContent = `${c.name} (${fps} fps)`;
      this.clipDropdown.appendChild(opt);
    });
  }

  open(clipToLoad = null) {
    this.container.classList.add('active');
    this.populateClipDropdown();

    if (clipToLoad) {
      this.loadExistingClip(clipToLoad);
    } else {
      this.fitZoom();
      this.renderCurrentFrame();
      this.renderTimeline();
      this.renderPreviewFrame(this.currentFrameIdx);
      this.startAnimation();
    }
  }

  close() {
    this.stopAnimation();
    this.container.classList.remove('active');
  }
}
