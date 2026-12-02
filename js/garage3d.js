(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  class Garage3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.carMesh = null;
      this.turntable = null;
      this.rafId = null;
      this.active = false;

      // Cámara orbital 360°
      this.yaw = 0.65;
      this.pitch = 0.24;
      this.distance = 6.2;
      this.autoRotate = true;
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
    }

    init() {
      if (this.renderer || typeof THREE === 'undefined') return;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x10141d);
      this.scene.fog = new THREE.Fog(0x10141d, 14, 34);

      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);

      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this._buildWorkshopEnvironment();
      this._bindPointerControls();

      window.addEventListener('resize', () => this.resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 160));
    }

    _buildWorkshopEnvironment() {
      // Iluminación de taller Los Santos / Ruta28
      const ambient = new THREE.AmbientLight(0xdbeafe, 0.55);
      this.scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xfff3e0, 1.15);
      keyLight.position.set(6, 10, 7);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      this.scene.add(keyLight);

      const fillLight = new THREE.PointLight(0x00d2ff, 1.3, 18);
      fillLight.position.set(-6, 4, -5);
      this.scene.add(fillLight);

      const warmSpot = new THREE.PointLight(0xff9f1c, 1.2, 18);
      warmSpot.position.set(5, 4, -6);
      this.scene.add(warmSpot);

      // Piso de taller con rejilla industrial
      const floorGeo = new THREE.PlaneGeometry(40, 40);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0x1a1f29,
        roughness: 0.42,
        metalness: 0.25
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.scene.add(floor);

      const grid = new THREE.GridHelper(32, 32, 0x334155, 0x222938);
      grid.position.y = 0.01;
      this.scene.add(grid);

      // Plataforma giratoria central
      this.turntable = new THREE.Group();
      const padGeo = new THREE.CylinderGeometry(3.2, 3.35, 0.14, 48);
      const padMat = new THREE.MeshStandardMaterial({
        color: 0x232a36,
        roughness: 0.3,
        metalness: 0.7
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.y = 0.07;
      pad.receiveShadow = true;
      this.turntable.add(pad);

      const ringGeo = new THREE.RingGeometry(3.16, 3.25, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.145;
      this.turntable.add(ring);
      this.scene.add(this.turntable);

      // Paredes y columnas del taller
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x141821, roughness: 0.8 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 9, 0.5), wallMat);
      backWall.position.set(0, 4.5, -10);
      this.scene.add(backWall);

      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 24), wallMat);
      sideWall.position.set(-12, 4.5, 0);
      this.scene.add(sideWall);

      // Columnas metálicas amarillas/naranjas
      const colMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.4, metalness: 0.5 });
      [[-7, -9.5], [7, -9.5], [-11.5, -3], [-11.5, 4]].forEach(([x, z]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9, 0.45), colMat);
        col.position.set(x, 4.5, z);
        this.scene.add(col);
      });

      // Letrero luminoso RUTA 28 en la pared trasera (CanvasTexture)
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 512;
      signCanvas.height = 160;
      const sctx = signCanvas.getContext('2d');
      sctx.fillStyle = '#0d111a';
      sctx.fillRect(0, 0, 512, 160);
      sctx.strokeStyle = '#ff9f1c';
      sctx.lineWidth = 8;
      sctx.strokeRect(6, 6, 500, 148);
      sctx.fillStyle = '#ffffff';
      sctx.font = 'italic bold 64px Segoe UI, sans-serif';
      sctx.textAlign = 'center';
      sctx.fillText('RUTA 28', 256, 86);
      sctx.fillStyle = '#00d2ff';
      sctx.font = 'bold 26px Segoe UI, sans-serif';
      sctx.fillText('CUSTOMS • GARAGE 3D', 256, 130);

      const signTex = new THREE.CanvasTexture(signCanvas);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 2.2),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signMesh.position.set(0, 4.6, -9.7);
      this.scene.add(signMesh);

      // Cajas de herramientas y elevadores decorativos
      const toolMat = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.4, metalness: 0.4 });
      [[-5.2, -8.5], [5.4, -8.5]].forEach(([x, z]) => {
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 0.8), toolMat);
        cabinet.position.set(x, 0.65, z);
        cabinet.castShadow = true;
        this.scene.add(cabinet);
      });

      // Llantas apiladas decorativas
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.85 });
      for (let i = 0; i < 4; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 20), tireMat);
        t.rotation.x = Math.PI / 2;
        t.position.set(8.2, 0.16 + i * 0.3, -7.8);
        this.scene.add(t);
      }
    }

    _bindPointerControls() {
      const startDrag = (x, y) => {
        this.dragging = true;
        this.lastX = x;
        this.lastY = y;
      };
      const moveDrag = (x, y) => {
        if (!this.dragging) return;
        const dx = x - this.lastX;
        const dy = y - this.lastY;
        this.lastX = x;
        this.lastY = y;
        this.yaw -= dx * 0.008;
        this.pitch = Math.max(0.08, Math.min(0.85, this.pitch + dy * 0.006));
      };
      const endDrag = () => { this.dragging = false; };

      this.canvas.addEventListener('mousedown', (e) => startDrag(e.clientX, e.clientY));
      window.addEventListener('mousemove', (e) => moveDrag(e.clientX, e.clientY));
      window.addEventListener('mouseup', endDrag);

      this.canvas.addEventListener('touchstart', (e) => {
        if (e.touches[0]) startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      window.addEventListener('touchmove', (e) => {
        if (this.dragging && e.touches[0]) moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      window.addEventListener('touchend', endDrag);

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.distance = Math.max(4.0, Math.min(9.5, this.distance + e.deltaY * 0.004));
      }, { passive: false });
    }

    setCar(carConfig) {
      if (!this.turntable) return;
      if (this.carMesh) {
        this.turntable.remove(this.carMesh);
      }
      this.carMesh = Ruta28.buildCarMesh(carConfig);
      this.carMesh.position.y = 0.14;
      this.turntable.add(this.carMesh);
    }

    setAutoRotate(enabled) {
      this.autoRotate = enabled;
    }

    resetCamera() {
      this.yaw = 0.65;
      this.pitch = 0.24;
      this.distance = 6.2;
    }

    resize() {
      if (!this.renderer || !this.camera) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 0 || h <= 0) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    start() {
      this.init();
      this.active = true;
      this.resize();
      const loop = () => {
        if (!this.active) return;
        this.rafId = requestAnimationFrame(loop);

        if (this.autoRotate && !this.dragging) {
          this.yaw += 0.0045;
        }

        // Ajuste de encuadre según orientación móvil / escritorio
        const isMobilePortrait = window.innerWidth <= 768 && window.innerHeight > window.innerWidth;
        const isMobileLandscape = window.innerHeight <= 560 && window.innerWidth <= 1200;
        const targetX = isMobilePortrait ? 0 : isMobileLandscape ? 0.05 : -0.35;
        const targetY = isMobilePortrait ? -0.55 : isMobileLandscape ? 0.62 : 0.85;
        const effectiveDist = isMobilePortrait ? Math.max(this.distance, 6.9) : isMobileLandscape ? Math.max(this.distance, 6.6) : this.distance;
        const cx = targetX + effectiveDist * Math.sin(this.yaw) * Math.cos(this.pitch);
        const cy = targetY + effectiveDist * Math.sin(this.pitch);
        const cz = effectiveDist * Math.cos(this.yaw) * Math.cos(this.pitch);

        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(targetX, targetY, 0);
        this.renderer.render(this.scene, this.camera);
      };
      loop();
    }

    stop() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
  }

  Ruta28.Garage3D = Garage3D;
})(window);
