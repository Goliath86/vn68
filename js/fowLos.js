// Bresenham: restituisce tile da (x0,y0) a (x1,y1), start escluso, end incluso
function getLineTiles(x0, y0, x1, y1) {
  const tiles = [];
  let dx = Math.abs(x1 - x0),
    dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let err = dx - dy,
    cx = x0,
    cy = y0;
  while (true) {
    if (cx !== x0 || cy !== y0) tiles.push({ col: cx, row: cy });
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return tiles;
}

// Controlla se un'unità vede (toCol,toRow) considerando terrain LOS
function isTileVisibleFromUnit(unit, toCol, toRow) {
  const uc = unit.col,
    ur = unit.row;
  if (uc === toCol && ur === toRow) return true;
  // Visione a cono secondo l'orientamento (vedi mechanics.js)
  const vision = unitVisionToward(unit, { col: toCol, row: toRow });
  const d = dist(unit, { col: toCol, row: toRow });
  if (d > vision) return false;
  // Fumo: chi è dentro vede ed è visto solo da distanza 1
  if (d > 1 && (isSmoked(uc, ur) || isSmoked(toCol, toRow))) return false;
  const penalty = losRangePenalty(uc, ur, toCol, toRow);
  return dist(unit, { col: toCol, row: toRow }) + penalty <= vision;
}

// Penalità LOS tra due tile: +1 per ogni tile intermedio "partial", Infinity se un tile "full" blocca
function losRangePenalty(fromCol, fromRow, toCol, toRow) {
  const line = getLineTiles(fromCol, fromRow, toCol, toRow);
  let penalty = 0;
  // Controlla solo i tile intermedi (non il tile bersaglio)
  for (let i = 0; i < line.length - 1; i++) {
    const { col, row } = line[i];
    if (isSmoked(col, row)) return Infinity;
    const key = G.mapData.grid[row]?.[col];
    const td = key ? G.mapData.tileTypes[key] : null;
    if (!td) continue;
    if (td.losBlock === "full") return Infinity;
    if (td.losBlock === "partial") penalty++;
  }
  return penalty;
}

// Precalcola l'insieme di tile visibili — chiamato all'inizio di ogni renderMap
function recomputeVisibility() {
  G.visibleTiles.clear();
  if (!G.mapData) return;
  for (const u of G.units) {
    if (!u.alive) continue;
    for (const k of computeUnitVisibleTiles(u)) G.visibleTiles.add(k);
  }
}

// Chiavi "col,row" dei tile che `u` vede davvero (cono, terreno, fumo)
function computeUnitVisibleTiles(u) {
  const tiles = new Set();
  // Con un bengala in aria i tile illuminati si vedono più lontano
  const vision = unitVision(u, flaresActive());
  const rMin = Math.max(0, u.row - vision),
    rMax = Math.min(G.mapData.rows - 1, u.row + vision);
  const cMin = Math.max(0, u.col - vision),
    cMax = Math.min(G.mapData.cols - 1, u.col + vision);
  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      if (isTileVisibleFromUnit(u, c, r)) tiles.add(`${c},${r}`);
    }
  }
  return tiles;
}

// Come sopra, in cache per il disegno del campo visivo (render.js); la chiave
// copre posizione, orientamento e postura, il resto (fumo, terreno distrutto)
// lo invalida updateUI
const _unitVisionCache = new Map();

function invalidateUnitVisionCache() {
  _unitVisionCache.clear();
}

function unitVisibleTiles(u) {
  const key = `${u.col},${u.row},${u.facing},${u.stance},${G.turn}`;
  const c = _unitVisionCache.get(u.id);
  if (c?.key === key) return c.tiles;
  const tiles = computeUnitVisibleTiles(u);
  _unitVisionCache.set(u.id, { key, tiles });
  return tiles;
}

function isTileVisible(col, row) {
  if (!G.fowEnabled) return true;
  return G.visibleTiles.has(`${col},${row}`);
}

function toggleFOW() {
  G.fowEnabled = !G.fowEnabled;
  const btn = document.getElementById("btn-fow");
  btn.classList.toggle("fow-on", G.fowEnabled);
  btn.title = t(G.fowEnabled ? "buttons.fow_on" : "buttons.fow_off");
  if (G.actionMode === "attack") setActionMode("attack");
  render();
}

function getTileAt(col, row) {
  const md = G.mapData;
  if (!md) return null;
  if (row < 0 || row >= md.rows || col < 0 || col >= md.cols) return null;
  const key = md.grid[row][col];
  return md.tileTypes[key] || null;
}

function isOnFire(col, row) {
  return G.activeFires.some((f) => f.col === col && f.row === row);
}

function isTilePassable(col, row, unit = null) {
  const t = getTileAt(col, row);
  if (!t) return false;
  if (t.impassable) return false;
  if (isOnFire(col, row)) return false;
  return true;
}

function moveCost(col, row) {
  const t = getTileAt(col, row);
  return t ? t.moveCost || 1 : 99;
}

function coverBonus(col, row) {
  const t = getTileAt(col, row);
  return t ? t.coverBonus || 0 : 0;
}
