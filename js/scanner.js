(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  class AIScanner3D {
    constructor(onCarGenerated) {
      this.onCarGenerated = onCarGenerated;
      this.uploadedImages = [];
      this.previewRenderer = null;
      this.previewScene = null;
      this.previewCamera = null;
      this.previewMesh = null;
      this.rafId = null;
      this.scanning = false;
      this.scanComplete = false;
      this.wireframeMode = true;

      this.elModal = document.getElementById('modal-scanner');
      this.elFileInput = document.getElementById('scanner-file-input');
      this.elThumbs = document.getElementById('scanner-thumbs');
      this.elName = document.getElementById('scan-car-name');
      this.elBody = document.getElementById('scan-car-body');
      this.elColor = document.getElementById('scan-car-color');
      this.elPreviewCanvas = document.getElementById('scanner-preview-canvas');
      this.elLaser = document.getElementById('scanner-scan-line');
      this.elStatus = document.getElementById('scanner-overlay-status');
      this.elProgressFill = document.getElementById('scan-progress-fill');
      this.elProgressLabel = document.getElementById('scan-progress-label');
      this.elBtnRun = document.getElementById('btn-run-ai-scan');
      this.elBtnSave = document.getElementById('btn-save-scanned-car');

      this._bindEvents();
    }

    _bindEvents() {
      this.elFileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length) this._handleFiles(files);
      });

      const dropzone = document.getElementById('scanner-dropzone');
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.style.borderColor = '#ff9f1c';
      });
      dropzone.addEventListener('dragleave', () => {
        dropzone.style.borderColor = '';
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.style.borderColor = '';
        const files = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
        if (files.length) this._handleFiles(files);
      });

      document.querySelectorAll('.sample-car-btn').forEach((btn) => {
        btn.addEventListener('click', () => this._loadSample(btn.dataset.sample));
      });

      this.elBody.addEventListener('change', () => this._refreshPreviewMesh());
      this.elColor.addEventListener('input', () => this._refreshPreviewMesh());

      this.elBtnRun.addEventListener('click', () => this.runScan());
      this.elBtnSave.addEventListener('click', () => this.saveCar());
    }

    open() {
      this.scanComplete = false;
      this.scanning = false;
      this.wireframeMode = true;
      this.elBtnSave.classList.add('hidden');
      this.elLaser.classList.add('hidden');
      this.elProgressFill.style.width = '0%';
      this.elStatus.textContent = 'Listo para escanear';
      this.elModal.classList.remove('hidden');
      this._initPreview3D();
      this._refreshPreviewMesh();
    }

    close() {
      this.elModal.classList.add('hidden');
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _initPreview3D() {
      if (!this.previewRenderer && typeof THREE !== 'undefined') {
        this.previewScene = new THREE.Scene();
        this.previewScene.background = new THREE.Color(0x070a10);
        this.previewCamera = new THREE.PerspectiveCamera(42, 320 / 220, 0.1, 50);
        this.previewCamera.position.set(4.1, 2.2, 4.4);
        this.previewCamera.lookAt(0, 0.6, 0);

        this.previewRenderer = new THREE.WebGLRenderer({ canvas: this.elPreviewCanvas, antialias: true });
        this.previewRenderer.setSize(320, 220);

        const amb = new THREE.AmbientLight(0xffffff, 0.7);
        const dir = new THREE.DirectionalLight(0xffffff, 1.0);
        dir.position.set(4, 7, 5);
        this.previewScene.add(amb, dir);

        const grid = new THREE.GridHelper(10, 14, 0x00d2ff, 0x162238);
        this.previewScene.add(grid);
      }

      if (!this.rafId && this.previewRenderer) {
        const tick = () => {
          if (this.elModal.classList.contains('hidden')) {
            this.rafId = null;
            return;
          }
          this.rafId = requestAnimationFrame(tick);
          if (this.previewMesh) {
            this.previewMesh.rotation.y += 0.015;
          }
          this.previewRenderer.render(this.previewScene, this.previewCamera);
        };
        tick();
      }
    }

    _refreshPreviewMesh() {
      if (!this.previewScene) return;
      if (this.previewMesh) {
        this.previewScene.remove(this.previewMesh);
      }
      const cfg = {
        bodyType: this.elBody.value,
        color: this.elColor.value,
        accentColor: '#00d2ff',
        wheelColor: '#d8dee9',
        wheelsStyle: 'sport',
        windowTint: 'light',
        suspensionStyle: 'street',
        exhaustStyle: 'dual',
        spoilerStyle: 'sport'
      };
      this.previewMesh = Ruta28.buildCarMesh(cfg, { wireframe: this.wireframeMode });
      this.previewScene.add(this.previewMesh);
    }

    _handleFiles(files) {
      this.uploadedImages = [];
      this.elThumbs.innerHTML = '';
      this.scanComplete = false;
      this.elBtnSave.classList.add('hidden');

      files.slice(0, 4).forEach((file, idx) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const dataUrl = ev.target.result;
          this.uploadedImages.push(dataUrl);
          const img = document.createElement('img');
          img.src = dataUrl;
          this.elThumbs.appendChild(img);

          if (idx === 0) {
            this._extractColorFromDataUrl(dataUrl);
          }
        };
        reader.readAsDataURL(file);
      });

      this.elBtnRun.disabled = false;
      this.elProgressLabel.textContent = `${Math.min(files.length, 4)} foto(s) cargadas. Presiona "Generar Modelo 3D con IA".`;
      Ruta28.audio.playClick();
    }

    _extractColorFromDataUrl(dataUrl) {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 24;
        c.height = 24;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(6, 8, 12, 10).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
        if (count > 0) {
          const hex = '#' + [r, g, b].map((v) => Math.round(v / count).toString(16).padStart(2, '0')).join('');
          this.elColor.value = hex;
          this._refreshPreviewMesh();
        }
      };
      img.src = dataUrl;
    }

    _loadSample(sampleKey) {
      const samples = {
        sport: { name: 'Coupé Turbo IA', body: 'coupe', color: '#e63946', label: 'Deportivo Rojo' },
        hatch: { name: 'Urban Hatch IA', body: 'hatchback', color: '#0077b6', label: 'Compacto Azul' },
        suv: { name: 'Raptor Trail IA', body: 'offroad', color: '#2a9d8f', label: '4x4 Verde' }
      };
      const s = samples[sampleKey] || samples.sport;
      this.elName.value = s.name;
      this.elBody.value = s.body;
      this.elColor.value = s.color;

      // Generar miniatura sintética de muestra
      this.elThumbs.innerHTML = '';
      const tc = document.createElement('canvas');
      tc.width = 120;
      tc.height = 90;
      const ctx = tc.getContext('2d');
      ctx.fillStyle = '#0d1320';
      ctx.fillRect(0, 0, 120, 90);
      ctx.fillStyle = s.color;
      ctx.fillRect(20, 38, 80, 26);
      ctx.fillRect(34, 22, 46, 20);
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(36, 66, 10, 0, Math.PI * 2);
      ctx.arc(84, 66, 10, 0, Math.PI * 2);
      ctx.fill();

      const img = document.createElement('img');
      img.src = tc.toDataURL();
      this.elThumbs.appendChild(img);

      this.uploadedImages = [img.src];
      this.elBtnRun.disabled = false;
      this.scanComplete = false;
      this.elBtnSave.classList.add('hidden');
      this.wireframeMode = true;
      this._refreshPreviewMesh();
      this.elProgressLabel.textContent = `Muestra "${s.label}" lista para reconstrucción 3D IA.`;
      Ruta28.audio.playClick();
    }

    runScan() {
      if (this.scanning) return;
      this.scanning = true;
      this.scanComplete = false;
      this.wireframeMode = true;
      this._refreshPreviewMesh();

      this.elBtnRun.disabled = true;
      this.elBtnSave.classList.add('hidden');
      this.elLaser.classList.remove('hidden');

      const stages = [
        { pct: 20, msg: 'Analizando silueta y proporciones de fotos...' },
        { pct: 48, msg: 'Generando malla poligonal 3D (Unity Mesh)...' },
        { pct: 76, msg: 'Mapeando texturas y color de carrocería...' },
        { pct: 100, msg: 'Modelo 3D renderizado y listo para Ruta28!' }
      ];

      let step = 0;
      const timer = setInterval(() => {
        const st = stages[step];
        this.elProgressFill.style.width = st.pct + '%';
        this.elStatus.textContent = st.msg;
        this.elProgressLabel.textContent = st.msg;

        if (st.pct === 76) {
          // Cambiar de wireframe a modelo sólido renderizado
          this.wireframeMode = false;
          this._refreshPreviewMesh();
        }

        step++;
        if (step >= stages.length) {
          clearInterval(timer);
          this.scanning = false;
          this.scanComplete = true;
          this.elLaser.classList.add('hidden');
          this.elBtnRun.disabled = false;
          this.elBtnSave.classList.remove('hidden');
          Ruta28.audio.playConfirm();
        }
      }, 650);
    }

    saveCar() {
      if (!this.scanComplete) return;
      const body = this.elBody.value;
      const baseByBody = {
        hatchback: { speed: 70, accel: 76, handling: 79, braking: 75, nitro: 68 },
        coupe: { speed: 82, accel: 80, handling: 81, braking: 76, nitro: 74 },
        sedan: { speed: 77, accel: 75, handling: 77, braking: 76, nitro: 70 },
        offroad: { speed: 72, accel: 74, handling: 78, braking: 74, nitro: 72 },
        formula: { speed: 91, accel: 89, handling: 93, braking: 89, nitro: 78 }
      };

      const newCar = {
        id: 'car-ai-' + Date.now(),
        name: (this.elName.value || 'Mi Auto IA').trim(),
        bodyType: body,
        origin: 'Escaneado por IA 3D (Fotos Usuario)',
        color: this.elColor.value,
        accentColor: '#00d2ff',
        wheelColor: '#d8dee9',
        wheelsStyle: body === 'offroad' ? 'offroad' : 'sport',
        windowTint: 'light',
        suspensionStyle: body === 'offroad' ? 'lifted' : 'street',
        exhaustStyle: 'dual',
        spoilerStyle: body === 'offroad' ? 'none' : 'sport',
        baseStats: baseByBody[body] || baseByBody.hatchback,
        installed: {
          engine: 'eng-lvl1',
          brakes: 'brk-street',
          transmission: 'trn-stock',
          suspension: body === 'offroad' ? 'susp-rally' : 'susp-street',
          exhaust: 'exh-dual',
          tint: 'tint-light',
          wheels: body === 'offroad' ? 'whl-offroad' : 'whl-sport',
          spoiler: body === 'offroad' ? 'spl-none' : 'spl-sport',
          nitro: 'nit-base'
        }
      };

      this.close();
      if (this.onCarGenerated) this.onCarGenerated(newCar);
    }
  }

  Ruta28.AIScanner3D = AIScanner3D;
})(window);
