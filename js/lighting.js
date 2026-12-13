// ── NEBBIA DI GUERRA SFUMATA E NOTTE CON LE LUCI ───────────────────────
// Solo grafica: nessuna regola cambia (visibilità, LOS e penalità notturne
// restano in fowLos.js/mechanics.js).
//
// Nebbia: ogni tile ha un livello (0 = visto dal selezionato, veil = visto
// solo dai compagni, fog = non visto). La maschera è un canvas piccolo
// (FOW_SOFT.sub pixel per tile, ricostruito solo quando cambiano i livelli)
// in cui ogni tile più scuro di un vicino sfuma verso di lui entro
// FOW_SOFT.fade tile; i tile visti non vengono mai scuriti. Ingrandita con
// lo smoothing, i bordi a gradini dei tile spariscono.
//
// Notte: il buio è un canvas a bassa risoluzione (NIGHT_LIGHT.sub pixel per
// tile) ridisegnato a ogni fotogramma, bucato (destination-out) dalle luci
// fisse di nightLights(): incendi, fuochi della mappa, un alone debole
// attorno ai soldati. Dopo la nebbia, renderNightGlow aggiunge il bagliore
// caldo dei fuochi, visibile anche da lontano. Gli effetti di breve durata
// (vampate degli spari, esplosioni, napalm, mortaio) illuminano dal canvas
// overlay con renderFxLights, prima degli effetti stessi.

const FOW_SOFT = {
  sub: 8, // pixel della maschera per tile
  fog: 0.72, // opacità dei tile non visti
  edge: 0.25, // frazione di scuro già presente sul bordo del tile
  fade: 0.75, // tile: distanza dal bordo a cui lo scuro è pieno
};

const NIGHT_LIGHT = {
  sub: 8, // pixel del buio per tile
  dark: "rgba(6,10,36,0.5)",
  fire: { radius: 2.6, strength: 0.9, glow: 0.24, rgb: "255,140,50", glowRadius: 2.3 },
  unit: { radius: 1.5, strength: 0.3 }, // alone attorno ai soldati
};

// ── Nebbia di guerra ──
let _fowMask = null; // { cv, cols, rows, levels }
let _fowDist = null; // distanza di ogni sotto-pixel dagli 8 vicini

// Vicini nell'ordine di _fowDist: N, S, O, E, NO, NE, SO, SE
const _FOW_DIRS = [
  [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1],
];

function _fowDistTable(S) {
  const tab = _FOW_DIRS.map(() => new Float32Array(S * S));
  for (let sy = 0; sy < S; sy++) {
    for (let sx = 0; sx < S; sx++) {
      const fx = (sx + 0.5) / S,
        fy = (sy + 0.5) / S,
        i = sy * S + sx;
      tab[0][i] = fy;
      tab[1][i] = 1 - fy;
      tab[2][i] = fx;
      tab[3][i] = 1 - fx;
      tab[4][i] = Math.hypot(fx, fy);
      tab[5][i] = Math.hypot(1 - fx, fy);
      tab[6][i] = Math.hypot(fx, 1 - fy);
      tab[7][i] = Math.hypot(1 - fx, 1 - fy);
    }
  }
  return tab;
}

// 0 = visto dal selezionato (o da tutti, senza selezione), 1 = solo dai
// compagni, 2 = non visto
function _fowLevels(md) {
  const lv = new Uint8Array(md.cols * md.rows);
  const sel = G.selectedUnit;
  const own = sel?.alive && G.phase === "player" ? unitVisibleTiles(sel) : null;
  for (let r = 0; r < md.rows; r++) {
    for (let c = 0; c < md.cols; c++) {
      const k = `${c},${r}`;
      if (!G.visibleTiles.has(k)) lv[r * md.cols + c] = 2;
      else if (own && !own.has(k)) lv[r * md.cols + c] = 1;
    }
  }
  return lv;
}

function _sameLevels(a, b) {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function _buildFowMask(md, levels) {
  const S = FOW_SOFT.sub;
  if (!_fowDist) _fowDist = _fowDistTable(S);
  const w = md.cols * S,
    h = md.rows * S;
  let cv = _fowMask?.cv;
  if (!cv || cv.width !== w || cv.height !== h) {
    cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
  }
  const g = cv.getContext("2d");
  const img = g.createImageData(w, h);
  const px = img.data;
  const A = [0, SQUAD_ONLY_VEIL, FOW_SOFT.fog];
  const { edge, fade } = FOW_SOFT;
  const lower = [];
  for (let r = 0; r < md.rows; r++) {
    for (let c = 0; c < md.cols; c++) {
      const lt = levels[r * md.cols + c];
      if (!lt) continue;
      const at = A[lt];
      // Vicini più chiari verso cui sfumare (fuori mappa: nessuna sfumatura)
      lower.length = 0;
      for (let d = 0; d < 8; d++) {
        const nc = c + _FOW_DIRS[d][0],
          nr = r + _FOW_DIRS[d][1];
        if (nc < 0 || nr < 0 || nc >= md.cols || nr >= md.rows) continue;
        const ln = levels[nr * md.cols + nc];
        if (ln < lt) lower.push(d, A[ln]);
      }
      for (let sy = 0; sy < S; sy++) {
        let o = ((r * S + sy) * w + c * S) * 4;
        for (let sx = 0; sx < S; sx++, o += 4) {
          let a = at;
          for (let j = 0; j < lower.length; j += 2) {
            const dist = _fowDist[lower[j]][sy * S + sx];
            if (dist >= fade) continue;
            const t = dist / fade;
            const k = edge + (1 - edge) * t * t * (3 - 2 * t);
            const v = lower[j + 1] + (at - lower[j + 1]) * k;
            if (v < a) a = v;
          }
          px[o + 3] = Math.round(a * 255);
        }
      }
    }
  }
  g.putImageData(img, 0, 0);
  _fowMask = { cv, cols: md.cols, rows: md.rows, levels };
}

// Velo della nebbia sulla mappa (render.js:renderMap), al posto dei quadrati
function renderFogOfWar(ctx, md, ts) {
  const levels = _fowLevels(md);
  if (!_fowMask || _fowMask.cols !== md.cols || _fowMask.rows !== md.rows || !_sameLevels(_fowMask.levels, levels))
    _buildFowMask(md, levels);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(_fowMask.cv, G.camX, G.camY, md.cols * ts, md.rows * ts);
  ctx.restore();
}

// ── Notte ──
let _nightCv = null;

// Tremolio dei fuochi, diverso per ogni tile
function _flicker(now, col, row) {
  const s = col * 7.13 + row * 3.71;
  return 0.82 + 0.1 * Math.sin(now * 0.011 + s) + 0.08 * Math.sin(now * 0.0047 + s * 1.7);
}

// Luci fisse della notte, in coordinate di tile (centro del tile):
// { col, row, radius, strength, glow?, rgb?, glowRadius? }
function nightLights(now) {
  const lights = [];
  const F = NIGHT_LIGHT.fire;
  for (const a of _getTileAnims()) {
    if (a.type !== "fire" || a.col == null || a.row == null) continue;
    const f = _flicker(now, a.col, a.row);
    lights.push({
      col: a.col,
      row: a.row,
      radius: F.radius * (0.95 + 0.05 * f),
      strength: F.strength * f,
      glow: F.glow * f,
      rgb: F.rgb,
      glowRadius: F.glowRadius,
    });
  }
  const U = NIGHT_LIGHT.unit;
  for (const u of G.units) {
    if (!u.alive || u.extracted) continue;
    lights.push({ col: u.col, row: u.row, radius: U.radius, strength: U.strength });
  }
  return lights;
}

// Buio della notte con le luci (render.js:renderMap, prima della nebbia)
function renderNight(ctx, md, ts) {
  const S = NIGHT_LIGHT.sub;
  const w = md.cols * S,
    h = md.rows * S;
  if (!_nightCv || _nightCv.width !== w || _nightCv.height !== h) {
    _nightCv = document.createElement("canvas");
    _nightCv.width = w;
    _nightCv.height = h;
  }
  const g = _nightCv.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, w, h);
  g.fillStyle = NIGHT_LIGHT.dark;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  for (const L of nightLights(performance.now())) {
    const x = (L.col + 0.5) * S,
      y = (L.row + 0.5) * S,
      R = L.radius * S;
    const gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(0,0,0,${Math.min(1, L.strength)})`);
    gr.addColorStop(0.45, `rgba(0,0,0,${Math.min(1, L.strength) * 0.6})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  g.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(_nightCv, G.camX, G.camY, md.cols * ts, md.rows * ts);
  ctx.restore();
}

function _glow(ctx, x, y, R, rgb, a) {
  if (a <= 0.005 || R <= 0) return;
  const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.35, `rgba(${rgb},${a * 0.45})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
}

// Bagliore caldo dei fuochi, dopo la nebbia: si vede anche da lontano
function renderNightGlow(ctx, ts) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const L of nightLights(performance.now())) {
    if (!L.glow) continue;
    const { x, y } = tileToScreen(L.col, L.row);
    _glow(ctx, x + ts * 0.5, y + ts * 0.5, L.glowRadius * ts, L.rgb, L.glow);
  }
  ctx.restore();
}

// ── Luci degli effetti (canvas overlay) ──
// Raggio in tile, intensità del bagliore additivo, colore
const FX_LIGHT = {
  muzzle: { radius: 1.7, a: 0.42, rgb: "255,190,110" },
  explosion: { radius: 2.2, perAoe: 1.1, a: 0.75, rgb: "255,165,80" },
  napalm: { radius: 2.6, a: 0.6, rgb: "255,130,40" },
  demolition: { radius: 2, a: 0.55, rgb: "255,170,90" },
  mortar: { radius: 1.6, a: 0.5, rgb: "255,190,110" },
};

// Vampata della bocca dell'arma: tremola finché spara, poi si spegne
function _muzzleLight(col, row, p, until) {
  if (p >= until) return null;
  const M = FX_LIGHT.muzzle;
  const k = 1 - p / until;
  return { col, row, radius: M.radius, a: M.a * k * (0.5 + 0.5 * Math.abs(Math.sin(p * 45))), rgb: M.rgb };
}

function fxLight(fx, p) {
  const d = fx.data || {};
  switch (fx.type) {
    case "shot":
      // Tiratore VC nascosto: niente luce, rivelerebbe la sua posizione
      if (d.enemy && !isTileVisible(d.fromCol, d.fromRow)) return null;
      return _muzzleLight(d.fromCol, d.fromRow, p, d.sniper ? 0.2 : 0.45);
    case "overwatch":
      return _muzzleLight(d.owCol, d.owRow, p, d.sniper ? 0.25 : 0.5);
    case "suppression":
      return _muzzleLight(d.supCol, d.supRow, p, 0.75);
    case "explosion": {
      const E = FX_LIGHT.explosion;
      return { col: d.col, row: d.row, radius: E.radius + E.perAoe * (d.aoe ?? 1), a: E.a * (1 - p) ** 2, rgb: E.rgb };
    }
    case "napalm": {
      const N = FX_LIGHT.napalm;
      const k = p < 0.1 ? p / 0.1 : 1 - (p - 0.1) / 0.9;
      return { col: d.col, row: d.row, radius: N.radius, a: N.a * k, rgb: N.rgb };
    }
    case "demolition": {
      if (!d.success && !d.ignite) return null;
      const D = FX_LIGHT.demolition;
      return { col: d.col, row: d.row, radius: D.radius, a: D.a * (1 - p) ** 2, rgb: D.rgb };
    }
    case "mortarLaunch": {
      if (p >= 0.2) return null;
      const M = FX_LIGHT.mortar;
      return { col: d.col, row: d.row, radius: M.radius, a: M.a * (1 - p / 0.2), rgb: M.rgb };
    }
  }
  return null;
}

// Di notte, prima degli effetti (render.js:renderOverlay)
function renderFxLights(ctx, ts) {
  if (!isNight() || !G.effects?.length) return;
  const now = performance.now();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const fx of G.effects) {
    if (_fxHiddenByFow(fx)) continue;
    const p = (now - fx.t0) / fx.duration;
    if (p < 0 || p >= 1) continue;
    const L = fxLight(fx, p);
    if (!L || L.col == null || L.row == null) continue;
    const { x, y } = tileToScreen(L.col, L.row);
    _glow(ctx, x + ts * 0.5, y + ts * 0.5, L.radius * ts, L.rgb, L.a);
  }
  ctx.restore();
}
