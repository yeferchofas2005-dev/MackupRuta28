(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  // Cadena de talleres autorizados Ruta28 en mapa simulado (coordenadas normalizadas -100..100)
  Ruta28.WORKSHOPS = [
    {
      id: 'ws-7agosto',
      name: 'Ruta28 - 7 de Agosto',
      address: 'Calle 63 #24-18, Sector Automotriz',
      specialty: 'Urbano & Tuning General',
      x: 12,
      y: -8,
      priceMultiplier: 1.0,
      exclusiveCategories: [],
      discountCategories: ['exhaust', 'wheels'],
      services: [
        { id: 'srv-afinacion', name: 'Afinación Electrónica', basePrice: 1800, desc: '+2 Aceleración temporal y ajuste fino' },
        { id: 'srv-pintura-cer', name: 'Detailing Cerámico', basePrice: 2400, desc: 'Brillo espejo en carrocería 3D' },
        { id: 'srv-alineacion', name: 'Alineación & Balanceo 3D', basePrice: 1200, desc: 'Estabilidad óptima en curvas' }
      ],
      extraParts: {
        exhaust: [{ id: 'exh-urban', name: 'Escape Urbano Street', basePrice: 3200, stats: { speed: 3, accel: 2 } }]
      }
    },
    {
      id: 'ws-norte',
      name: 'Ruta28 - Autopista Norte',
      address: 'Autopista Norte #145-20',
      specialty: 'Económico & Mantenimiento',
      x: 42,
      y: -58,
      priceMultiplier: 0.85,
      exclusiveCategories: [],
      discountCategories: ['brakes', 'suspension'],
      services: [
        { id: 'srv-aceite', name: 'Cambio de Aceite Sintético', basePrice: 950, desc: 'Lubricación de alto rendimiento' },
        { id: 'srv-frenos', name: 'Purga de Frenos DOT-5', basePrice: 1100, desc: 'Respuesta inmediata de frenado' }
      ],
      extraParts: {}
    },
    {
      id: 'ws-autodromo',
      name: 'Ruta28 - Autódromo Racing',
      address: 'Km 12 Vía Tocancipá, Zona Pits',
      specialty: 'Alto Desempeño & Fórmula',
      x: 68,
      y: -25,
      priceMultiplier: 1.22,
      exclusiveCategories: ['nitro', 'spoiler'],
      discountCategories: ['engine', 'transmission'],
      services: [
        { id: 'srv-telemetria', name: 'Repro ECU + Telemetría IA', basePrice: 4500, desc: 'Mapa de inyección de competición' },
        { id: 'srv-slicks', name: 'Calentamiento Compuesto Pista', basePrice: 2200, desc: 'Máximo agarre en circuito F1 y Nascar' }
      ],
      extraParts: {
        engine: [{ id: 'eng-lvl5', name: 'Motor Ruta28 Twin-Turbo', basePrice: 24500, stats: { speed: 14, accel: 15 } }],
        spoiler: [{ id: 'spl-gt', name: 'Alerón Carbono GT Pro', basePrice: 6800, stats: { handling: 8 } }]
      }
    },
    {
      id: 'ws-industrial',
      name: 'Ruta28 - Zona Industrial',
      address: 'Av. Américas #50-12',
      specialty: 'Todo Terreno & Blindaje',
      x: -55,
      y: 34,
      priceMultiplier: 0.95,
      exclusiveCategories: ['suspension'],
      discountCategories: ['wheels', 'armor'],
      services: [
        { id: 'srv-chasis', name: 'Refuerzo de Chasis 4x4', basePrice: 2800, desc: 'Mayor resistencia en Todo Terreno' },
        { id: 'srv-diagnostico', name: 'Escáner Diagnóstico Completo', basePrice: 1000, desc: 'Revisión de 40 puntos mecánicos' }
      ],
      extraParts: {
        wheels: [{ id: 'whl-offroad', name: 'Llantas Todo Terreno Mud', basePrice: 3400, stats: { handling: 6, braking: 3 }, visual: 'offroad' }],
        suspension: [{ id: 'susp-rally', name: 'Suspensión Elevada Rally', basePrice: 5200, stats: { handling: 7 }, visual: 'lifted' }]
      }
    },
    {
      id: 'ws-occidente',
      name: 'Ruta28 - Plaza Occidente',
      address: 'Av. Boyacá #72-40',
      specialty: 'Estética, Polarizado & Audio',
      x: -36,
      y: -38,
      priceMultiplier: 1.08,
      exclusiveCategories: ['tint', 'paint'],
      discountCategories: ['tint', 'wheelColor'],
      services: [
        { id: 'srv-polarizado', name: 'Polarizado Nanocerámico UV', basePrice: 1900, desc: 'Protección solar y look sigiloso' },
        { id: 'srv-wrap', name: 'Vinilo Líquido Mate / Perlado', basePrice: 3600, desc: 'Acabado premium personalizado' }
      ],
      extraParts: {}
    }
  ];

  // Vehículos iniciales cargados en el Garaje 3D (inspirados en la imagen pág. 3 y variedad de pistas)
  Ruta28.DEFAULT_CARS = [
    {
      id: 'car-picanto',
      name: 'Kia Picanto GT #72',
      bodyType: 'hatchback',
      origin: 'Modelo: Ruta28 / Unity 3D',
      color: '#343a40',
      accentColor: '#e63946',
      wheelColor: '#d0d7de',
      wheelsStyle: 'sport',
      windowTint: 'light',
      suspensionStyle: 'street',
      exhaustStyle: 'dual',
      spoilerStyle: 'sport',
      baseStats: { speed: 68, accel: 74, handling: 78, braking: 75, nitro: 65 },
      installed: {
        engine: 'eng-lvl1',
        brakes: 'brk-street',
        transmission: 'trn-stock',
        suspension: 'susp-street',
        exhaust: 'exh-dual',
        tint: 'tint-light',
        wheels: 'whl-sport',
        spoiler: 'spl-sport',
        nitro: 'nit-base'
      }
    },
    {
      id: 'car-silvia',
      name: 'Nissan Silvia S15 Spec-R',
      bodyType: 'coupe',
      origin: 'Modelo: Los Santos / Unity 3D',
      color: '#0b2545',
      accentColor: '#00d2ff',
      wheelColor: '#c0c5ce',
      wheelsStyle: 'mercy',
      windowTint: 'limo',
      suspensionStyle: 'competition',
      exhaustStyle: 'titanium',
      spoilerStyle: 'gt',
      baseStats: { speed: 80, accel: 78, handling: 82, braking: 74, nitro: 72 },
      installed: {
        engine: 'eng-lvl2',
        brakes: 'brk-sport',
        transmission: 'trn-sport',
        suspension: 'susp-comp',
        exhaust: 'exh-titanium',
        tint: 'tint-limo',
        wheels: 'whl-mercy',
        spoiler: 'spl-gt',
        nitro: 'nit-base'
      }
    },
    {
      id: 'car-raptor',
      name: 'Ford Raptor 4x4 Ruta28',
      bodyType: 'offroad',
      origin: 'Modelo: Todo Terreno 3D',
      color: '#ff7b00',
      accentColor: '#111111',
      wheelColor: '#1f242d',
      wheelsStyle: 'offroad',
      windowTint: 'light',
      suspensionStyle: 'lifted',
      exhaustStyle: 'dual',
      spoilerStyle: 'none',
      baseStats: { speed: 70, accel: 72, handling: 76, braking: 72, nitro: 70 },
      installed: {
        engine: 'eng-lvl2',
        brakes: 'brk-street',
        transmission: 'trn-sport',
        suspension: 'susp-rally',
        exhaust: 'exh-dual',
        tint: 'tint-light',
        wheels: 'whl-offroad',
        spoiler: 'spl-none',
        nitro: 'nit-base'
      }
    },
    {
      id: 'car-formula',
      name: 'Ruta28 F1 Prototype',
      bodyType: 'formula',
      origin: 'Modelo: Circuito F1 3D',
      color: '#d90429',
      accentColor: '#ffffff',
      wheelColor: '#111111',
      wheelsStyle: 'sport',
      windowTint: 'clear',
      suspensionStyle: 'competition',
      exhaustStyle: 'titanium',
      spoilerStyle: 'gt',
      baseStats: { speed: 92, accel: 90, handling: 94, braking: 90, nitro: 80 },
      installed: {
        engine: 'eng-lvl4',
        brakes: 'brk-race',
        transmission: 'trn-race',
        suspension: 'susp-comp',
        exhaust: 'exh-titanium',
        tint: 'tint-clear',
        wheels: 'whl-sport',
        spoiler: 'spl-gt',
        nitro: 'nit-pro'
      }
    }
  ];

  // Catálogo estilo Los Santos Customs
  Ruta28.UPGRADE_CATEGORIES = [
    {
      id: 'engine',
      name: 'Motor (Engine)',
      desc: 'Aumenta potencia, aceleración y velocidad punta.',
      items: [
        { id: 'eng-lvl1', name: 'EMS Upgrade Level 1', basePrice: 4500, stats: { speed: 3, accel: 4 } },
        { id: 'eng-lvl2', name: 'EMS Upgrade Level 2', basePrice: 8200, stats: { speed: 6, accel: 7 } },
        { id: 'eng-lvl3', name: 'EMS Upgrade Level 3', basePrice: 12500, stats: { speed: 9, accel: 10 } },
        { id: 'eng-lvl4', name: 'EMS Upgrade Level 4', basePrice: 16700, stats: { speed: 12, accel: 13 } }
      ]
    },
    {
      id: 'brakes',
      name: 'Frenos (Brakes)',
      desc: 'Reduce distancia de frenado antes de curvas cerradas.',
      items: [
        { id: 'brk-street', name: 'Street Brakes', basePrice: 4900, stats: { braking: 5 } },
        { id: 'brk-sport', name: 'Sport Brakes', basePrice: 7500, stats: { braking: 9 } },
        { id: 'brk-race', name: 'Race Carbon Brakes', basePrice: 11200, stats: { braking: 14 } }
      ]
    },
    {
      id: 'transmission',
      name: 'Transmisión',
      desc: 'Cambios más rápidos y mejor respuesta de marcha.',
      items: [
        { id: 'trn-stock', name: 'Transmisión Estándar', basePrice: 0, stats: {} },
        { id: 'trn-sport', name: 'Sport Transmission', basePrice: 9800, stats: { accel: 6, speed: 3 } },
        { id: 'trn-race', name: 'Race Transmission', basePrice: 19400, stats: { accel: 11, speed: 6 } }
      ]
    },
    {
      id: 'suspension',
      name: 'Suspensión',
      desc: 'Modifica la altura del chasis y el agarre en curva.',
      items: [
        { id: 'susp-street', name: 'Street Suspension', basePrice: 1800, stats: { handling: 3 }, visual: 'street' },
        { id: 'susp-lowered', name: 'Lowered Suspension', basePrice: 2800, stats: { handling: 5 }, visual: 'lowered' },
        { id: 'susp-comp', name: 'Competition Suspension', basePrice: 4000, stats: { handling: 8 }, visual: 'competition' }
      ]
    },
    {
      id: 'exhaust',
      name: 'Escape (Exhaust)',
      desc: 'Mejora el flujo y cambia las salidas visibles en 3D.',
      items: [
        { id: 'exh-stock', name: 'Escape Original', basePrice: 800, stats: {}, visual: 'single' },
        { id: 'exh-dual', name: 'Dual Sport Exhaust', basePrice: 3600, stats: { accel: 2, nitro: 2 }, visual: 'dual' },
        { id: 'exh-titanium', name: 'Dual Burnt Titanium Exhaust', basePrice: 6170, stats: { speed: 3, accel: 4, nitro: 4 }, visual: 'titanium' }
      ]
    },
    {
      id: 'tint',
      name: 'Polarizado (Window Tint)',
      desc: 'Cambia el nivel de oscuridad de los vidrios en 3D.',
      items: [
        { id: 'tint-clear', name: 'Sin Polarizado (Clear)', basePrice: 500, stats: {}, visual: 'clear' },
        { id: 'tint-light', name: 'Light Smoke', basePrice: 2200, stats: {}, visual: 'light' },
        { id: 'tint-limo', name: 'Limo Black', basePrice: 5000, stats: {}, visual: 'limo' }
      ]
    },
    {
      id: 'wheels',
      name: 'Rines (Wheels)',
      desc: 'Rines High-End y deportivos renderizados en 3D.',
      items: [
        { id: 'whl-stock', name: 'Rines de Fábrica', basePrice: 800, stats: {}, visual: 'stock' },
        { id: 'whl-sport', name: 'Sport Alloy', basePrice: 1400, stats: { handling: 2 }, visual: 'sport' },
        { id: 'whl-mercy', name: 'High-End: Mercy', basePrice: 2000, stats: { handling: 4, accel: 2 }, visual: 'mercy' }
      ]
    },
    {
      id: 'wheelColor',
      name: 'Color de Rines',
      desc: 'Pinta tus rines en tiempo real.',
      items: [
        { id: 'wc-black', name: 'Negro Mate (Black)', basePrice: 2000, stats: {}, colorHex: '#1c1f26' },
        { id: 'wc-silver', name: 'Plata Cromado', basePrice: 1800, stats: {}, colorHex: '#d8dee9' },
        { id: 'wc-gold', name: 'Dorado Racing', basePrice: 2600, stats: {}, colorHex: '#ffb703' },
        { id: 'wc-cyan', name: 'Azul Neón Ruta28', basePrice: 2500, stats: {}, colorHex: '#00d2ff' }
      ]
    },
    {
      id: 'paint',
      name: 'Pintura Carrocería',
      desc: 'Cambia el color principal de tu vehículo en 3D.',
      items: [
        { id: 'pnt-red', name: 'Rojo Carmesí Racing', basePrice: 2500, stats: {}, colorHex: '#d90429' },
        { id: 'pnt-blue', name: 'Azul Midnight Metallic', basePrice: 2800, stats: {}, colorHex: '#0b2545' },
        { id: 'pnt-amber', name: 'Naranja Ruta28', basePrice: 3200, stats: {}, colorHex: '#ff7b00' },
        { id: 'pnt-carbon', name: 'Gris Grafito GT', basePrice: 3000, stats: {}, colorHex: '#2b2d42' },
        { id: 'pnt-emerald', name: 'Verde Esmeralda', basePrice: 2900, stats: {}, colorHex: '#0f766e' },
        { id: 'pnt-white', name: 'Blanco Perla', basePrice: 2400, stats: {}, colorHex: '#f1f5f9' }
      ]
    },
    {
      id: 'spoiler',
      name: 'Alerón / Aerodinámica',
      desc: 'Carga aerodinámica trasera visible en tu modelo 3D.',
      items: [
        { id: 'spl-none', name: 'Sin Alerón (Clean)', basePrice: 500, stats: {}, visual: 'none' },
        { id: 'spl-sport', name: 'Alerón Sport Lip', basePrice: 2900, stats: { handling: 3 }, visual: 'sport' },
        { id: 'spl-gt', name: 'Alerón GT Wing', basePrice: 5400, stats: { handling: 6, speed: 2 }, visual: 'gt' }
      ]
    },
    {
      id: 'nitro',
      name: 'Sistema de Nitro',
      desc: 'Aumenta la potencia y velocidad de recarga del Nitro.',
      items: [
        { id: 'nit-base', name: 'Kit Nitro Básico', basePrice: 3500, stats: { nitro: 6 } },
        { id: 'nit-pro', name: 'Nitro Doble Carga Pro', basePrice: 8400, stats: { nitro: 15, accel: 3 } }
      ]
    },
    {
      id: 'services',
      name: 'Servicios del Taller',
      desc: 'Servicios exclusivos según la sede Ruta28 seleccionada.',
      isServiceCategory: true,
      items: []
    }
  ];

  // 4 Modos de juego (PDF pág. 2)
  Ruta28.GAME_MODES = [
    {
      id: 'npcs',
      name: 'Carrera con NPCs',
      icon: '🏎',
      desc: 'Compite contra 5 pilotos IA en circuitos completos.',
      tag: '6 Autos en Pista',
      npcCount: 5
    },
    {
      id: 'timetrial',
      name: 'Carrera VS Reloj',
      icon: '⏱',
      desc: 'Pista libre para batir el récord de vuelta y ganar bonos.',
      tag: 'Contrarreloj',
      npcCount: 0
    },
    {
      id: 'tournament',
      name: 'Torneo con NPCs',
      icon: '🏆',
      desc: 'Campeonato de 3 rondas acumulando puntos por posición.',
      tag: 'Copa Ruta28',
      npcCount: 5
    },
    {
      id: '1v1',
      name: '1 VS 1',
      icon: '⚔',
      desc: 'Duelo mano a mano contra el campeón local de Ruta28.',
      tag: 'Duelo Directo',
      npcCount: 1
    }
  ];

  // 4 Pistas (PDF pág. 2)
  Ruta28.TRACKS = [
    {
      id: 'f1',
      name: 'Fórmula 1',
      icon: '🏁',
      desc: 'Circuito técnico con chicanas, rectas DRS y pianos rojos/blancos.',
      tag: 'Asfalto Pro',
      roadWidth: 16,
      surfaceGrip: 1.0,
      skyColor: 0x5ca4e6,
      fogColor: 0x7cb8ee,
      groundColor: 0x2d5a27,
      roadColor: 0x262930,
      theme: 'f1',
      parTime: 48,
      waypoints: [
        [0, 0], [110, 0], [160, 35], [140, 95], [75, 115],
        [45, 70], [-15, 75], [-45, 130], [-125, 120],
        [-155, 55], [-115, 5], [-55, -5]
      ]
    },
    {
      id: 'nascar',
      name: 'Nascar',
      icon: '⚡',
      desc: 'Óvalo de altísima velocidad con muros perimetrales y adelantamientos.',
      tag: 'Velocidad Pura',
      roadWidth: 20,
      surfaceGrip: 0.98,
      skyColor: 0x87ceeb,
      fogColor: 0xb0d9f0,
      groundColor: 0x3b6e35,
      roadColor: 0x2f333a,
      theme: 'nascar',
      parTime: 36,
      waypoints: [
        [0, -90], [95, -90], [150, -50], [150, 50],
        [95, 90], [0, 90], [-95, 90], [-150, 50],
        [-150, -50], [-95, -90]
      ]
    },
    {
      id: 'offroad',
      name: 'Todo Terreno',
      icon: '⛰',
      desc: 'Ruta de tierra y grava entre montañas con curvas deslizantes.',
      tag: 'Tierra / Rally',
      roadWidth: 17,
      surfaceGrip: 0.84,
      skyColor: 0xd99b66,
      fogColor: 0xc98b55,
      groundColor: 0x5c4732,
      roadColor: 0x7d5a3c,
      theme: 'offroad',
      parTime: 52,
      waypoints: [
        [0, -10], [85, -30], [135, 25], [110, 105],
        [35, 130], [-10, 80], [-75, 125], [-145, 85],
        [-130, 10], [-65, -35]
      ]
    },
    {
      id: 'urbano7',
      name: 'Urbano 7 Agosto',
      icon: '🌃',
      desc: 'Circuito callejero nocturno por el sector 7 de Agosto y talleres Ruta28.',
      tag: 'Nocturno Neón',
      roadWidth: 16,
      surfaceGrip: 0.94,
      skyColor: 0x0b1020,
      fogColor: 0x10182e,
      groundColor: 0x161b26,
      roadColor: 0x1e2430,
      theme: 'urban',
      parTime: 46,
      waypoints: [
        [0, 0], [105, 0], [125, 25], [125, 95],
        [90, 120], [15, 120], [-10, 70], [-85, 70],
        [-125, 35], [-125, -25], [-85, -45], [-35, -15]
      ]
    }
  ];
})(window);
