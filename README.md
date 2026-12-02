# Ruta28 Customs & Racing 3D (Mockup)

Mockup funcional e interactivo en **3D** desarrollado con **HTML5, CSS3, JavaScript y Three.js**. Simula una experiencia completa de escaneo de vehículos con IA, personalización y cotización en la red de talleres **Ruta28** (estilo *Los Santos Customs*), selección de modos/pistas y carreras jugables en 3D.

## Jugar en línea

Puedes probar el mockup directamente desde Vercel en el siguiente enlace:

👉 **https://mackup-ruta28.vercel.app/**

---

## Funcionalidades implementadas

1. **Inicio de sesión**
   - Pantalla de acceso con usuario y contraseña, más botón rápido de cuenta demo (`piloto28` / `ruta28`) y persistencia local (`localStorage`).

2. **Garaje 3D (Estilo Los Santos Customs + Ruta28)**
   - Escena 3D de taller con plataforma giratoria, iluminación y vista orbital **360°** (arrastrar para rotar, rueda del ratón para zoom).
   - Selector de vehículos cargados (`Kia Picanto GT #72`, `Nissan Silvia S15 Spec-R`, `Ford Raptor 4x4 Ruta28`, `Ruta28 F1 Prototype`) y vehículos creados con el escáner.
   - Menú personalizable con 12 categorías (Motor, Frenos, Transmisión, Suspensión, Escape, Polarizado, Rines, Color de Rines, Pintura, Alerón, Nitro y Servicios).
   - **Renderización 3D en tiempo real**: los cambios de pintura, rines, suspensión, polarizado, escape y alerón se ven directamente sobre el modelo 3D.
   - **Barras de estadísticas dinámicas** (Velocidad Máx., Aceleración, Manejo/Agarre, Frenado y Nitro).

3. **Mapa interactivo de Talleres Ruta28**
   - Mapa estilo Google Maps debajo del menú con 5 sedes autorizadas (*7 de Agosto*, *Autopista Norte*, *Autódromo Racing*, *Zona Industrial* y *Plaza Occidente*), zoom, desplazamiento y botón **Más cercano**.
   - Cambiar de sede modifica dinámicamente los **costos**, **partes exclusivas** y **servicios** disponibles, permitiendo armar y aplicar una **Cotización** completa.

4. **Escáner IA 3D de Vehículos**
   - Permite adjuntar o arrastrar imágenes del vehículo (o usar muestras rápidas), extraer automáticamente el color dominante desde la imagen y simular la reconstrucción de malla 3D (*wireframe* a sólido) para incorporar el nuevo auto al garaje.

5. **Menú de Modos de Juego y Pistas**
   - **4 Modos de juego**: *Carrera con NPCs*, *Carrera VS Reloj*, *Torneo con NPCs* (3 rondas con tabla de puntos) y *1 VS 1*.
   - **4 Pistas jugables en 3D**: *Fórmula 1*, *Nascar*, *Todo Terreno* y *Urbano 7 Agosto*.
   - Panel de configuración (audio Web Audio API, calidad gráfica, sensibilidad de dirección y número de vueltas).

6. **Jugabilidad 3D**
   - HUD con velocímetro/RPM, marchas, posición, vuelta, minimapa en tiempo real, puntuación, cronómetro, 3 vistas de cámara y menú de pausa.
   - **Controles en pantalla**: mini joystick de dirección, pedales de **Acelerar** y **Freno**, botón de **Drift** (derrape con humo y recarga rápida de nitro) y botón de **Nitro** recargable.
   - **Controles de teclado**: `W A S D` o Flechas direccionales, `Shift` para derrapar y `Espacio` / `N` para activar Nitro.

---

## Estructura del proyecto

```text
├── index.html          # Pantallas (Login, Garaje 3D, Modos/Pistas, Carrera 3D) y modales
├── styles.css          # Estilos responsive, menú LSC y HUD de carrera
└── js/
    ├── data.js         # Talleres Ruta28, vehículos iniciales, catálogo, modos y pistas
    ├── audio.js        # Sintetizador de audio procedural (Web Audio API)
    ├── car-builder.js  # Constructor 3D procedural de vehículos en Three.js
    ├── garage3d.js     # Escena 3D del taller y cámara orbital 360°
    ├── map-ui.js       # Mapa interactivo de sedes Ruta28 y cálculo de distancia
    ├── scanner.js      # Modal de escáner IA 3D y análisis de color de fotos
    ├── race3d.js       # Motor 3D de carreras, física arcade, pistas e IA de NPCs
    └── app.js          # Controlador principal, cotizador, torneo y estado
```

## Ejecución local

No requiere compilación ni dependencias locales: abre `index.html` directamente en tu navegador (con conexión a internet para cargar Three.js desde CDN) o sírvelo con cualquier servidor HTTP estático.
