(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  function getSuspensionOffset(style) {
    if (style === 'lowered') return -0.08;
    if (style === 'competition') return -0.11;
    if (style === 'lifted') return 0.22;
    return 0.0;
  }

  function getTintOpacity(tint) {
    if (tint === 'limo') return 0.92;
    if (tint === 'light') return 0.65;
    return 0.35;
  }

  function buildWheel(radius, width, wheelColor, wheelStyle) {
    const wheelGroup = new THREE.Group();

    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.85,
      metalness: 0.1
    });
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wheelGroup.add(tire);

    // Rin
    const rimRadius = radius * 0.64;
    const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.02, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(wheelColor || '#d0d7de'),
      roughness: 0.25,
      metalness: 0.85
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheelGroup.add(rim);

    // Radios del rin según estilo
    const spokeCount = wheelStyle === 'mercy' ? 6 : wheelStyle === 'offroad' ? 4 : 5;
    const spokeMat = new THREE.MeshStandardMaterial({
      color: 0x11141a,
      roughness: 0.4,
      metalness: 0.6
    });
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const spokeGeo = new THREE.BoxGeometry(width + 0.035, rimRadius * 1.65, 0.06);
      const spoke = new THREE.Mesh(spokeGeo, spokeMat);
      spoke.rotation.x = angle;
      wheelGroup.add(spoke);
    }

    // Caliper rojo
    const caliperGeo = new THREE.BoxGeometry(width * 0.6, radius * 0.42, radius * 0.36);
    const caliperMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.3 });
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(0, 0.06, -radius * 0.28);
    wheelGroup.add(caliper);

    return wheelGroup;
  }

  /**
   * Construye un modelo 3D completo de vehículo en Three.js compatible con Garaje y Carrera.
   * El frente del vehículo apunta hacia -Z (estándar Three.js forward).
   */
  Ruta28.buildCarMesh = function buildCarMesh(carConfig, options) {
    const opts = options || {};
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const bodyType = carConfig.bodyType || 'hatchback';
    const primaryColor = new THREE.Color(carConfig.color || '#e63946');
    const accentColor = new THREE.Color(carConfig.accentColor || '#111111');

    const paintMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      metalness: 0.62,
      roughness: 0.22
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      metalness: 0.45,
      roughness: 0.35
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      metalness: 0.3,
      roughness: 0.7
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0b1018,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: getTintOpacity(carConfig.windowTint)
    });

    const suspY = getSuspensionOffset(carConfig.suspensionStyle);

    // Dimensiones por carrocería
    let length = 4.2;
    let width = 1.92;
    let baseH = 0.62;
    let wheelR = 0.37;
    let wheelW = 0.26;
    let wheelBaseZ = 1.35;
    let trackX = 0.92;

    if (bodyType === 'hatchback') {
      length = 3.85;
      width = 1.88;
      baseH = 0.64;
      wheelBaseZ = 1.24;
    } else if (bodyType === 'coupe') {
      length = 4.45;
      width = 1.98;
      baseH = 0.56;
      wheelBaseZ = 1.44;
      trackX = 0.96;
    } else if (bodyType === 'offroad') {
      length = 4.7;
      width = 2.15;
      baseH = 0.78;
      wheelR = 0.48;
      wheelW = 0.34;
      wheelBaseZ = 1.52;
      trackX = 1.04;
    } else if (bodyType === 'formula') {
      length = 4.75;
      width = 2.08;
      baseH = 0.36;
      wheelR = 0.38;
      wheelW = 0.34;
      wheelBaseZ = 1.58;
      trackX = 1.0;
    }

    if (carConfig.wheelsStyle === 'offroad' && bodyType !== 'offroad') {
      wheelR += 0.06;
      wheelW += 0.04;
    }

    const chassisY = wheelR + 0.28 + suspY;
    bodyGroup.position.y = chassisY;

    if (bodyType === 'formula') {
      // Monoplaza F1
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, length * 0.92), paintMat);
      nose.castShadow = true;
      bodyGroup.add(nose);

      const sidepods = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.3, 1.95), paintMat);
      sidepods.position.set(0, 0.02, 0.35);
      sidepods.castShadow = true;
      bodyGroup.add(sidepods);

      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.95), darkTrimMat);
      cockpit.position.set(0, 0.2, 0.05);
      bodyGroup.add(cockpit);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 16, Math.PI), accentMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 0.34, -0.05);
      bodyGroup.add(halo);

      // Alerón delantero F1
      const fWing = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, 0.07, 0.42), accentMat);
      fWing.position.set(0, -0.06, -length * 0.47);
      bodyGroup.add(fWing);
    } else {
      // Carrocería principal (Hatchback, Coupe, Sedan, Offroad)
      const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(width, baseH, length), paintMat);
      lowerBody.castShadow = true;
      lowerBody.receiveShadow = true;
      bodyGroup.add(lowerBody);

      // Capó inclinado / defensa delantera
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.14, 0.28), darkTrimMat);
      splitter.position.set(0, -baseH * 0.42, -length * 0.49);
      bodyGroup.add(splitter);

      // Difusor trasero
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.16, 0.25), darkTrimMat);
      diffuser.position.set(0, -baseH * 0.4, length * 0.48);
      bodyGroup.add(diffuser);

      // Franja lateral / acento de carreras
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.12, length * 0.68), accentMat);
      stripe.position.set(0, -baseH * 0.15, 0.05);
      bodyGroup.add(stripe);

      // Cabina y vidrios
      const cabinLen = bodyType === 'hatchback' ? length * 0.56 : bodyType === 'offroad' ? length * 0.44 : length * 0.48;
      const cabinH = bodyType === 'coupe' ? 0.48 : bodyType === 'offroad' ? 0.62 : 0.54;
      const cabinZ = bodyType === 'hatchback' ? 0.38 : bodyType === 'offroad' ? -0.15 : 0.18;

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, cabinH, cabinLen), glassMat);
      cabin.position.set(0, baseH * 0.5 + cabinH * 0.44, cabinZ);
      cabin.castShadow = true;
      bodyGroup.add(cabin);

      // Techo pintado
      const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.07, cabinLen * 0.88), paintMat);
      roof.position.set(0, baseH * 0.5 + cabinH * 0.88, cabinZ);
      bodyGroup.add(roof);

      // Platón si es Offroad
      if (bodyType === 'offroad') {
        const bedCover = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.12, length * 0.34), darkTrimMat);
        bedCover.position.set(0, baseH * 0.46, length * 0.28);
        bodyGroup.add(bedCover);
      }
    }

    // Faros delanteros (emisivos)
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xdbeafe,
      emissiveIntensity: 1.6
    });
    [-1, 1].forEach((side) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), headMat);
      hl.position.set(side * (width * 0.33), 0.04, -length * 0.5);
      bodyGroup.add(hl);
    });

    // Luces traseras rojas
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xff1e42,
      emissiveIntensity: 1.4
    });
    [-1, 1].forEach((side) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), tailMat);
      tl.position.set(side * (width * 0.32), 0.08, length * 0.5);
      bodyGroup.add(tl);
    });

    // Alerón / Spoiler
    const spoilerStyle = carConfig.spoilerStyle || 'none';
    if (spoilerStyle !== 'none' || bodyType === 'formula') {
      const isGT = spoilerStyle === 'gt' || bodyType === 'formula';
      const wingW = isGT ? width * 1.02 : width * 0.86;
      const wingY = bodyType === 'formula' ? 0.55 : isGT ? baseH * 0.5 + 0.38 : baseH * 0.5 + 0.16;
      const wingZ = length * 0.46;

      const wingBlade = new THREE.Mesh(
        new THREE.BoxGeometry(wingW, 0.06, isGT ? 0.34 : 0.2),
        isGT ? darkTrimMat : paintMat
      );
      wingBlade.position.set(0, wingY, wingZ);
      wingBlade.castShadow = true;
      bodyGroup.add(wingBlade);

      if (isGT) {
        [-1, 1].forEach((side) => {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.16), darkTrimMat);
          strut.position.set(side * (wingW * 0.28), wingY - 0.18, wingZ);
          bodyGroup.add(strut);
        });
      }
    }

    // Escapes y llamas de Nitro
    const exhaustFlames = [];
    const exhStyle = carConfig.exhaustStyle || 'single';
    const exhPositions = exhStyle === 'single' ? [-width * 0.28] : [-width * 0.28, width * 0.28];
    const exhColor = exhStyle === 'titanium' ? 0x60a5fa : 0x94a3b8;
    const exhMat = new THREE.MeshStandardMaterial({ color: exhColor, metalness: 0.9, roughness: 0.2 });

    exhPositions.forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.28, 12), exhMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, -baseH * 0.38, length * 0.5 + 0.06);
      bodyGroup.add(pipe);

      const flameGeo = new THREE.ConeGeometry(0.11, 0.7, 10);
      flameGeo.rotateX(Math.PI / 2);
      const flameMat = new THREE.MeshBasicMaterial({
        color: 0x00d2ff,
        transparent: true,
        opacity: 0.88
      });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(ex, -baseH * 0.38, length * 0.5 + 0.46);
      flame.visible = false;
      bodyGroup.add(flame);
      exhaustFlames.push(flame);
    });

    // 4 Ruedas con pivote de dirección delantera
    const wheelPivots = [];
    const wheelSpinMeshes = [];
    const wheelSpecs = [
      { x: -trackX, z: -wheelBaseZ, front: true },
      { x: trackX, z: -wheelBaseZ, front: true },
      { x: -trackX, z: wheelBaseZ, front: false },
      { x: trackX, z: wheelBaseZ, front: false }
    ];

    wheelSpecs.forEach((ws) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(ws.x, wheelR, ws.z);
      const wMesh = buildWheel(wheelR, wheelW, carConfig.wheelColor, carConfig.wheelsStyle);
      steerPivot.add(wMesh);
      root.add(steerPivot);
      wheelPivots.push({ pivot: steerPivot, front: ws.front });
      wheelSpinMeshes.push(wMesh);
    });

    // Modo wireframe opcional para vista de escaneo IA
    if (opts.wireframe) {
      root.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          obj.material = new THREE.MeshBasicMaterial({
            color: 0x00d2ff,
            wireframe: true
          });
        }
      });
    }

    root.userData = {
      bodyGroup,
      wheelPivots,
      wheelSpinMeshes,
      exhaustFlames,
      wheelRadius: wheelR
    };

    return root;
  };
})(window);
