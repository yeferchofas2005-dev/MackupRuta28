(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  class Ruta28MapUI {
    constructor(miniCanvas, expandedCanvas, onSelectWorkshop) {
      this.miniCanvas = miniCanvas;
      this.expandedCanvas = expandedCanvas;
      this.onSelectWorkshop = onSelectWorkshop;

      // Posición del usuario simulada en el mapa
      this.userPos = { x: 0, y: 0 };
      this.panX = 0;
      this.panY = 0;
      this.zoom = 1.25;
      this.activeWorkshopId = Ruta28.WORKSHOPS[0].id;
      this.dragging = false;
      this.dragMoved = false;
      this.lastX = 0;
      this.lastY = 0;

      this._bindCanvas(this.miniCanvas, false);
      this._bindCanvas(this.expandedCanvas, true);
    }

    getDistanceKm(ws) {
      const dx = ws.x - this.userPos.x;
      const dy = ws.y - this.userPos.y;
      return Math.max(0.4, Number((Math.hypot(dx, dy) * 0.085).toFixed(1)));
    }

    getNearestWorkshop() {
      let best = Ruta28.WORKSHOPS[0];
      let bestDist = Infinity;
      Ruta28.WORKSHOPS.forEach((ws) => {
        const d = this.getDistanceKm(ws);
        if (d < bestDist) {
          bestDist = d;
          best = ws;
        }
      });
      return best;
    }

    setActiveWorkshop(id) {
      this.activeWorkshopId = id;
      this.render();
    }

    zoomBy(delta) {
      this.zoom = Math.max(0.7, Math.min(2.6, this.zoom + delta));
      this.render();
    }

    centerOn(x, y) {
      this.panX = -x;
      this.panY = -y;
      this.render();
    }

    _worldToScreen(wx, wy, canvas, zoomOverride) {
      const z = zoomOverride || this.zoom;
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      return {
        x: cx + (wx + this.panX) * z,
        y: cy + (wy + this.panY) * z
      };
    }

    _bindCanvas(canvas, isExpanded) {
      if (!canvas) return;
      const zFactor = isExpanded ? 1.85 : 1.0;

      const selectAtPoint = (clientX, clientY) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const mx = (clientX - rect.left) * scaleX;
        const my = (clientY - rect.top) * scaleY;

        const z = isExpanded ? 2.1 : this.zoom * zFactor;
        const px = isExpanded ? 0 : this.panX;
        const py = isExpanded ? 0 : this.panY;

        let clicked = null;
        let minD = 24;
        Ruta28.WORKSHOPS.forEach((ws) => {
          const sx = canvas.width / 2 + (ws.x + px) * z;
          const sy = canvas.height / 2 + (ws.y + py) * z;
          const d = Math.hypot(mx - sx, my - sy);
          if (d < minD) {
            minD = d;
            clicked = ws;
          }
        });

        if (clicked) {
          this.activeWorkshopId = clicked.id;
          this.render();
          if (this.onSelectWorkshop) this.onSelectWorkshop(clicked);
        }
      };

      canvas.addEventListener('mousedown', (e) => {
        this.dragging = true;
        this.dragMoved = false;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (!isExpanded) {
          this.panX += dx / this.zoom;
          this.panY += dy / this.zoom;
          this.render();
        }
      });

      window.addEventListener('mouseup', () => {
        this.dragging = false;
      });

      canvas.addEventListener('touchstart', (e) => {
        if (!e.touches[0]) return;
        this.dragging = true;
        this.dragMoved = false;
        this.lastX = e.touches[0].clientX;
        this.lastY = e.touches[0].clientY;
      }, { passive: true });

      canvas.addEventListener('touchmove', (e) => {
        if (!this.dragging || !e.touches[0]) return;
        const dx = e.touches[0].clientX - this.lastX;
        const dy = e.touches[0].clientY - this.lastY;
        if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
        this.lastX = e.touches[0].clientX;
        this.lastY = e.touches[0].clientY;
        if (!isExpanded) {
          this.panX += dx / this.zoom;
          this.panY += dy / this.zoom;
          this.render();
        }
      }, { passive: true });

      canvas.addEventListener('touchend', (e) => {
        if (this.dragging && !this.dragMoved && e.changedTouches[0]) {
          selectAtPoint(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        }
        this.dragging = false;
      });

      canvas.addEventListener('click', (e) => {
        if (this.dragMoved) return;
        selectAtPoint(e.clientX, e.clientY);
      });

      canvas.addEventListener('mousemove', (e) => {
        if (isExpanded || this.dragging) return;
        const rect = canvas.getBoundingClientRect();
        const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
        const my = (e.clientY - rect.top) * (canvas.height / rect.height);
        const tooltip = document.getElementById('map-tooltip');
        if (!tooltip) return;

        let hovered = null;
        Ruta28.WORKSHOPS.forEach((ws) => {
          const p = this._worldToScreen(ws.x, ws.y, canvas);
          if (Math.hypot(mx - p.x, my - p.y) < 16) hovered = ws;
        });

        if (hovered) {
          tooltip.classList.remove('hidden');
          tooltip.innerHTML = `<strong>${hovered.name}</strong><br>${hovered.specialty} &bull; ${this.getDistanceKm(hovered)} km`;
        } else {
          tooltip.classList.add('hidden');
        }
      });
    }

    _drawMap(canvas, isExpanded) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const z = isExpanded ? 2.1 : this.zoom;
      const px = isExpanded ? 0 : this.panX;
      const py = isExpanded ? 0 : this.panY;

      const toScr = (wx, wy) => ({
        x: w / 2 + (wx + px) * z,
        y: h / 2 + (wy + py) * z
      });

      // Fondo estilo Google Maps Nocturno
      ctx.fillStyle = '#17202b';
      ctx.fillRect(0, 0, w, h);

      // Manzanas / Bloques urbanos
      ctx.fillStyle = '#1e2938';
      for (let gx = -180; gx <= 180; gx += 34) {
        for (let gy = -140; gy <= 140; gy += 34) {
          const p = toScr(gx, gy);
          ctx.fillRect(p.x, p.y, 26 * z, 26 * z);
        }
      }

      // Zonas verdes (Parques)
      ctx.fillStyle = '#1b382c';
      [[-28, -22, 24, 18], [32, 25, 28, 22], [-70, -68, 25, 25]].forEach(([x, y, rw, rh]) => {
        const p = toScr(x, y);
        ctx.fillRect(p.x, p.y, rw * z, rh * z);
      });

      // Avenidas principales (Autopista Norte, Calle 63, Av Boyacá, Av Américas)
      ctx.strokeStyle = '#33445c';
      ctx.lineWidth = Math.max(3, 5 * z);
      const avenues = [
        [[-160, -8], [160, -8]],
        [[12, -130], [12, 130]],
        [[-150, 42], [150, 22]],
        [[-45, -120], [-20, 120]],
        [[12, -8], [68, -25]]
      ];
      avenues.forEach(([a, b]) => {
        const p1 = toScr(a[0], a[1]);
        const p2 = toScr(b[0], b[1]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      });

      // Ruta sugerida del usuario hacia el taller activo
      const activeWs = Ruta28.WORKSHOPS.find((item) => item.id === this.activeWorkshopId);
      if (activeWs) {
        const u = toScr(this.userPos.x, this.userPos.y);
        const t = toScr(activeWs.x, activeWs.y);
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#00d2ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(t.x, u.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
        ctx.restore();
      }

      // Marcador de Ubicación del Piloto (GPS azul)
      const up = toScr(this.userPos.x, this.userPos.y);
      ctx.fillStyle = 'rgba(0, 210, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(up.x, up.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#00d2ff';
      ctx.beginPath();
      ctx.arc(up.x, up.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Pines de Talleres Ruta28
      Ruta28.WORKSHOPS.forEach((ws) => {
        const p = toScr(ws.x, ws.y);
        const isActive = ws.id === this.activeWorkshopId;
        const r = isActive ? 9 : 7;

        // Halo del taller activo
        if (isActive) {
          ctx.fillStyle = 'rgba(255, 159, 28, 0.28)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isActive ? '#ff9f1c' : '#e63946';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Etiqueta
        ctx.fillStyle = isActive ? '#ffbf69' : '#cbd5e1';
        ctx.font = isActive ? 'bold 11px Segoe UI, sans-serif' : '10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        const shortName = ws.name.replace('Ruta28 - ', '');
        ctx.fillText(shortName, p.x, p.y - r - 5);
      });

      // Marca de agua estilo Google Maps
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '10px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Ruta28 Maps API', 8, h - 8);
    }

    render() {
      this._drawMap(this.miniCanvas, false);
      this._drawMap(this.expandedCanvas, true);
    }
  }

  Ruta28.Ruta28MapUI = Ruta28MapUI;
})(window);
