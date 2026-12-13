function onMouseDown(e) {
  if (e.button !== 2 && e.button !== 1) return; // solo tasto destro/medio per pan
  G.dragging = true;
  G.dragStart = { x: e.clientX - G.camX, y: e.clientY - G.camY };
  // Tasto destro rilasciato quasi fermo: è un click (ruota il soldato), non un pan
  G.rightDown = e.button === 2 ? { x: e.clientX, y: e.clientY } : null;
  e.preventDefault();
}
const RIGHT_CLICK_SLOP = 5; // px di trascinamento oltre cui il destro è un pan
function onMouseUp(e) {
  G.dragging = false;
  const rd = G.rightDown;
  G.rightDown = null;
  if (
    e.button === 2 &&
    rd &&
    Math.hypot(e.clientX - rd.x, e.clientY - rd.y) <= RIGHT_CLICK_SLOP
  )
    onCanvasRightClick(e);
}
function onCanvasMove(e) {
  // Nessuna missione caricata (menu iniziale): niente mappa da esplorare
  if (!G.mapData) return;
  if (G.dragging) {
    G.camX = e.clientX - G.dragStart.x;
    G.camY = e.clientY - G.dragStart.y;
    clampCamera();
    render();
    return;
  }
  // Tooltip
  const { col, row } = screenToTile(e.clientX, e.clientY);
  // Tile sotto il mouse: serve all'anteprima della visione in modalità
  // rotazione, al raggio di mira in modalità attacco e all'anteprima del
  // click contestuale (percorso o mira)
  const prev = G.hoveredTile;
  if (!prev || prev.col !== col || prev.row !== row) {
    G.hoveredTile = { col, row };
    // Napalm: anteprima della linea fino al tile sotto il mouse; linee di
    // avvistamento entrando o uscendo da un soldato o da un VC
    if (hoverPreviewMode() || hasSpotLines(prev) || hasSpotLines(G.hoveredTile))
      render();
  }
  if (col >= 0 && row >= 0 && col < G.mapData.cols && row < G.mapData.rows) {
    showTooltip(e, col, row);
  } else {
    document.getElementById("tile-tooltip").style.display = "none";
  }
}
function isAimRayMode() {
  return G.actionMode === "attack" && !isAreaWeapon(G.currentWeapon);
}
// Sul tile c'è un soldato o un VC visibile: col mouse sopra si disegnano le
// linee di avvistamento (render.js:drawSpotLines)
function hasSpotLines(tile) {
  if (!tile || G.actionMode !== null) return false;
  const at = (o) => o.alive && o.col === tile.col && o.row === tile.row;
  return G.units.some(at) || G.enemies.some((e) => at(e) && isEnemyVisible(e));
}
// Modalità in cui il disegno dipende dal tile sotto il mouse
function hoverPreviewMode() {
  return (
    G.actionMode === "rotate" ||
    isAimRayMode() ||
    napalmPickingEnd() ||
    !!quickActions()
  );
}

function onWheel(e) {
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  const rect = G.canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const newScale = clamp(G.scale * delta, 0.3, 2.5);
  G.camX = mx - (mx - G.camX) * (newScale / G.scale);
  G.camY = my - (my - G.camY) * (newScale / G.scale);
  G.scale = newScale;
  clampCamera();
  render();
}

// Touch pan
let lastTouch = null;
function onTouchStart(e) {
  lastTouch = {
    x: e.touches[0].clientX,
    y: e.touches[0].clientY,
  };
}

function onTouchMove(e) {
  e.preventDefault();
  if (!lastTouch) return;
  const dx = e.touches[0].clientX - lastTouch.x;
  const dy = e.touches[0].clientY - lastTouch.y;
  G.camX += dx;
  G.camY += dy;
  lastTouch = {
    x: e.touches[0].clientX,
    y: e.touches[0].clientY,
  };
  clampCamera();
  render();
}

function onTouchEnd() {
  lastTouch = null;
}

function clampCamera() {
  if (!G.mapData) return;
  const cw = G.canvas.width,
    ch = G.canvas.height;
  const mw = G.mapData.cols * TILE * G.scale;
  const mh = G.mapData.rows * TILE * G.scale;
  G.camX = clamp(G.camX, Math.min(0, cw - mw), Math.max(0, cw - mw));
  G.camY = clamp(G.camY, Math.min(0, ch - mh), Math.max(0, ch - mh));
}

// ── SCOSSONE DELLA TELECAMERA ──────────────────────────────────────────
// Esplosioni, artiglieria, napalm e demolizioni scuotono la visuale
// (chiamato da animations.js:addFX). Modello a "trauma": ogni colpo aggiunge
// trauma (max 1), che cala nel tempo; lo spostamento è trauma^power × maxPx con
// un'oscillazione rapida a più frequenze. Più debole se il punto è lontano
// dal centro dello schermo. Si spostano con un transform CSS i due canvas
// della mappa insieme: niente ridisegno, e i click restano giusti
// (screenToTile usa getBoundingClientRect). Preferenza in
// localStorage[CAMERA_SHAKE_PREF_KEY], dalle Opzioni del menu; spento con
// "riduci movimento".
const CAMERA_SHAKE_PREF_KEY = "vn68_camera_shake";
const CAMERA_SHAKE = {
  maxPx: 12, // spostamento con trauma 1
  power: 1.5, // spostamento = trauma^power × maxPx
  decay: 1.2, // trauma perso al secondo
  freq: 0.045, // velocità dell'oscillazione (≈ 12 Hz)
  minFalloff: 0.4, // colpo lontano dal centro: almeno il 40%
  // trauma per tipo di effetto
  explosion: 0.6, // granata, RPG, mortaio, mina
  big: 0.8, // colpo d'artiglieria
  napalm: 0.4, // per tile della linea (si sommano)
  demolition: 0.4,
};

G.cameraShakeEnabled = (() => {
  try {
    const v = localStorage.getItem(CAMERA_SHAKE_PREF_KEY);
    if (v !== null) return v === "1";
  } catch {}
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
})();

function toggleCameraShake() {
  G.cameraShakeEnabled = !G.cameraShakeEnabled;
  try {
    localStorage.setItem(CAMERA_SHAKE_PREF_KEY, G.cameraShakeEnabled ? "1" : "0");
  } catch {}
  if (!G.cameraShakeEnabled) _shakeTrauma = 0;
}

let _shakeTrauma = 0;
let _shakeRaf = 0;
let _shakeLast = 0;

// amount: trauma da aggiungere; col/row: punto dell'esplosione (opzionale);
// delay: ms, per gli effetti che partono più tardi
function cameraShake(amount, col = null, row = null, delay = 0) {
  if (!G.cameraShakeEnabled || !(amount > 0)) return;
  if (delay > 0) {
    setTimeout(() => cameraShake(amount, col, row), delay);
    return;
  }
  let f = 1;
  if (col != null && G.canvas) {
    const ts = TILE * G.scale;
    const { x, y } = tileToScreen(col, row);
    const cw = G.canvas.width,
      ch = G.canvas.height;
    // 0 al centro dello schermo, 1 sull'angolo, oltre se fuori schermo
    const d = Math.hypot(x + ts / 2 - cw / 2, y + ts / 2 - ch / 2) / (Math.hypot(cw, ch) / 2 || 1);
    f = clamp(1 - 0.6 * d, CAMERA_SHAKE.minFalloff, 1);
  }
  _shakeTrauma = Math.min(1, _shakeTrauma + amount * f);
  if (!_shakeRaf) {
    _shakeLast = performance.now();
    _shakeRaf = requestAnimationFrame(_shakeTick);
  }
}

function _shakeTick(now) {
  // Passo limitato: un fotogramma in ritardo (thread occupato) non consuma
  // tutto lo scossone in una volta
  const dt = clamp(now - _shakeLast, 0, 50) / 1000;
  _shakeLast = now;
  _shakeTrauma = Math.max(0, _shakeTrauma - CAMERA_SHAKE.decay * dt);
  if (_shakeTrauma <= 0) {
    _applyShake(0, 0);
    _shakeRaf = 0;
    return;
  }
  const s = _shakeTrauma ** CAMERA_SHAKE.power * CAMERA_SHAKE.maxPx;
  const t = now * CAMERA_SHAKE.freq;
  const ox = (s * (Math.sin(t * 1.7) + 0.5 * Math.sin(t * 3.9 + 1.3))) / 1.5;
  const oy = (s * (Math.sin(t * 2.3 + 0.7) + 0.5 * Math.sin(t * 4.7 + 2.1))) / 1.5;
  _applyShake(ox, oy);
  _shakeRaf = requestAnimationFrame(_shakeTick);
}

function _applyShake(x, y) {
  const v = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : "";
  for (const c of [G.canvas, G.oCanvas]) if (c) c.style.transform = v;
}
