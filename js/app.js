(() => {
  'use strict';

  // ── Presets ──
  const PRESETS = [
    {
      category: 'Desktop (16:9)',
      resolutions: [
        { label: '1080p', width: 1920, height: 1080 },
        { label: '1440p', width: 2560, height: 1440 },
        { label: '4K UHD', width: 3840, height: 2160 },
      ]
    },
    {
      category: 'Ultrawide',
      resolutions: [
        { label: '21:9 FHD', width: 2560, height: 1080 },
        { label: '21:9 QHD', width: 3440, height: 1440 },
        { label: '32:9', width: 5120, height: 1440 },
      ]
    },
    {
      category: 'Portrait / Mobile',
      resolutions: [
        { label: 'Phone FHD', width: 1080, height: 1920 },
        { label: 'Phone 19.5:9', width: 1080, height: 2340 },
        { label: 'Phone 21:9', width: 1080, height: 2520 },
        { label: 'Phone QHD', width: 1440, height: 2560 },
        { label: 'Tablet', width: 1536, height: 2048 },
      ]
    },
    {
      category: 'Social Media',
      resolutions: [
        { label: 'IG Post', width: 1080, height: 1350 },
        { label: 'IG Story/Reel', width: 1080, height: 1920 },
        { label: 'X Header', width: 1500, height: 500 },
        { label: 'YT Thumbnail', width: 1280, height: 720 },
      ]
    },
    {
      category: 'Multi-Monitor',
      resolutions: [
        { label: 'Dual 1080p', width: 3840, height: 1080 },
        { label: 'Dual 1440p', width: 5120, height: 1440 },
        { label: 'Triple 1080p', width: 5760, height: 1080 },
      ]
    }
  ];

  // ── State ──
  const state = {
    image: null,
    fileName: '',
    display: { width: 0, height: 0, offsetX: 0, offsetY: 0 },
    crop: { x: 0, y: 0, width: 0, height: 0 },
    target: { width: 1920, height: 1080 },
    format: 'png',
    quality: 95,
    originalImage: null,
    rotation: 0,
    freeRotation: 0,
    flipH: false,
    flipV: false,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    cropStartX: 0,
    cropStartY: 0,
    resizing: false,
    resizeHandle: null,
    resizeStartX: 0,
    resizeStartY: 0,
    resizeCropStart: null,
    activePreset: '1920x1080'
  };

  // ── DOM helpers ──
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ── Elements ──
  const els = {};

  function cacheElements() {
    els.uploadScreen = $('#upload-screen');
    els.editorScreen = $('#editor-screen');
    els.dropZone = $('#drop-zone');
    els.fileInput = $('#file-input');
    els.backBtn = $('#back-btn');
    els.imageInfo = $('#image-info');
    els.previewArea = $('#preview-area');
    els.container = $('#canvas-container');
    els.previewImg = $('#preview-image');
    els.cropOverlay = $('#crop-overlay');
    els.cropHint = $('#crop-hint');
    els.presetsDiv = $('#presets');
    els.customW = $('#custom-w');
    els.customH = $('#custom-h');
    els.customApply = $('#custom-apply');
    els.formatSelect = $('#format-select');
    els.exportBtn = $('#export-btn');
    els.exportInfo = $('#export-info');
    els.qualityRow = $('#quality-row');
    els.qualitySlider = $('#quality-slider');
    els.qualityValue = $('#quality-value');
    els.rotateLeftBtn = $('#rotate-left-btn');
    els.rotateRightBtn = $('#rotate-right-btn');
    els.flipHBtn = $('#flip-h-btn');
    els.flipVBtn = $('#flip-v-btn');
    els.rotationSlider = $('#rotation-slider');
    els.rotationValue = $('#rotation-value');
    els.rotationReset = $('#rotation-reset');
  }

  // ── Upload ──
  function setupUpload() {
    const zone = els.dropZone;

    zone.addEventListener('click', () => els.fileInput.click());
    zone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        els.fileInput.click();
      }
    });

    els.fileInput.addEventListener('change', (e) => {
      if (e.target.files.length) handleFile(e.target.files[0]);
    });

    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('drag-over');
    });

    zone.addEventListener('dragleave', () => {
      zone.classList.remove('drag-over');
    });

    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) handleFile(file);
    });

    // Global drop — allows replacing image mid-edit
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => {
      // Skip if the upload zone already handled it
      if (e.target.closest('#drop-zone')) return;
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) handleFile(file);
    });
  }

  function handleFile(file) {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp', 'image/gif'];
    if (!validTypes.includes(file.type)) return;

    state.fileName = file.name.replace(/\.[^.]+$/, '');

    const img = new Image();
    img.onload = () => {
      state.originalImage = img;
      state.image = img;
      state.rotation = 0;
      state.freeRotation = 0;
      state.flipH = false;
      state.flipV = false;
      els.flipHBtn.classList.remove('active');
      els.flipVBtn.classList.remove('active');
      els.rotationSlider.value = 0;
      els.rotationValue.value = '0.0';
      showEditor();
    };
    img.src = URL.createObjectURL(file);
  }

  // ── Editor ──
  function showEditor() {
    els.uploadScreen.classList.add('hidden');
    els.editorScreen.classList.remove('hidden');

    els.previewImg.src = state.image.src;
    els.imageInfo.textContent = `${state.image.naturalWidth} × ${state.image.naturalHeight}px — ${state.fileName}`;

    // Wait for layout to settle before measuring
    setTimeout(() => {
      calculateDisplay();
      recalcCrop();
      updateExportInfo();
    }, 50);
  }

  function showUpload() {
    els.editorScreen.classList.add('hidden');
    els.uploadScreen.classList.remove('hidden');
    els.fileInput.value = '';

    if (state.originalImage) {
      URL.revokeObjectURL(state.originalImage.src);
      state.originalImage = null;
      state.image = null;
    }
  }

  // ── Display Calculation ──
  function calculateDisplay() {
    const container = els.container;
    const cw = container.clientWidth - 32; // account for padding
    const ch = container.clientHeight - 32;
    const iw = state.image.naturalWidth;
    const ih = state.image.naturalHeight;
    const imgAspect = iw / ih;
    const contAspect = cw / ch;

    let dispW, dispH;
    if (imgAspect > contAspect) {
      dispW = cw;
      dispH = cw / imgAspect;
    } else {
      dispH = ch;
      dispW = ch * imgAspect;
    }

    // Round to avoid sub-pixel issues
    dispW = Math.round(dispW);
    dispH = Math.round(dispH);

    state.display = {
      width: dispW,
      height: dispH,
      offsetX: Math.round((container.clientWidth - dispW) / 2),
      offsetY: Math.round((container.clientHeight - dispH) / 2)
    };

    // Size the actual image element to match
    els.previewImg.style.width = dispW + 'px';
    els.previewImg.style.height = dispH + 'px';
    els.previewImg.style.position = 'absolute';
    els.previewImg.style.left = state.display.offsetX + 'px';
    els.previewImg.style.top = state.display.offsetY + 'px';
  }

  // ── Crop ──
  function recalcCrop() {
    const dw = state.display.width;
    const dh = state.display.height;
    if (!dw || !dh) return;
    const ratio = state.target.width / state.target.height;

    let cropW, cropH;
    if (ratio > dw / dh) {
      cropW = dw;
      cropH = dw / ratio;
    } else {
      cropH = dh;
      cropW = dh * ratio;
    }

    cropW = Math.round(cropW);
    cropH = Math.round(cropH);

    state.crop = {
      x: state.display.offsetX + Math.round((dw - cropW) / 2),
      y: state.display.offsetY + Math.round((dh - cropH) / 2),
      width: cropW,
      height: cropH
    };

    updateCropOverlay();
  }

  function preserveCrop() {
    const dw = state.display.width;
    const dh = state.display.height;
    if (!dw || !dh) return;

    let cropW = state.crop.width;
    let cropH = state.crop.height;
    const ratio = state.target.width / state.target.height;

    // Shrink only if crop doesn't fit in new display bounds
    if (cropW > dw) {
      cropW = dw;
      cropH = cropW / ratio;
    }
    if (cropH > dh) {
      cropH = dh;
      cropW = cropH * ratio;
    }

    cropW = Math.round(cropW);
    cropH = Math.round(cropH);

    // Re-center on the image
    state.crop = {
      x: state.display.offsetX + Math.round((dw - cropW) / 2),
      y: state.display.offsetY + Math.round((dh - cropH) / 2),
      width: cropW,
      height: cropH
    };

    updateCropOverlay();
  }

  function updateCropOverlay() {
    const o = els.cropOverlay;
    o.style.left = state.crop.x + 'px';
    o.style.top = state.crop.y + 'px';
    o.style.width = state.crop.width + 'px';
    o.style.height = state.crop.height + 'px';
  }

  function clampCrop() {
    const minX = state.display.offsetX;
    const minY = state.display.offsetY;
    const maxX = state.display.offsetX + state.display.width - state.crop.width;
    const maxY = state.display.offsetY + state.display.height - state.crop.height;

    state.crop.x = Math.max(minX, Math.min(maxX, state.crop.x));
    state.crop.y = Math.max(minY, Math.min(maxY, state.crop.y));
  }

  function setupCrop() {
    const overlay = els.cropOverlay;
    const container = els.container;

    // ── Handle resize ──
    const handles = overlay.querySelectorAll('.crop-handle');
    handles.forEach(h => {
      h.addEventListener('mousedown', startResize);
      h.addEventListener('touchstart', startResize, { passive: false });
    });

    function startResize(e) {
      if (!state.image) return;
      e.preventDefault();
      e.stopPropagation(); // Don't trigger drag
      const pt = getPointer(e);
      state.resizing = true;
      state.resizeHandle = e.currentTarget.dataset.handle;
      state.resizeStartX = pt.x;
      state.resizeStartY = pt.y;
      state.resizeCropStart = { ...state.crop };
    }

    document.addEventListener('mousemove', onResize);
    document.addEventListener('touchmove', onResize, { passive: false });

    function onResize(e) {
      if (!state.resizing) return;
      e.preventDefault();
      const pt = getPointer(e);
      const dx = pt.x - state.resizeStartX;
      const dy = pt.y - state.resizeStartY;
      const s = state.resizeCropStart;
      const freeform = e.shiftKey;
      const ratio = state.target.width / state.target.height;
      const minSize = 40;

      // Anchor is the opposite corner
      let anchorX, anchorY, newX, newY, newW, newH;

      if (state.resizeHandle === 'tl') {
        anchorX = s.x + s.width;
        anchorY = s.y + s.height;
        newX = s.x + dx;
        newY = s.y + dy;
      } else if (state.resizeHandle === 'tr') {
        anchorX = s.x;
        anchorY = s.y + s.height;
        newX = s.x;
        newY = s.y + dy;
      } else if (state.resizeHandle === 'bl') {
        anchorX = s.x + s.width;
        anchorY = s.y;
        newX = s.x + dx;
        newY = s.y;
      } else {
        anchorX = s.x;
        anchorY = s.y;
        newX = s.x;
        newY = s.y;
      }

      if (freeform) {
        // Freeform: independent width/height
        if (state.resizeHandle === 'tl') {
          newW = anchorX - newX;
          newH = anchorY - newY;
        } else if (state.resizeHandle === 'tr') {
          newW = s.width + dx;
          newH = anchorY - newY;
          newX = anchorX;
        } else if (state.resizeHandle === 'bl') {
          newW = anchorX - newX;
          newH = s.height + dy;
          newY = anchorY;
        } else {
          newW = s.width + dx;
          newH = s.height + dy;
          newX = anchorX;
          newY = anchorY;
        }

        newW = Math.max(minSize, newW);
        newH = Math.max(minSize, newH);

        // Clamp to image bounds
        const imgLeft = state.display.offsetX;
        const imgTop = state.display.offsetY;
        const imgRight = imgLeft + state.display.width;
        const imgBottom = imgTop + state.display.height;

        if (state.resizeHandle === 'tl' || state.resizeHandle === 'bl') {
          newX = Math.max(imgLeft, anchorX - newW);
          newW = anchorX - newX;
        } else {
          newW = Math.min(newW, imgRight - anchorX);
        }
        if (state.resizeHandle === 'tl' || state.resizeHandle === 'tr') {
          newY = Math.max(imgTop, anchorY - newH);
          newH = anchorY - newY;
        } else {
          newH = Math.min(newH, imgBottom - anchorY);
        }

        state.crop.x = Math.round(state.resizeHandle === 'tr' || state.resizeHandle === 'br' ? anchorX : newX);
        state.crop.y = Math.round(state.resizeHandle === 'bl' || state.resizeHandle === 'br' ? anchorY : newY);
        state.crop.width = Math.round(newW);
        state.crop.height = Math.round(newH);

        // Update target and custom fields to match freeform dimensions
        const scale = state.image.naturalWidth / state.display.width;
        state.target.width = Math.round(state.crop.width * scale);
        state.target.height = Math.round(state.crop.height * scale);
        els.customW.value = state.target.width;
        els.customH.value = state.target.height;
        $$('.preset-btn').forEach(b => b.classList.remove('active'));
        state.activePreset = '';

      } else {
        // Ratio-locked: derive size from the dominant axis
        let rawW, rawH;

        if (state.resizeHandle === 'tl') {
          rawW = anchorX - (s.x + dx);
          rawH = anchorY - (s.y + dy);
        } else if (state.resizeHandle === 'tr') {
          rawW = s.width + dx;
          rawH = anchorY - (s.y + dy);
        } else if (state.resizeHandle === 'bl') {
          rawW = anchorX - (s.x + dx);
          rawH = s.height + dy;
        } else {
          rawW = s.width + dx;
          rawH = s.height + dy;
        }

        // Use whichever axis moved more to determine size
        if (Math.abs(rawW / ratio) > Math.abs(rawH)) {
          newW = Math.max(minSize, rawW);
          newH = newW / ratio;
        } else {
          newH = Math.max(minSize, rawH);
          newW = newH * ratio;
        }

        // Clamp to display bounds
        const maxW = state.display.width;
        const maxH = state.display.height;
        if (newW > maxW) { newW = maxW; newH = newW / ratio; }
        if (newH > maxH) { newH = maxH; newW = newH * ratio; }
        if (newW < minSize || newH < minSize) return;

        newW = Math.round(newW);
        newH = Math.round(newH);

        // Position based on anchor corner
        if (state.resizeHandle === 'tl') {
          state.crop.x = anchorX - newW;
          state.crop.y = anchorY - newH;
        } else if (state.resizeHandle === 'tr') {
          state.crop.x = anchorX;
          state.crop.y = anchorY - newH;
        } else if (state.resizeHandle === 'bl') {
          state.crop.x = anchorX - newW;
          state.crop.y = anchorY;
        } else {
          state.crop.x = anchorX;
          state.crop.y = anchorY;
        }

        state.crop.width = newW;
        state.crop.height = newH;
        clampCrop();
      }

      updateCropOverlay();
      updateExportInfo();
    }

    document.addEventListener('mouseup', endResize);
    document.addEventListener('touchend', endResize);

    function endResize() {
      state.resizing = false;
      state.resizeHandle = null;
    }

    // ── Drag ──
    overlay.addEventListener('mousedown', startDrag);
    overlay.addEventListener('touchstart', startDrag, { passive: false });

    document.addEventListener('mousemove', onDrag);
    document.addEventListener('touchmove', onDrag, { passive: false });

    document.addEventListener('mouseup', endDrag);
    document.addEventListener('touchend', endDrag);

    function startDrag(e) {
      if (!state.image || state.resizing) return;
      // Don't start drag if clicking a handle
      if (e.target.closest('.crop-handle')) return;
      e.preventDefault();
      const pt = getPointer(e);
      state.dragging = true;
      state.dragStartX = pt.x;
      state.dragStartY = pt.y;
      state.cropStartX = state.crop.x;
      state.cropStartY = state.crop.y;
    }

    function onDrag(e) {
      if (!state.dragging) return;
      e.preventDefault();
      const pt = getPointer(e);
      const dx = pt.x - state.dragStartX;
      const dy = pt.y - state.dragStartY;

      state.crop.x = state.cropStartX + dx;
      state.crop.y = state.cropStartY + dy;
      clampCrop();
      updateCropOverlay();
    }

    function endDrag() {
      state.dragging = false;
    }

    // ── Scroll to resize ──
    container.addEventListener('wheel', (e) => {
      if (!state.image) return;
      e.preventDefault();

      const ratio = state.target.width / state.target.height;
      const step = Math.max(10, state.crop.width * 0.05);
      const delta = e.deltaY > 0 ? -step : step;

      let newW = state.crop.width + delta;
      let newH = newW / ratio;

      // Clamp to image bounds
      const maxW = state.display.width;
      const maxH = state.display.height;

      if (ratio > maxW / maxH) {
        if (newW > maxW) { newW = maxW; newH = newW / ratio; }
      } else {
        if (newH > maxH) { newH = maxH; newW = newH * ratio; }
      }

      if (newW < 40 || newH < 40) return;

      // Keep centered
      const cx = state.crop.x + state.crop.width / 2;
      const cy = state.crop.y + state.crop.height / 2;

      state.crop.width = Math.round(newW);
      state.crop.height = Math.round(newH);
      state.crop.x = Math.round(cx - newW / 2);
      state.crop.y = Math.round(cy - newH / 2);

      clampCrop();
      updateCropOverlay();
      updateExportInfo();
    }, { passive: false });
  }

  function getPointer(e) {
    if (e.touches && e.touches.length) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  // ── Presets ──
  function setupPresets() {
    let html = '';
    for (const group of PRESETS) {
      html += `<div class="preset-group">`;
      html += `<div class="preset-group-label">${group.category}</div>`;
      html += `<div class="preset-grid">`;
      for (const res of group.resolutions) {
        const key = `${res.width}x${res.height}`;
        const active = key === state.activePreset ? ' active' : '';
        html += `<button class="preset-btn${active}" data-w="${res.width}" data-h="${res.height}" data-key="${key}">
          <span class="preset-label">${res.label}</span>
          <span class="preset-dims">${res.width} × ${res.height}</span>
        </button>`;
      }
      html += `</div></div>`;
    }
    els.presetsDiv.innerHTML = html;

    els.presetsDiv.addEventListener('click', (e) => {
      const btn = e.target.closest('.preset-btn');
      if (!btn) return;
      selectResolution(
        parseInt(btn.dataset.w),
        parseInt(btn.dataset.h),
        btn.dataset.key
      );
    });
  }

  function selectResolution(w, h, key) {
    state.target = { width: w, height: h };
    state.activePreset = key || `${w}x${h}`;

    // Update active button
    $$('.preset-btn').forEach(b => b.classList.remove('active'));
    const active = $(`.preset-btn[data-key="${state.activePreset}"]`);
    if (active) active.classList.add('active');

    if (state.image) {
      recalcCrop();
      updateExportInfo();
    }
  }

  function setupCustomResolution() {
    const apply = () => {
      const w = parseInt(els.customW.value);
      const h = parseInt(els.customH.value);
      if (!w || !h || w < 1 || h < 1) return;
      $$('.preset-btn').forEach(b => b.classList.remove('active'));
      state.activePreset = '';
      selectResolution(w, h, '');
    };

    els.customApply.addEventListener('click', apply);
    els.customH.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') apply();
    });
    els.customW.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') els.customH.focus();
    });
  }

  // ── Export ──
  function setupExport() {
    els.formatSelect.addEventListener('change', () => {
      state.format = els.formatSelect.value;
      updateQualityVisibility();
    });

    els.qualitySlider.addEventListener('input', () => {
      els.qualityValue.textContent = els.qualitySlider.value;
    });

    els.exportBtn.addEventListener('click', handleExport);
  }

  function updateQualityVisibility() {
    const lossy = state.format === 'jpeg' || state.format === 'webp';
    els.qualityRow.classList.toggle('hidden', !lossy);
  }

  function handleExport() {
    if (!state.image) return;

    const canvas = document.createElement('canvas');
    canvas.width = state.target.width;
    canvas.height = state.target.height;
    const ctx = canvas.getContext('2d');

    // Map display coords to natural image coords
    const scale = state.image.naturalWidth / state.display.width;
    const sx = (state.crop.x - state.display.offsetX) * scale;
    const sy = (state.crop.y - state.display.offsetY) * scale;
    const sw = state.crop.width * scale;
    const sh = state.crop.height * scale;

    // Use high-quality resampling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const mimeTypes = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
    const extensions = { png: 'png', jpeg: 'jpg', webp: 'webp' };

    const quality = parseInt(els.qualitySlider.value) / 100;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${state.fileName}-${state.target.width}x${state.target.height}.${extensions[state.format]}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, mimeTypes[state.format], quality);
  }

  function updateExportInfo() {
    if (!state.image || !state.display.width) {
      els.exportInfo.textContent = '';
      return;
    }

    const scale = state.image.naturalWidth / state.display.width;
    const srcW = Math.round(state.crop.width * scale);
    const srcH = Math.round(state.crop.height * scale);
    const upscale = srcW < state.target.width || srcH < state.target.height;

    let text = `Output: ${state.target.width} × ${state.target.height}\nSource crop: ${srcW} × ${srcH}px`;
    if (upscale) {
      text += '\n⚠ Source is smaller than target — upscaling may reduce quality.';
    }
    els.exportInfo.textContent = text;
  }

  // ── Rotation & Flip ──
  function applyTransform() {
    // Build a new image from the original with current rotation + flip applied
    const orig = state.originalImage;
    const totalRotation = state.rotation + state.freeRotation;
    const rad = (totalRotation * Math.PI) / 180;
    const absCos = Math.abs(Math.cos(rad));
    const absSin = Math.abs(Math.sin(rad));

    // Bounding box for the rotated image
    const w = Math.ceil(orig.naturalWidth * absCos + orig.naturalHeight * absSin);
    const h = Math.ceil(orig.naturalWidth * absSin + orig.naturalHeight * absCos);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Fill empty corners (visible at non-90° angles)
    ctx.fillStyle = '#0d0d0d';
    ctx.fillRect(0, 0, w, h);

    ctx.translate(w / 2, h / 2);
    ctx.rotate(rad);
    if (state.flipH) ctx.scale(-1, 1);
    if (state.flipV) ctx.scale(1, -1);
    ctx.drawImage(orig, -orig.naturalWidth / 2, -orig.naturalHeight / 2);

    const dataUrl = canvas.toDataURL();
    const img = new Image();
    img.onload = () => {
      state.image = img;
      els.previewImg.src = img.src;
      els.imageInfo.textContent = `${img.naturalWidth} × ${img.naturalHeight}px — ${state.fileName}`;
      setTimeout(() => {
        calculateDisplay();
        preserveCrop();
        updateExportInfo();
      }, 50);
    };
    img.src = dataUrl;
  }

  function setupTransforms() {
    els.rotateLeftBtn.addEventListener('click', () => {
      state.rotation = (state.rotation + 270) % 360;
      state.freeRotation = 0;
      els.rotationSlider.value = 0;
      els.rotationValue.value = '0.0';
      applyTransform();
    });

    els.rotateRightBtn.addEventListener('click', () => {
      state.rotation = (state.rotation + 90) % 360;
      state.freeRotation = 0;
      els.rotationSlider.value = 0;
      els.rotationValue.value = '0.0';
      applyTransform();
    });

    els.flipHBtn.addEventListener('click', () => {
      state.flipH = !state.flipH;
      els.flipHBtn.classList.toggle('active', state.flipH);
      applyTransform();
    });

    els.flipVBtn.addEventListener('click', () => {
      state.flipV = !state.flipV;
      els.flipVBtn.classList.toggle('active', state.flipV);
      applyTransform();
    });
  }

  // ── Free Rotation ──
  function setupFreeRotation() {
    let debounceTimer;

    els.rotationSlider.addEventListener('input', () => {
      state.freeRotation = parseFloat(els.rotationSlider.value);
      els.rotationValue.value = state.freeRotation.toFixed(1);
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (state.image) applyTransform();
      }, 100);
    });

    function applyFromInput() {
      let val = parseFloat(els.rotationValue.value);
      if (isNaN(val)) val = 0;
      val = Math.max(-45, Math.min(45, val));
      state.freeRotation = val;
      els.rotationSlider.value = val;
      els.rotationValue.value = val.toFixed(1);
      if (state.image) applyTransform();
    }

    els.rotationValue.addEventListener('change', applyFromInput);
    els.rotationValue.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyFromInput();
      }
    });

    els.rotationReset.addEventListener('click', () => {
      state.freeRotation = 0;
      els.rotationSlider.value = 0;
      els.rotationValue.value = '0.0';
      if (state.image) applyTransform();
    });
  }

  // ── Resize handling ──
  function setupResize() {
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.image && !els.editorScreen.classList.contains('hidden')) {
          calculateDisplay();
          recalcCrop();
          updateExportInfo();
        }
      }, 100);
    });
  }

  // ── Back button ──
  function setupNav() {
    els.backBtn.addEventListener('click', showUpload);
  }

  // ── Service Worker ──
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  // ── Init ──
  function init() {
    cacheElements();
    setupUpload();
    setupPresets();
    setupCustomResolution();
    setupCrop();
    setupExport();
    setupTransforms();
    setupFreeRotation();
    setupResize();
    setupNav();
    registerSW();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
