(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  const STORAGE_KEY = 'ruta28_mockup_v1';

  const state = {
    user: null,
    money: 120000,
    cars: JSON.parse(JSON.stringify(Ruta28.DEFAULT_CARS)),
    selectedCarIndex: 0,
    activeWorkshopId: Ruta28.WORKSHOPS[0].id,
    activeCategoryId: null,
    selectedItemIndex: 0,
    quoteCart: [], // { catId, item, workshopPrice }
    selectedModeIndex: 0,
    selectedTrackIndex: 0,
    tournament: { active: false, round: 1, points: 0 },
    settings: {
      audio: true,
      quality: 'medium',
      sensitivity: 1.0,
      laps: 3
    }
  };

  let garage3D = null;
  let mapUI = null;
  let scanner3D = null;
  let race3D = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        user: state.user,
        money: state.money,
        cars: state.cars,
        selectedCarIndex: state.selectedCarIndex,
        activeWorkshopId: state.activeWorkshopId,
        settings: state.settings
      }));
    } catch (_) {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.user) state.user = parsed.user;
      if (typeof parsed.money === 'number') state.money = parsed.money;
      if (Array.isArray(parsed.cars) && parsed.cars.length) state.cars = parsed.cars;
      if (typeof parsed.selectedCarIndex === 'number') {
        state.selectedCarIndex = Math.min(parsed.selectedCarIndex, state.cars.length - 1);
      }
      if (parsed.activeWorkshopId) state.activeWorkshopId = parsed.activeWorkshopId;
      if (parsed.settings) state.settings = Object.assign(state.settings, parsed.settings);
    } catch (_) {}
  }

  function getCurrentCar() {
    return state.cars[state.selectedCarIndex] || state.cars[0];
  }

  function getCurrentWorkshop() {
    return Ruta28.WORKSHOPS.find((w) => w.id === state.activeWorkshopId) || Ruta28.WORKSHOPS[0];
  }

  function getCategoryItemsForWorkshop(cat, ws) {
    if (cat.isServiceCategory) {
      return ws.services.map((srv) => ({
        id: srv.id,
        name: srv.name,
        basePrice: srv.basePrice,
        desc: srv.desc,
        isService: true,
        stats: { accel: 1, handling: 1 }
      }));
    }
    const base = cat.items ? [...cat.items] : [];
    const extras = (ws.extraParts && ws.extraParts[cat.id]) ? ws.extraParts[cat.id] : [];
    return base.concat(extras);
  }

  function computeWorkshopPrice(basePrice, catId, ws) {
    if (!basePrice) return 0;
    let mult = ws.priceMultiplier || 1.0;
    if (ws.discountCategories && ws.discountCategories.includes(catId)) {
      mult *= 0.85; // 15% de descuento por especialidad del taller
    }
    return Math.round((basePrice * mult) / 10) * 10;
  }

  function computeCarStats(car) {
    const totals = Object.assign({}, car.baseStats);
    const installed = car.installed || {};

    Ruta28.UPGRADE_CATEGORIES.forEach((cat) => {
      const instId = installed[cat.id];
      if (!instId) return;
      let found = (cat.items || []).find((i) => i.id === instId);
      if (!found) {
        Ruta28.WORKSHOPS.forEach((w) => {
          if (w.extraParts && w.extraParts[cat.id]) {
            const ex = w.extraParts[cat.id].find((i) => i.id === instId);
            if (ex) found = ex;
          }
        });
      }
      if (found && found.stats) {
        Object.keys(found.stats).forEach((k) => {
          totals[k] = Math.min(100, (totals[k] || 50) + found.stats[k]);
        });
      }
    });
    return totals;
  }

  function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');

    if (garage3D) {
      if (screenId === 'screen-garage') garage3D.start();
      else garage3D.stop();
    }
    if (race3D && screenId !== 'screen-race') {
      race3D.stop();
    }
  }

  /* =========================================================
     ACTUALIZACIÓN DE UI DEL GARAJE 3D + MENÚ LSC
     ========================================================= */
  function refreshMoneyHUD() {
    document.getElementById('player-money').textContent = '$' + state.money.toLocaleString();
    const quoteTotal = state.quoteCart.reduce((acc, q) => acc + q.price, 0);
    const deltaEl = document.getElementById('quote-delta');
    if (quoteTotal > 0) {
      deltaEl.textContent = '-$' + quoteTotal.toLocaleString();
      deltaEl.classList.remove('hidden');
    } else {
      deltaEl.classList.add('hidden');
    }
    document.getElementById('quote-count').textContent = state.quoteCart.length;
  }

  function refreshCarUI(previewOverride) {
    const car = previewOverride || getCurrentCar();
    const realCar = getCurrentCar();
    document.getElementById('garage-car-badge').textContent = `Vehículo ${state.selectedCarIndex + 1}/${state.cars.length}`;
    document.getElementById('garage-car-name').textContent = realCar.name;
    document.getElementById('car-origin-tag').textContent = realCar.origin || 'Modelo: Ruta28 3D';

    const stats = computeCarStats(car);
    ['speed', 'accel', 'handling', 'braking', 'nitro'].forEach((k) => {
      const val = Math.round(stats[k] || 60);
      document.getElementById('stat-' + k).style.width = val + '%';
      document.getElementById('val-' + k).textContent = val;
    });

    if (garage3D) {
      garage3D.setCar(car);
    }
  }

  function refreshWorkshopBanner() {
    const ws = getCurrentWorkshop();
    const dist = mapUI ? mapUI.getDistanceKm(ws) : 1.0;
    const pct = Math.round((ws.priceMultiplier - 1) * 100);
    const rateLabel = pct === 0 ? 'Precios Base' : pct > 0 ? `+${pct}% Zona Pro` : `${pct}% Económico`;

    document.getElementById('ws-name').textContent = ws.name;
    document.getElementById('ws-specialty').textContent = `${ws.specialty} • ${rateLabel}`;
    document.getElementById('ws-distance').textContent = `${dist} km`;
  }

  function renderLSCMenu() {
    const listEl = document.getElementById('lsc-menu-list');
    const backBtn = document.getElementById('lsc-back-btn');
    const crumb = document.getElementById('lsc-breadcrumb');
    const countEl = document.getElementById('lsc-item-count');
    const buyBtn = document.getElementById('btn-buy-selected');
    const previewInfo = document.getElementById('lsc-preview-info');

    const ws = getCurrentWorkshop();
    const car = getCurrentCar();
    listEl.innerHTML = '';

    if (!state.activeCategoryId) {
      // Nivel 1: Categorías principales
      backBtn.classList.add('hidden');
      buyBtn.classList.add('hidden');
      crumb.textContent = 'CATEGORÍAS DE TALLER';
      countEl.textContent = `${Ruta28.UPGRADE_CATEGORIES.length}`;

      Ruta28.UPGRADE_CATEGORIES.forEach((cat, idx) => {
        const li = document.createElement('li');
        li.className = 'lsc-item' + (idx === state.selectedItemIndex ? ' selected' : '');
        const isDisc = ws.discountCategories && ws.discountCategories.includes(cat.id);
        const hasExtra = ws.extraParts && ws.extraParts[cat.id];
        const tag = cat.isServiceCategory
          ? `${ws.services.length} servicios aquí`
          : isDisc
            ? '🏷 -15% en este taller'
            : hasExtra
              ? '⭐ Parte exclusiva aquí'
              : '';

        li.innerHTML = `
          <div class="lsc-item-left">
            <span>${cat.name}</span>
            ${tag ? `<small>${tag}</small>` : ''}
          </div>
          <div class="lsc-item-right">❯</div>
        `;
        li.addEventListener('click', () => {
          Ruta28.audio.playClick();
          state.activeCategoryId = cat.id;
          state.selectedItemIndex = 0;
          renderLSCMenu();
        });
        listEl.appendChild(li);
      });
      previewInfo.textContent = `Cotizando en ${ws.name}. Cambia de sede en el mapa inferior para comparar costos, partes y servicios.`;
      refreshCarUI();
    } else {
      // Nivel 2: Partes / Servicios dentro de la categoría
      const cat = Ruta28.UPGRADE_CATEGORIES.find((c) => c.id === state.activeCategoryId);
      const items = getCategoryItemsForWorkshop(cat, ws);

      backBtn.classList.remove('hidden');
      crumb.textContent = cat.name.toUpperCase();
      countEl.textContent = `${items.length} opc.`;

      items.forEach((item, idx) => {
        const price = computeWorkshopPrice(item.basePrice, cat.id, ws);
        const isInstalled = !item.isService && car.installed && car.installed[cat.id] === item.id;
        const inQuote = state.quoteCart.some((q) => q.catId === cat.id && q.item.id === item.id);
        const isSelected = idx === state.selectedItemIndex;

        const li = document.createElement('li');
        li.className = 'lsc-item' + (isSelected ? ' selected' : '');
        li.innerHTML = `
          <div class="lsc-item-left">
            <span>${item.name}</span>
            ${item.desc ? `<small>${item.desc}</small>` : ''}
          </div>
          <div class="lsc-item-right">
            ${isInstalled ? '<span class="lsc-installed-badge">✓ Instalado</span>' : ''}
            ${inQuote ? '<span class="lsc-installed-badge">📄 Cotizado</span>' : ''}
            <span class="lsc-price">${price === 0 ? 'GRATIS' : '$' + price.toLocaleString()}</span>
          </div>
        `;
        li.addEventListener('click', () => {
          Ruta28.audio.playClick();
          state.selectedItemIndex = idx;
          renderLSCMenu();
        });
        listEl.appendChild(li);
      });

      const activeItem = items[state.selectedItemIndex] || items[0];
      if (activeItem) {
        const price = computeWorkshopPrice(activeItem.basePrice, cat.id, ws);
        const isInstalled = !activeItem.isService && car.installed && car.installed[cat.id] === activeItem.id;
        buyBtn.classList.remove('hidden');
        buyBtn.textContent = isInstalled ? 'Ya Instalado' : `Instalar ($${price.toLocaleString()})`;
        buyBtn.disabled = isInstalled;

        // Previsualización 3D en vivo de la modificación seleccionada
        const previewCar = applyItemToCarClone(car, cat.id, activeItem);
        refreshCarUI(previewCar);

        previewInfo.innerHTML = `<strong>${activeItem.name}</strong> &bull; Cotización en <em>${ws.name}</em>: <strong>$${price.toLocaleString()}</strong>. <a href="#" id="link-add-quote" style="color:#00d2ff;font-weight:700;">+ Agregar a Cotización</a>`;
        const linkQuote = document.getElementById('link-add-quote');
        if (linkQuote) {
          linkQuote.addEventListener('click', (e) => {
            e.preventDefault();
            addToQuote(cat.id, activeItem, price);
          });
        }
      }
    }
  }

  function applyItemToCarClone(car, catId, item) {
    const clone = JSON.parse(JSON.stringify(car));
    applyItemMutation(clone, catId, item);
    return clone;
  }

  function applyItemMutation(car, catId, item) {
    car.installed = car.installed || {};
    if (!item.isService) {
      car.installed[catId] = item.id;
    }
    if (catId === 'paint' && item.colorHex) car.color = item.colorHex;
    if (catId === 'wheelColor' && item.colorHex) car.wheelColor = item.colorHex;
    if (catId === 'wheels' && item.visual) car.wheelsStyle = item.visual;
    if (catId === 'tint' && item.visual) car.windowTint = item.visual;
    if (catId === 'suspension' && item.visual) car.suspensionStyle = item.visual;
    if (catId === 'exhaust' && item.visual) car.exhaustStyle = item.visual;
    if (catId === 'spoiler' && item.visual) car.spoilerStyle = item.visual;
  }

  function addToQuote(catId, item, price) {
    state.quoteCart = state.quoteCart.filter((q) => q.catId !== catId);
    state.quoteCart.push({ catId, item, price });
    Ruta28.audio.playConfirm();
    refreshMoneyHUD();
    renderLSCMenu();
  }

  function installSelectedItem() {
    const ws = getCurrentWorkshop();
    const cat = Ruta28.UPGRADE_CATEGORIES.find((c) => c.id === state.activeCategoryId);
    if (!cat) return;
    const items = getCategoryItemsForWorkshop(cat, ws);
    const item = items[state.selectedItemIndex];
    if (!item) return;

    const price = computeWorkshopPrice(item.basePrice, cat.id, ws);
    if (state.money < price) {
      alert('Saldo insuficiente para esta modificación. ¡Gana más carreras en 3D!');
      return;
    }

    state.money -= price;
    const car = getCurrentCar();
    applyItemMutation(car, cat.id, item);
    state.quoteCart = state.quoteCart.filter((q) => q.catId !== cat.id);

    Ruta28.audio.playConfirm();
    saveState();
    refreshMoneyHUD();
    refreshCarUI();
    renderLSCMenu();
  }

  function openQuoteModal() {
    const ws = getCurrentWorkshop();
    document.getElementById('quote-ws-name').textContent = ws.name;
    document.getElementById('quote-ws-address').textContent = `${ws.address} • Multiplicador: ${ws.priceMultiplier}x`;

    const list = document.getElementById('quote-items-list');
    list.innerHTML = '';
    let total = 0;

    if (state.quoteCart.length === 0) {
      list.innerHTML = '<div style="color:#9aa5b8;font-size:13px;padding:10px 0;">Tu cotización está vacía. Entra a cualquier categoría del taller y pulsa "+ Agregar a Cotización".</div>';
    } else {
      state.quoteCart.forEach((q) => {
        // Recalcular precio dinámicamente según el taller activo actual
        const currentPrice = computeWorkshopPrice(q.item.basePrice, q.catId, ws);
        q.price = currentPrice;
        total += currentPrice;
        const row = document.createElement('div');
        row.className = 'quote-row';
        row.innerHTML = `<span>${q.item.name}</span><strong>$${currentPrice.toLocaleString()}</strong>`;
        list.appendChild(row);
      });
    }

    document.getElementById('quote-total-price').textContent = '$' + total.toLocaleString();
    document.getElementById('modal-quote').classList.remove('hidden');
  }

  function applyQuoteAll() {
    if (state.quoteCart.length === 0) return;
    const ws = getCurrentWorkshop();
    const total = state.quoteCart.reduce((acc, q) => acc + computeWorkshopPrice(q.item.basePrice, q.catId, ws), 0);
    if (state.money < total) {
      alert('No tienes saldo suficiente para confirmar toda la cotización.');
      return;
    }
    state.money -= total;
    const car = getCurrentCar();
    state.quoteCart.forEach((q) => applyItemMutation(car, q.catId, q.item));
    state.quoteCart = [];
    Ruta28.audio.playConfirm();
    saveState();
    refreshMoneyHUD();
    refreshCarUI();
    renderLSCMenu();
    document.getElementById('modal-quote').classList.add('hidden');
  }

  /* =========================================================
     MENÚ DE MODOS Y PISTAS (PÁG. 2)
     ========================================================= */
  function renderModesAndTracks() {
    const modesContainer = document.getElementById('modes-cards');
    const tracksContainer = document.getElementById('tracks-cards');
    modesContainer.innerHTML = '';
    tracksContainer.innerHTML = '';

    Ruta28.GAME_MODES.forEach((m, idx) => {
      const card = document.createElement('div');
      card.className = 'choice-card' + (idx === state.selectedModeIndex ? ' active' : '');
      card.innerHTML = `
        <div class="choice-icon">${m.icon}</div>
        <h3>${m.name}</h3>
        <p>${m.desc}</p>
        <span class="choice-tag">${m.tag}</span>
      `;
      card.addEventListener('click', () => {
        Ruta28.audio.playClick();
        state.selectedModeIndex = idx;
        renderModesAndTracks();
      });
      modesContainer.appendChild(card);
    });

    Ruta28.TRACKS.forEach((t, idx) => {
      const card = document.createElement('div');
      card.className = 'choice-card' + (idx === state.selectedTrackIndex ? ' active' : '');
      card.innerHTML = `
        <div class="choice-icon">${t.icon}</div>
        <h3>${t.name}</h3>
        <p>${t.desc}</p>
        <span class="choice-tag">${t.tag}</span>
      `;
      card.addEventListener('click', () => {
        Ruta28.audio.playClick();
        state.selectedTrackIndex = idx;
        renderModesAndTracks();
      });
      tracksContainer.appendChild(card);
    });

    const car = getCurrentCar();
    const mode = Ruta28.GAME_MODES[state.selectedModeIndex];
    const track = Ruta28.TRACKS[state.selectedTrackIndex];
    document.getElementById('modes-selected-car').textContent = car.name;
    document.getElementById('modes-summary-text').textContent = `${mode.name} • Pista: ${track.name}`;
  }

  /* =========================================================
     INICIO DE CARRERA Y RESULTADOS
     ========================================================= */
  function launchCurrentRace() {
    const mode = Ruta28.GAME_MODES[state.selectedModeIndex];
    if (mode.id === 'tournament' && !state.tournament.active) {
      state.tournament = { active: true, round: 1, points: 0 };
    } else if (mode.id !== 'tournament') {
      state.tournament = { active: false, round: 1, points: 0 };
    }

    const track = Ruta28.TRACKS[state.selectedTrackIndex];
    const car = getCurrentCar();
    const stats = computeCarStats(car);

    document.getElementById('hud-mode-badge').textContent = mode.name;
    const tBadge = document.getElementById('hud-tournament-info');
    if (state.tournament.active) {
      tBadge.textContent = `Torneo Ronda ${state.tournament.round}/3 (${state.tournament.points} pts)`;
      tBadge.classList.remove('hidden');
    } else {
      tBadge.classList.add('hidden');
    }

    document.getElementById('modal-results').classList.add('hidden');
    document.getElementById('modal-pause').classList.add('hidden');
    showScreen('screen-race');

    race3D.startRace({
      track,
      mode,
      carConfig: car,
      carStats: stats,
      laps: Number(state.settings.laps || 3),
      sensitivity: Number(state.settings.sensitivity || 1.0),
      onFinish: (result) => handleRaceFinish(result, mode, track)
    });
  }

  function handleRaceFinish(result, mode, track) {
    let reward = 4500;
    if (mode.id === 'timetrial') {
      const beatPar = result.time <= track.parTime * 2;
      reward = beatPar ? 12000 : 6500;
    } else {
      const posPrizes = [18000, 12000, 8000, 5000, 3500, 2500];
      reward = posPrizes[result.rank - 1] || 3000;
    }

    state.money += reward;
    saveState();

    document.getElementById('res-trophy').textContent = result.rank === 1 ? '🏆' : result.rank <= 3 ? '🥈' : '🏁';
    document.getElementById('res-title').textContent =
      mode.id === 'timetrial'
        ? '¡CONTRARRELOJ COMPLETADO!'
        : result.rank === 1
          ? '¡VICTORIA EN RUTA28!'
          : `FINALIZASTE ${result.rank}°`;
    document.getElementById('res-subtitle').textContent = `${track.name} • ${mode.name}`;
    document.getElementById('res-pos').textContent = mode.id === 'timetrial' ? 'VS Reloj' : `${result.rank}° / ${result.totalRacers}`;
    document.getElementById('res-time').textContent = Ruta28.formatTime(result.time);
    document.getElementById('res-score').textContent = result.score.toLocaleString();
    document.getElementById('res-reward').textContent = '+$' + reward.toLocaleString();

    const tourneyBox = document.getElementById('res-tourney-box');
    const nextBtn = document.getElementById('btn-res-next');

    if (state.tournament.active) {
      const ptsTable = [15, 10, 7, 5, 3, 1];
      const earnedPts = ptsTable[result.rank - 1] || 1;
      state.tournament.points += earnedPts;
      tourneyBox.classList.remove('hidden');

      if (state.tournament.round < 3) {
        tourneyBox.innerHTML = `<strong>Torneo Ruta28 — Ronda ${state.tournament.round}/3</strong><br>+${earnedPts} puntos esta ronda &bull; Total acumulado: <strong>${state.tournament.points} pts</strong>`;
        nextBtn.textContent = `Siguiente Ronda (${state.tournament.round + 1}/3) ▶`;
      } else {
        const bonus = state.tournament.points >= 30 ? 25000 : 10000;
        state.money += bonus;
        saveState();
        tourneyBox.innerHTML = `<strong>🏆 ¡TORNEO FINALIZADO!</strong><br>Puntaje Final: <strong>${state.tournament.points} pts</strong> &bull; Bono Copa Ruta28: <strong class="text-green">+$${bonus.toLocaleString()}</strong>`;
        state.tournament.active = false;
        nextBtn.textContent = 'Nuevo Torneo';
      }
    } else {
      tourneyBox.classList.add('hidden');
      nextBtn.textContent = 'Volver a Correr';
    }

    document.getElementById('modal-results').classList.remove('hidden');
  }

  /* =========================================================
     INICIALIZACIÓN GLOBAL
     ========================================================= */
  function initApp() {
    if (typeof THREE === 'undefined') {
      document.getElementById('three-fallback').classList.remove('hidden');
      return;
    }

    loadState();
    Ruta28.audio.setEnabled(state.settings.audio);

    garage3D = new Ruta28.Garage3D(document.getElementById('garage-canvas'));
    race3D = new Ruta28.Race3D(
      document.getElementById('race-canvas'),
      document.getElementById('race-minimap')
    );

    mapUI = new Ruta28.Ruta28MapUI(
      document.getElementById('ruta28-map-canvas'),
      document.getElementById('ruta28-map-expanded'),
      (ws) => {
        state.activeWorkshopId = ws.id;
        Ruta28.audio.playClick();
        saveState();
        refreshWorkshopBanner();
        renderLSCMenu();
        refreshMoneyHUD();
        renderWorkshopsDirectory();
      }
    );
    mapUI.setActiveWorkshop(state.activeWorkshopId);

    scanner3D = new Ruta28.AIScanner3D((newCar) => {
      state.cars.push(newCar);
      state.selectedCarIndex = state.cars.length - 1;
      saveState();
      refreshCarUI();
      renderLSCMenu();
    });

    // Login
    document.getElementById('btn-demo-login').addEventListener('click', () => {
      document.getElementById('login-user').value = 'piloto28';
      document.getElementById('login-pass').value = 'ruta28';
      Ruta28.audio.playClick();
    });

    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const user = document.getElementById('login-user').value.trim();
      const pass = document.getElementById('login-pass').value.trim();
      const err = document.getElementById('login-error');

      if (user.length < 3 || pass.length < 3) {
        err.textContent = 'Ingresa un usuario y contraseña válidos (mínimo 3 caracteres).';
        err.classList.remove('hidden');
        return;
      }
      err.classList.add('hidden');
      state.user = user;
      saveState();
      enterGarage();
    });

    document.getElementById('btn-logout').addEventListener('click', () => {
      state.user = null;
      saveState();
      showScreen('screen-login');
    });

    // Selector de Vehículos en Garaje
    document.getElementById('btn-prev-car').addEventListener('click', () => {
      state.selectedCarIndex = (state.selectedCarIndex - 1 + state.cars.length) % state.cars.length;
      Ruta28.audio.playClick();
      saveState();
      refreshCarUI();
      renderLSCMenu();
    });
    document.getElementById('btn-next-car').addEventListener('click', () => {
      state.selectedCarIndex = (state.selectedCarIndex + 1) % state.cars.length;
      Ruta28.audio.playClick();
      saveState();
      refreshCarUI();
      renderLSCMenu();
    });

    // Menú LSC botones
    document.getElementById('lsc-back-btn').addEventListener('click', () => {
      Ruta28.audio.playClick();
      state.activeCategoryId = null;
      state.selectedItemIndex = 0;
      renderLSCMenu();
    });
    document.getElementById('btn-buy-selected').addEventListener('click', installSelectedItem);
    document.getElementById('btn-open-quote').addEventListener('click', openQuoteModal);
    document.getElementById('btn-clear-quote').addEventListener('click', () => {
      state.quoteCart = [];
      refreshMoneyHUD();
      renderLSCMenu();
      document.getElementById('modal-quote').classList.add('hidden');
    });
    document.getElementById('btn-apply-quote').addEventListener('click', applyQuoteAll);

    // Controles del Mapa Ruta28
    document.getElementById('map-zoom-in').addEventListener('click', () => mapUI.zoomBy(0.25));
    document.getElementById('map-zoom-out').addEventListener('click', () => mapUI.zoomBy(-0.25));
    document.getElementById('btn-nearest-ws').addEventListener('click', () => {
      const nearest = mapUI.getNearestWorkshop();
      state.activeWorkshopId = nearest.id;
      mapUI.setActiveWorkshop(nearest.id);
      mapUI.centerOn(nearest.x, nearest.y);
      Ruta28.audio.playConfirm();
      refreshWorkshopBanner();
      renderLSCMenu();
      refreshMoneyHUD();
    });
    document.getElementById('btn-expand-map').addEventListener('click', () => {
      renderWorkshopsDirectory();
      document.getElementById('modal-map').classList.remove('hidden');
      mapUI.render();
    });

    // Controles 360° y Escáner IA
    const rotBtn = document.getElementById('btn-toggle-rotate');
    rotBtn.addEventListener('click', () => {
      const next = !garage3D.autoRotate;
      garage3D.setAutoRotate(next);
      rotBtn.classList.toggle('active', next);
    });
    document.getElementById('btn-reset-cam').addEventListener('click', () => garage3D.resetCamera());
    document.getElementById('btn-open-scanner').addEventListener('click', () => scanner3D.open());

    // Navegación Garaje <-> Modos
    document.getElementById('btn-go-modes').addEventListener('click', () => {
      Ruta28.audio.playConfirm();
      renderModesAndTracks();
      showScreen('screen-modes');
    });
    document.getElementById('btn-back-garage').addEventListener('click', () => {
      Ruta28.audio.playClick();
      enterGarage();
    });

    // Carrusel flechas Modos y Pistas
    document.getElementById('btn-mode-prev').addEventListener('click', () => {
      state.selectedModeIndex = (state.selectedModeIndex - 1 + Ruta28.GAME_MODES.length) % Ruta28.GAME_MODES.length;
      Ruta28.audio.playClick();
      renderModesAndTracks();
    });
    document.getElementById('btn-mode-next').addEventListener('click', () => {
      state.selectedModeIndex = (state.selectedModeIndex + 1) % Ruta28.GAME_MODES.length;
      Ruta28.audio.playClick();
      renderModesAndTracks();
    });
    document.getElementById('btn-track-prev').addEventListener('click', () => {
      state.selectedTrackIndex = (state.selectedTrackIndex - 1 + Ruta28.TRACKS.length) % Ruta28.TRACKS.length;
      Ruta28.audio.playClick();
      renderModesAndTracks();
    });
    document.getElementById('btn-track-next').addEventListener('click', () => {
      state.selectedTrackIndex = (state.selectedTrackIndex + 1) % Ruta28.TRACKS.length;
      Ruta28.audio.playClick();
      renderModesAndTracks();
    });

    // Botón PLAY carrera
    document.getElementById('btn-start-race').addEventListener('click', () => {
      Ruta28.audio.playConfirm();
      launchCurrentRace();
    });

    // Configuración
    document.getElementById('btn-open-settings').addEventListener('click', () => {
      document.getElementById('set-audio').checked = state.settings.audio;
      document.getElementById('set-quality').value = state.settings.quality;
      document.getElementById('set-sensitivity').value = state.settings.sensitivity;
      document.getElementById('set-laps').value = String(state.settings.laps);
      document.getElementById('modal-settings').classList.remove('hidden');
    });
    document.getElementById('set-audio').addEventListener('change', (e) => {
      state.settings.audio = e.target.checked;
      Ruta28.audio.setEnabled(state.settings.audio);
      saveState();
    });
    document.getElementById('set-quality').addEventListener('change', (e) => {
      state.settings.quality = e.target.value;
      saveState();
    });
    document.getElementById('set-sensitivity').addEventListener('input', (e) => {
      state.settings.sensitivity = Number(e.target.value);
      saveState();
    });
    document.getElementById('set-laps').addEventListener('change', (e) => {
      state.settings.laps = Number(e.target.value);
      saveState();
    });

    // Carrera: Cámara, Pausa, Resultados
    document.getElementById('btn-camera-view').addEventListener('click', () => race3D.cycleCamera());
    document.getElementById('btn-pause-race').addEventListener('click', () => {
      race3D.setPaused(true);
      document.getElementById('modal-pause').classList.remove('hidden');
    });
    document.getElementById('btn-resume-race').addEventListener('click', () => {
      document.getElementById('modal-pause').classList.add('hidden');
      race3D.setPaused(false);
    });
    document.getElementById('btn-restart-race').addEventListener('click', () => {
      race3D.stop();
      launchCurrentRace();
    });
    document.getElementById('btn-quit-to-modes').addEventListener('click', () => {
      race3D.stop();
      document.getElementById('modal-pause').classList.add('hidden');
      renderModesAndTracks();
      showScreen('screen-modes');
    });
    document.getElementById('btn-quit-to-garage').addEventListener('click', () => {
      race3D.stop();
      document.getElementById('modal-pause').classList.add('hidden');
      enterGarage();
    });

    document.getElementById('btn-res-garage').addEventListener('click', () => {
      race3D.stop();
      document.getElementById('modal-results').classList.add('hidden');
      enterGarage();
    });
    document.getElementById('btn-res-next').addEventListener('click', () => {
      race3D.stop();
      if (state.tournament.active && state.tournament.round < 3) {
        state.tournament.round++;
        state.selectedTrackIndex = (state.selectedTrackIndex + 1) % Ruta28.TRACKS.length;
      }
      launchCurrentRace();
    });

    // Pestañas móviles del Garaje (Taller / Mapa / Stats)
    const garageScreenEl = document.getElementById('screen-garage');
    const setMobileGarageTab = (tab) => {
      document.querySelectorAll('.mob-tab-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.mobTab === tab);
      });
      garageScreenEl.classList.remove('mobile-tab-lsc', 'mobile-tab-map', 'mobile-tab-stats');
      garageScreenEl.classList.add('mobile-tab-' + tab);
      if (tab === 'map' && mapUI) mapUI.render();
    };
    document.querySelectorAll('.mob-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        Ruta28.audio.playClick();
        setMobileGarageTab(btn.dataset.mobTab);
      });
    });
    window.addEventListener('resize', () => {
      if (window.innerHeight <= 560 && garageScreenEl.classList.contains('mobile-tab-stats')) {
        setMobileGarageTab('lsc');
      }
    });

    // Cerrar modales con botón [data-close]
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-close');
        if (id === 'modal-scanner') scanner3D.close();
        else document.getElementById(id).classList.add('hidden');
      });
    });

    // Auto-entrar si ya hay sesión iniciada
    if (state.user) {
      enterGarage();
    }
  }

  function renderWorkshopsDirectory() {
    const dir = document.getElementById('workshops-directory');
    if (!dir) return;
    dir.innerHTML = '';
    Ruta28.WORKSHOPS.forEach((ws) => {
      const card = document.createElement('div');
      card.className = 'ws-dir-card' + (ws.id === state.activeWorkshopId ? ' active' : '');
      const dist = mapUI ? mapUI.getDistanceKm(ws) : 1.0;
      const pct = Math.round((ws.priceMultiplier - 1) * 100);
      const rate = pct === 0 ? 'Tarifa Base' : pct > 0 ? `+${pct}%` : `${pct}%`;
      card.innerHTML = `
        <strong>${ws.name} (${dist} km)</strong>
        <small>${ws.address}</small><br>
        <small style="color:#ffbf69;">${ws.specialty} &bull; ${rate} &bull; ${ws.services.length} servicios</small>
      `;
      card.addEventListener('click', () => {
        state.activeWorkshopId = ws.id;
        mapUI.setActiveWorkshop(ws.id);
        refreshWorkshopBanner();
        renderLSCMenu();
        refreshMoneyHUD();
        renderWorkshopsDirectory();
      });
      dir.appendChild(card);
    });
  }

  function enterGarage() {
    document.getElementById('hud-username').textContent = state.user || 'Piloto';
    showScreen('screen-garage');
    refreshMoneyHUD();
    refreshWorkshopBanner();
    refreshCarUI();
    renderLSCMenu();
    mapUI.render();
  }

  window.addEventListener('DOMContentLoaded', initApp);
})(window);
