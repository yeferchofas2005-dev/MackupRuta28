(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  class Race3D {
    constructor(canvas, minimapCanvas) {
      this.canvas = canvas;
      this.minimapCanvas = minimapCanvas;
      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.rafId = null;
      this.active = false;
      this.paused = false;

      // Datos de pista y estado
      this.track = null;
      this.mode = null;
      this.carConfig = null;
      this.carStats = null;
      this.totalLaps = 3;
      this.onFinish = null;

      this.spline = null;
      this.samples = [];
      this.minimapBounds = null;

      // Estado del jugador
      this.playerMesh = null;
      this.playerState = {};
      this.npcs = [];
      this.particles = [];
      this.cameraMode = 0; // 0: chase, 1: hood, 2: far

      // Inputs
      this.keys = {};
      this.touch = { steer: 0, throttle: 0, brake: 0, drift: false, nitro: false };
      this.sensitivity = 1.0;

      // Tiempos y conteo
      this.countdownTimer = 0;
      this.raceStarted = false;
      this.raceFinished = false;
      this.elapsedTime = 0;
      this.score = 0;
      this.lastFrameTime = 0;

      this._bindInputs();
    }

    _bindInputs() {
      window.addEventListener('keydown', (e) => {
        this.keys[e.code] = true;
      });
      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Joystick táctil / mouse
      const zone = document.getElementById('joystick-zone');
      const knob = document.getElementById('joystick-knob');
      if (zone && knob) {
        let joyActive = false;
        const updateJoy = (clientX, clientY) => {
          const rect = zone.getBoundingClientRect();
          const maxR = Math.max(24, (rect.width - knob.offsetWidth) / 2);
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          let dx = clientX - cx;
          let dy = clientY - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dy = (dy / dist) * maxR;
          }
          knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
          this.touch.steer = dx / maxR;
          // Permitir acelerar/frenar ligeramente desde el joystick si se empuja arriba/abajo
          this.touch.joyThrottle = dy < -(maxR * 0.35) ? Math.min(1, -dy / maxR) : 0;
          this.touch.joyBrake = dy > (maxR * 0.38) ? Math.min(1, dy / maxR) : 0;
        };
        const resetJoy = () => {
          joyActive = false;
          knob.style.transform = 'translate(-50%, -50%)';
          this.touch.steer = 0;
          this.touch.joyThrottle = 0;
          this.touch.joyBrake = 0;
        };

        zone.addEventListener('mousedown', (e) => { joyActive = true; updateJoy(e.clientX, e.clientY); });
        window.addEventListener('mousemove', (e) => { if (joyActive) updateJoy(e.clientX, e.clientY); });
        window.addEventListener('mouseup', () => { if (joyActive) resetJoy(); });

        zone.addEventListener('touchstart', (e) => {
          joyActive = true;
          if (e.touches[0]) updateJoy(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        zone.addEventListener('touchmove', (e) => {
          if (joyActive && e.touches[0]) updateJoy(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        zone.addEventListener('touchend', resetJoy);
      }

      // Pedales y botones de acción
      const bindHold = (id, onDown, onUp) => {
        const el = document.getElementById(id);
        if (!el) return;
        const down = (e) => { e.preventDefault(); el.classList.add('pressed'); onDown(); };
        const up = () => { el.classList.remove('pressed'); onUp(); };
        el.addEventListener('mousedown', down);
        el.addEventListener('touchstart', down, { passive: false });
        window.addEventListener('mouseup', up);
        window.addEventListener('touchend', up);
      };

      bindHold('btn-accel', () => { this.touch.throttle = 1; }, () => { this.touch.throttle = 0; });
      bindHold('btn-brake', () => { this.touch.brake = 1; }, () => { this.touch.brake = 0; });
      bindHold('btn-drift', () => { this.touch.drift = true; }, () => { this.touch.drift = false; });
      bindHold('btn-nitro', () => { this.touch.nitro = true; }, () => { this.touch.nitro = false; });
    }

    _ensureRenderer() {
      if (this.renderer || typeof THREE === 'undefined') return;
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 160));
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

    setPaused(val) {
      this.paused = Boolean(val);
      this.lastFrameTime = performance.now();
    }

    cycleCamera() {
      this.cameraMode = (this.cameraMode + 1) % 3;
      const labels = ['Cámara Persecución', 'Cámara Capó', 'Cámara Panorámica'];
      this._showToast(labels[this.cameraMode]);
    }

    startRace(config) {
      this._ensureRenderer();
      this.track = config.track;
      this.mode = config.mode;
      this.carConfig = config.carConfig;
      this.carStats = config.carStats;
      this.totalLaps = config.mode.id === 'timetrial' ? 2 : (config.laps || 3);
      this.sensitivity = config.sensitivity || 1.0;
      this.onFinish = config.onFinish;

      this.paused = false;
      this.raceStarted = false;
      this.raceFinished = false;
      this.elapsedTime = 0;
      this.score = 0;
      this.particles = [];
      this.npcs = [];

      this._buildRaceScene();
      this.resize();
      this.active = true;
      this.lastFrameTime = performance.now();
      this._startCountdown();

      Ruta28.audio.startEngine();

      const loop = (now) => {
        if (!this.active) return;
        this.rafId = requestAnimationFrame(loop);
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;

        if (!this.paused) {
          this._update(dt);
          this.renderer.render(this.scene, this.camera);
        }
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      Ruta28.audio.stopEngine();
    }

    _buildRaceScene() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(this.track.skyColor);
      this.scene.fog = new THREE.Fog(this.track.fogColor, 65, 290);

      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(62, w / h, 0.2, 450);

      // Luces
      const isNight = this.track.theme === 'urban';
      const amb = new THREE.AmbientLight(isNight ? 0x6b84b8 : 0xffffff, isNight ? 0.65 : 0.72);
      this.scene.add(amb);

      const sun = new THREE.DirectionalLight(isNight ? 0xa5d8ff : 0xfff5e4, isNight ? 0.75 : 1.15);
      sun.position.set(80, 140, 60);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      this.scene.add(sun);

      // Suelo amplio
      const groundGeo = new THREE.PlaneGeometry(900, 900);
      const groundMat = new THREE.MeshStandardMaterial({
        color: this.track.groundColor,
        roughness: 0.92
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.05;
      ground.receiveShadow = true;
      this.scene.add(ground);

      // Spline de la pista (escala 1.45x para carreras cómodas y rápidas)
      const scale = 1.45;
      const pts = this.track.waypoints.map((p) => new THREE.Vector3(p[0] * scale, 0, p[1] * scale));
      this.spline = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);

      const segCount = 260;
      this.samples = [];
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

      for (let i = 0; i < segCount; i++) {
        const t = i / segCount;
        const pos = this.spline.getPointAt(t);
        const tangent = this.spline.getTangentAt(t).normalize();
        const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        this.samples.push({ t, pos, tangent, right });

        if (pos.x < minX) minX = pos.x;
        if (pos.x > maxX) maxX = pos.x;
        if (pos.z < minZ) minZ = pos.z;
        if (pos.z > maxZ) maxZ = pos.z;
      }
      this.minimapBounds = { minX: minX - 25, maxX: maxX + 25, minZ: minZ - 25, maxZ: maxZ + 25 };

      this._buildTrackGeometry();
      this._buildTrackScenery();
      this._spawnRacers();
    }

    _buildTrackGeometry() {
      const halfW = this.track.roadWidth / 2;
      const n = this.samples.length;
      const positions = [];
      const uvs = [];
      const indices = [];

      for (let i = 0; i <= n; i++) {
        const s = this.samples[i % n];
        const leftPt = s.pos.clone().addScaledVector(s.right, -halfW);
        const rightPt = s.pos.clone().addScaledVector(s.right, halfW);

        positions.push(leftPt.x, 0.02, leftPt.z);
        positions.push(rightPt.x, 0.02, rightPt.z);

        const v = (i / n) * 40;
        uvs.push(0, v, 1, v);

        if (i < n) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2);
          indices.push(base + 1, base + 3, base + 2);
        }
      }

      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      roadGeo.setIndex(indices);
      roadGeo.computeVertexNormals();

      // Textura procedural de carretera (asfalto/tierra + líneas)
      const texCanvas = document.createElement('canvas');
      texCanvas.width = 256;
      texCanvas.height = 256;
      const tctx = texCanvas.getContext('2d');
      tctx.fillStyle = '#' + this.track.roadColor.toString(16).padStart(6, '0');
      tctx.fillRect(0, 0, 256, 256);

      if (this.track.theme === 'offroad') {
        tctx.fillStyle = 'rgba(0,0,0,0.14)';
        for (let i = 0; i < 120; i++) {
          tctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 4);
        }
      } else {
        // Bordes blancos y línea discontinua central
        tctx.fillStyle = '#e2e8f0';
        tctx.fillRect(6, 0, 6, 256);
        tctx.fillRect(244, 0, 6, 256);
        tctx.fillStyle = this.track.theme === 'urban' ? '#ff9f1c' : 'rgba(255,255,255,0.5)';
        tctx.fillRect(125, 20, 6, 90);
        tctx.fillRect(125, 145, 6, 90);
      }

      const roadTex = new THREE.CanvasTexture(texCanvas);
      roadTex.wrapS = THREE.RepeatWrapping;
      roadTex.wrapT = THREE.RepeatWrapping;

      const roadMat = new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: this.track.theme === 'urban' ? 0.25 : 0.78,
        metalness: this.track.theme === 'urban' ? 0.35 : 0.08
      });

      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.receiveShadow = true;
      this.scene.add(roadMesh);

      // Arco de Meta / Salida en t = 0
      const startS = this.samples[0];
      const startYaw = Math.atan2(-startS.tangent.x, -startS.tangent.z);
      const archGroup = new THREE.Group();
      archGroup.position.copy(startS.pos);
      archGroup.rotation.y = startYaw;

      const postMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, metalness: 0.5 });
      [-halfW - 0.6, halfW + 0.6].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.9), postMat);
        post.position.set(px, 3.1, 0);
        archGroup.add(post);
      });

      const bannerCanvas = document.createElement('canvas');
      bannerCanvas.width = 512;
      bannerCanvas.height = 128;
      const bctx = bannerCanvas.getContext('2d');
      bctx.fillStyle = '#0b0e14';
      bctx.fillRect(0, 0, 512, 128);
      bctx.fillStyle = '#ff9f1c';
      bctx.font = 'bold 52px Segoe UI, sans-serif';
      bctx.textAlign = 'center';
      bctx.fillText('RUTA 28 • META', 256, 82);
      const bannerTex = new THREE.CanvasTexture(bannerCanvas);

      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(halfW * 2 + 2.2, 1.8, 0.8),
        new THREE.MeshBasicMaterial({ map: bannerTex })
      );
      banner.position.set(0, 5.6, 0);
      archGroup.add(banner);
      this.scene.add(archGroup);
    }

    _buildTrackScenery() {
      const halfW = this.track.roadWidth / 2;
      const theme = this.track.theme;

      for (let i = 0; i < this.samples.length; i += 6) {
        const s = this.samples[i];
        const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

        if (theme === 'f1') {
          // Pianos rojos y blancos alternados en el borde
          const curbColor = (i / 6) % 2 === 0 ? 0xe63946 : 0xffffff;
          const curbMat = new THREE.MeshStandardMaterial({ color: curbColor });
          [-1, 1].forEach((side) => {
            const curb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 4.4), curbMat);
            const p = s.pos.clone().addScaledVector(s.right, side * (halfW + 0.65));
            curb.position.set(p.x, 0.08, p.z);
            curb.rotation.y = yaw;
            this.scene.add(curb);
          });
          if (i % 36 === 0) {
            const stand = new THREE.Mesh(
              new THREE.BoxGeometry(12, 6, 22),
              new THREE.MeshStandardMaterial({ color: 0x334155 })
            );
            const sp = s.pos.clone().addScaledVector(s.right, halfW + 14);
            stand.position.set(sp.x, 3, sp.z);
            stand.rotation.y = yaw;
            this.scene.add(stand);
          }
        } else if (theme === 'nascar') {
          // Muros exteriores blancos/naranjas
          const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0 });
          const wall = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 7.5), wallMat);
          const wp = s.pos.clone().addScaledVector(s.right, halfW + 1.4);
          wall.position.set(wp.x, 0.7, wp.z);
          wall.rotation.y = yaw;
          this.scene.add(wall);
        } else if (theme === 'offroad') {
          // Árboles y rocas alrededor
          [-1, 1].forEach((side) => {
            if (Math.random() > 0.35) {
              const offset = halfW + 5 + Math.random() * 14;
              const tp = s.pos.clone().addScaledVector(s.right, side * offset);
              const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.35, 0.5, 2.4, 6),
                new THREE.MeshStandardMaterial({ color: 0x5c3a21 })
              );
              trunk.position.set(tp.x, 1.2, tp.z);
              const foliage = new THREE.Mesh(
                new THREE.ConeGeometry(2.2, 5.2, 7),
                new THREE.MeshStandardMaterial({ color: 0x2d6a4f })
              );
              foliage.position.set(tp.x, 4.4, tp.z);
              this.scene.add(trunk, foliage);
            }
          });
        } else if (theme === 'urban') {
          // Edificios iluminados y farolas neón (Urbano 7 Agosto)
          [-1, 1].forEach((side) => {
            if (i % 12 === 0) {
              const h = 10 + Math.random() * 18;
              const bMat = new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                emissive: Math.random() > 0.5 ? 0x0ea5e9 : 0xff9f1c,
                emissiveIntensity: 0.16
              });
              const bld = new THREE.Mesh(new THREE.BoxGeometry(10, h, 12), bMat);
              const bp = s.pos.clone().addScaledVector(s.right, side * (halfW + 10));
              bld.position.set(bp.x, h / 2, bp.z);
              bld.rotation.y = yaw;
              this.scene.add(bld);
            }
            // Postes con luz ámbar/cian
            if (i % 18 === 0) {
              const lp = s.pos.clone().addScaledVector(s.right, side * (halfW + 1.5));
              const lamp = new THREE.Mesh(
                new THREE.BoxGeometry(0.3, 4.8, 0.3),
                new THREE.MeshBasicMaterial({ color: side > 0 ? 0xff9f1c : 0x00d2ff })
              );
              lamp.position.set(lp.x, 2.4, lp.z);
              this.scene.add(lamp);
            }
          });
        }
      }
    }

    _spawnRacers() {
      const startIdx = 2;
      const startSample = this.samples[startIdx];
      const baseYaw = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);

      // Jugador
      this.playerMesh = Ruta28.buildCarMesh(this.carConfig);
      const playerStart = startSample.pos.clone().addScaledVector(startSample.right, -2.4);
      this.playerMesh.position.set(playerStart.x, 0, playerStart.z);
      this.playerMesh.rotation.y = baseYaw;
      this.scene.add(this.playerMesh);

      const s = this.carStats;
      const startT = startIdx / this.samples.length;
      this.playerState = {
        pos: playerStart.clone(),
        yaw: baseYaw,
        speed: 0,
        maxSpeed: 38 + (s.speed / 100) * 30, // ~140-260 km/h escalado
        accel: 18 + (s.accel / 100) * 18,
        handling: 1.9 + (s.handling / 100) * 1.1,
        braking: 28 + (s.braking / 100) * 18,
        nitro: 100,
        nitroChargeRate: 5 + (s.nitro / 100) * 10,
        driftAngle: 0,
        t: startT,
        lap: 1,
        passedHalf: false,
        totalProgress: startT,
        nearestIdx: startIdx
      };

      // NPCs según modo
      const npcColors = ['#e63946', '#00d2ff', '#ffbe0b', '#8338ec', '#38b000'];
      const npcBodies = ['coupe', 'hatchback', 'sedan', 'coupe', 'offroad'];
      const npcCount = this.mode.npcCount || 0;

      for (let i = 0; i < npcCount; i++) {
        const idx = (startIdx + 2 + i * 2) % this.samples.length;
        const smp = this.samples[idx];
        const laneOffset = (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 3) * 0.9);
        const npcCfg = {
          bodyType: this.track.theme === 'f1' ? 'formula' : npcBodies[i % npcBodies.length],
          color: npcColors[i % npcColors.length],
          accentColor: '#ffffff',
          wheelColor: '#d8dee9',
          wheelsStyle: 'sport',
          windowTint: 'limo',
          suspensionStyle: 'street',
          exhaustStyle: 'dual',
          spoilerStyle: 'sport'
        };
        const mesh = Ruta28.buildCarMesh(npcCfg);
        const pos = smp.pos.clone().addScaledVector(smp.right, laneOffset);
        const nyaw = Math.atan2(-smp.tangent.x, -smp.tangent.z);
        mesh.position.set(pos.x, 0, pos.z);
        mesh.rotation.y = nyaw;
        this.scene.add(mesh);

        const skillFactor = this.mode.id === '1v1' ? 0.96 : (0.78 + i * 0.05);
        const npcT = idx / this.samples.length;
        this.npcs.push({
          name: this.mode.id === '1v1' ? 'Rival Ruta28 Pro' : `NPC #${i + 1}`,
          mesh,
          t: npcT,
          laneOffset,
          baseSpeed: (36 + (s.speed / 100) * 26) * skillFactor,
          lap: 1,
          totalProgress: npcT,
          color: npcColors[i % npcColors.length]
        });
      }
    }

    _startCountdown() {
      const banner = document.getElementById('race-center-banner');
      banner.classList.remove('hidden');
      let count = 3;
      banner.textContent = '3';
      Ruta28.audio.playCountdown(false);

      const iv = setInterval(() => {
        if (!this.active) {
          clearInterval(iv);
          return;
        }
        count--;
        if (count > 0) {
          banner.textContent = String(count);
          Ruta28.audio.playCountdown(false);
        } else if (count === 0) {
          banner.textContent = 'GO!';
          this.raceStarted = true;
          Ruta28.audio.playCountdown(true);
        } else {
          banner.classList.add('hidden');
          clearInterval(iv);
        }
      }, 850);
    }

    _showToast(msg) {
      const el = document.getElementById('race-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
    }

    _findNearestSample(pos, hintIdx) {
      const n = this.samples.length;
      let bestIdx = hintIdx;
      let bestDist = Infinity;

      // Ventana local primero
      for (let off = -18; off <= 18; off++) {
        const idx = (hintIdx + off + n) % n;
        const d = pos.distanceToSquared(this.samples[idx].pos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      }
      // Fallback completo si está lejos
      if (bestDist > 900) {
        for (let i = 0; i < n; i++) {
          const d = pos.distanceToSquared(this.samples[i].pos);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }
      return bestIdx;
    }

    _spawnSmoke(pos) {
      const geo = new THREE.SphereGeometry(0.28, 6, 6);
      const mat = new THREE.MeshBasicMaterial({
        color: this.track.theme === 'offroad' ? 0xb08968 : 0xdbeafe,
        transparent: true,
        opacity: 0.55
      });
      const p = new THREE.Mesh(geo, mat);
      p.position.set(pos.x + (Math.random() - 0.5) * 0.8, 0.25, pos.z + (Math.random() - 0.5) * 0.8);
      this.scene.add(p);
      this.particles.push({ mesh: p, life: 0.45 });
    }

    _update(dt) {
      if (this.raceStarted && !this.raceFinished) {
        this.elapsedTime += dt;
        this._updatePlayer(dt);
        this._updateNPCs(dt);
      }
      this._updateParticles(dt);
      this._updateCamera(dt);
      this._updateHUD();
    }

    _updatePlayer(dt) {
      const ps = this.playerState;

      // Leer entradas combinadas (teclado + táctil)
      const kThrottle = (this.keys.KeyW || this.keys.ArrowUp) ? 1 : 0;
      const kBrake = (this.keys.KeyS || this.keys.ArrowDown) ? 1 : 0;
      const kLeft = (this.keys.KeyA || this.keys.ArrowLeft) ? 1 : 0;
      const kRight = (this.keys.KeyD || this.keys.ArrowRight) ? 1 : 0;
      const kDrift = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight);
      const kNitro = Boolean(this.keys.Space || this.keys.KeyN);

      const throttle = Math.max(kThrottle, this.touch.throttle, this.touch.joyThrottle || 0);
      const brake = Math.max(kBrake, this.touch.brake, this.touch.joyBrake || 0);
      const steerInput = Math.max(-1, Math.min(1, (kRight - kLeft) + this.touch.steer));
      const isDrifting = (kDrift || this.touch.drift) && Math.abs(ps.speed) > 10;
      const wantsNitro = (kNitro || this.touch.nitro) && ps.nitro > 2 && throttle > 0.1;

      // Nitro: consumo y recarga
      const nitroBtn = document.getElementById('btn-nitro');
      if (wantsNitro) {
        ps.nitro = Math.max(0, ps.nitro - 28 * dt);
        if (nitroBtn) nitroBtn.classList.add('active-boost');
      } else {
        const recharge = ps.nitroChargeRate * (isDrifting ? 3.2 : 1.0);
        ps.nitro = Math.min(100, ps.nitro + recharge * dt);
        if (nitroBtn) nitroBtn.classList.remove('active-boost');
      }

      const speedMult = wantsNitro ? 1.32 : isDrifting ? 0.92 : 1.0;
      const currentMax = ps.maxSpeed * speedMult * (this.track.surfaceGrip < 0.9 ? 0.94 : 1.0);

      // Aceleración / Freno / Reversa
      if (throttle > 0) {
        ps.speed += ps.accel * throttle * (wantsNitro ? 1.65 : 1.0) * dt;
      } else if (brake > 0) {
        if (ps.speed > 1) {
          ps.speed -= ps.braking * brake * dt;
        } else {
          ps.speed -= ps.accel * 0.55 * brake * dt;
        }
      } else {
        // Rozamiento natural
        ps.speed *= Math.pow(0.45, dt);
      }

      ps.speed = Math.max(-14, Math.min(currentMax, ps.speed));

      // Dirección y ángulo de derrape
      const speedFactor = Math.min(1, Math.abs(ps.speed) / 14);
      const dirSign = ps.speed >= -0.2 ? 1 : -1;
      const turnPower = ps.handling * (isDrifting ? 1.38 : 1.0) * this.sensitivity;
      ps.yaw -= steerInput * turnPower * speedFactor * dirSign * dt;

      const targetDrift = isDrifting ? -steerInput * 0.38 : 0;
      ps.driftAngle += (targetDrift - ps.driftAngle) * Math.min(1, dt * 8);

      // Movimiento hacia -Z local rotado por yaw
      const fwdX = -Math.sin(ps.yaw);
      const fwdZ = -Math.cos(ps.yaw);
      ps.pos.x += fwdX * ps.speed * dt;
      ps.pos.z += fwdZ * ps.speed * dt;

      // Contención en pista y progreso
      const newIdx = this._findNearestSample(ps.pos, ps.nearestIdx);
      ps.nearestIdx = newIdx;
      const smp = this.samples[newIdx];
      const toCar = ps.pos.clone().sub(smp.pos);
      const latDist = toCar.dot(smp.right);
      const maxLat = this.track.roadWidth * 0.58;

      if (Math.abs(latDist) > maxLat) {
        const clamped = Math.sign(latDist) * maxLat;
        ps.pos.copy(smp.pos).addScaledVector(smp.right, clamped);
        ps.speed *= 0.94;
      }

      // Vueltas y progreso continuo
      const prevT = ps.t;
      const newT = smp.t;
      ps.t = newT;
      if (newT > 0.35 && newT < 0.75) {
        ps.passedHalf = true;
      }
      if (prevT > 0.85 && newT < 0.15 && ps.passedHalf) {
        ps.lap++;
        ps.passedHalf = false;
        this.score += 1000;
        if (ps.lap > this.totalLaps) {
          this._finishRace();
        } else {
          this._showToast(`¡VUELTA ${ps.lap}/${this.totalLaps}!`);
          Ruta28.audio.playConfirm();
        }
      }
      ps.totalProgress = (ps.lap - 1) + ps.t;

      // Puntos por velocidad y derrape
      this.score += (Math.abs(ps.speed) * (isDrifting ? 2.5 : 0.4)) * dt;

      // Actualizar malla 3D del jugador
      this.playerMesh.position.copy(ps.pos);
      this.playerMesh.rotation.y = ps.yaw + ps.driftAngle;

      // Girar ruedas y flamas de nitro
      const ud = this.playerMesh.userData;
      if (ud) {
        ud.wheelPivots.forEach((wp) => {
          if (wp.front) wp.pivot.rotation.y = -steerInput * 0.42;
        });
        ud.wheelSpinMeshes.forEach((wm) => {
          wm.rotation.x -= ps.speed * dt * 0.9;
        });
        ud.exhaustFlames.forEach((fl) => {
          fl.visible = wantsNitro;
          if (wantsNitro) fl.scale.setScalar(0.85 + Math.random() * 0.45);
        });
      }

      if ((isDrifting || this.track.theme === 'offroad') && Math.abs(ps.speed) > 16 && Math.random() < 0.45) {
        this._spawnSmoke(ps.pos);
      }

      Ruta28.audio.updateEngine(Math.abs(ps.speed) / ps.maxSpeed, wantsNitro, isDrifting);
    }

    _updateNPCs(dt) {
      const lengthApprox = this.spline.getLength();
      this.npcs.forEach((npc) => {
        // Suave rubber-banding para mantener carrera competitiva
        const diff = this.playerState.totalProgress - npc.totalProgress;
        const rb = Math.max(0.88, Math.min(1.16, 1 + diff * 0.45));
        const spd = npc.baseSpeed * rb;

        const prevT = npc.t;
        npc.t = (npc.t + (spd * dt) / lengthApprox) % 1;
        if (prevT > 0.85 && npc.t < 0.15) {
          npc.lap++;
        }
        npc.totalProgress = (npc.lap - 1) + npc.t;

        const pos = this.spline.getPointAt(npc.t);
        const tangent = this.spline.getTangentAt(npc.t).normalize();
        const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

        pos.addScaledVector(right, npc.laneOffset);
        npc.mesh.position.copy(pos);
        npc.mesh.rotation.y = Math.atan2(-tangent.x, -tangent.z);

        const ud = npc.mesh.userData;
        if (ud && ud.wheelSpinMeshes) {
          ud.wheelSpinMeshes.forEach((wm) => { wm.rotation.x -= spd * dt * 0.8; });
        }
      });
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.mesh.position.y += dt * 1.4;
        pt.mesh.scale.addScalar(dt * 1.6);
        pt.mesh.material.opacity = Math.max(0, pt.life * 1.1);
        if (pt.life <= 0) {
          this.scene.remove(pt.mesh);
          this.particles.splice(i, 1);
        }
      }
    }

    _updateCamera(dt) {
      const ps = this.playerState;
      const fwdX = -Math.sin(ps.yaw);
      const fwdZ = -Math.cos(ps.yaw);

      let dist = 7.6;
      let height = 3.2;
      let lookAhead = 8;

      if (this.cameraMode === 1) {
        // Cámara Capó
        dist = -0.3;
        height = 1.45;
        lookAhead = 18;
      } else if (this.cameraMode === 2) {
        // Cámara Panorámica
        dist = 11.5;
        height = 5.4;
        lookAhead = 10;
      }

      const desiredPos = new THREE.Vector3(
        ps.pos.x - fwdX * dist,
        ps.pos.y + height,
        ps.pos.z - fwdZ * dist
      );
      this.camera.position.lerp(desiredPos, Math.min(1, dt * 10));

      const lookTarget = new THREE.Vector3(
        ps.pos.x + fwdX * lookAhead,
        ps.pos.y + 1.0,
        ps.pos.z + fwdZ * lookAhead
      );
      this.camera.lookAt(lookTarget);

      // FOV dinámico con velocidad/nitro
      const targetFov = 60 + (Math.abs(ps.speed) / ps.maxSpeed) * 14;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    _getPlayerRank() {
      let rank = 1;
      this.npcs.forEach((n) => {
        if (n.totalProgress > this.playerState.totalProgress) rank++;
      });
      return rank;
    }

    _updateHUD() {
      const ps = this.playerState;
      const kmh = Math.round(Math.abs(ps.speed) * 3.7);
      const gear = kmh < 25 ? '1st' : kmh < 65 ? '2nd' : kmh < 110 ? '3rd' : kmh < 155 ? '4th' : kmh < 205 ? '5th' : '6th';

      document.getElementById('hud-speed').textContent = kmh;
      document.getElementById('hud-gear').textContent = gear;
      document.getElementById('hud-nitro-pct').textContent = Math.round(ps.nitro) + '%';
      document.getElementById('hud-score').textContent = Math.floor(this.score).toLocaleString();
      document.getElementById('hud-time').textContent = Ruta28.formatTime(this.elapsedTime);

      const rank = this._getPlayerRank();
      const totalRacers = 1 + this.npcs.length;
      const ord = ['1st', '2nd', '3rd', '4th', '5th', '6th'][rank - 1] || `${rank}th`;
      document.getElementById('hud-position').textContent = this.mode.id === 'timetrial' ? 'SOLO' : `${ord}/${totalRacers}`;
      document.getElementById('hud-lap').textContent = `${Math.min(ps.lap, this.totalLaps)}/${this.totalLaps}`;

      // Arco RPM SVG
      const rpmArc = document.getElementById('rpm-arc');
      if (rpmArc) {
        const ratio = Math.min(1, Math.abs(ps.speed) / ps.maxSpeed);
        const radius = 58;
        const startA = 0;
        const endA = ratio * Math.PI * 1.5;
        const x1 = 70 + radius * Math.cos(startA);
        const y1 = 70 + radius * Math.sin(startA);
        const x2 = 70 + radius * Math.cos(endA);
        const y2 = 70 + radius * Math.sin(endA);
        const largeArc = endA > Math.PI ? 1 : 0;
        rpmArc.setAttribute('d', ratio < 0.02 ? '' : `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`);
      }

      this._drawMinimap();
    }

    _drawMinimap() {
      const ctx = this.minimapCanvas.getContext('2d');
      const w = this.minimapCanvas.width;
      const h = this.minimapCanvas.height;
      const b = this.minimapBounds;
      const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
      const scale = (w - 16) / span;

      const toM = (x, z) => ({
        x: 8 + (x - b.minX) * scale,
        y: 8 + (z - b.minZ) * scale
      });

      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      this.samples.forEach((s, idx) => {
        const p = toM(s.pos.x, s.pos.z);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.stroke();

      // NPCs
      this.npcs.forEach((n) => {
        const p = toM(n.mesh.position.x, n.mesh.position.z);
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Jugador
      const pp = toM(this.playerState.pos.x, this.playerState.pos.z);
      ctx.fillStyle = '#00d2ff';
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    _finishRace() {
      this.raceFinished = true;
      Ruta28.audio.stopEngine();
      Ruta28.audio.playConfirm();

      const rank = this._getPlayerRank();
      const totalRacers = 1 + this.npcs.length;

      if (this.onFinish) {
        this.onFinish({
          rank,
          totalRacers,
          time: this.elapsedTime,
          score: Math.floor(this.score)
        });
      }
    }
  }

  Ruta28.formatTime = function (sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const cs = Math.floor((sec * 100) % 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  Ruta28.Race3D = Race3D;
})(window);
