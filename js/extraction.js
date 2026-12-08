// ── ESTRAZIONE IN ELICOTTERO ───────────────────────────────────────────
// Quando la situazione è disperata un soldato chiama via radio l'estrazione
// (1 AP, una volta per missione). Si sceglie una zona d'atterraggio (LZ) su
// terreno aperto a minDist…maxDist tile dalla squadra; l'elicottero atterra
// dopo `delay` turni, fa rumore (allerta i VC entro `noise`) e resta a terra
// finché il giocatore non lo fa decollare. Chi entra nella LZ sale a bordo e
// lascia la mappa (tolto da G.units, conservato in missionState.extraction.aboard).
// Decollo: si seleziona l'elicottero (click sulla LZ o scheda in fondo alla
// squadra, G.heliSelected) e si conferma "Decolla" (serve almeno un soldato
// a bordo); decolla da solo quando non resta nessuno vivo a terra. Missione
// finita in pareggio ("Estratti"), chi è rimasto a terra è disperso. Una
// vittoria raggiunta nel frattempo resta una vittoria.
// Stato in G.missionState.extraction (salvato con la partita):
//   { col, row, calledTurn, arriveTurn, landed, gone, aboard: [unità] }
// Numeri moddabili con "tuning": { "EXTRACTION": { … } } (game.js:TUNABLES);
// "enabled": false toglie l'opzione dalla mappa. Mai nelle lezioni del tutorial.
const EXTRACTION = {
  enabled: true,
  apCost: 1,
  minDist: 6, // distanza (Manhattan) della LZ dal centro della squadra
  maxDist: 10,
  vcClearance: 3, // distanza minima della LZ dai VC visibili
  delay: 2, // turni prima dell'atterraggio
  noise: 8, // raggio del rumore all'atterraggio
};

const extractionState = () => G.missionState?.extraction || null;

// Tile adatto all'atterraggio: terreno aperto (niente copertura né ostacoli
// alla vista, costo 1), non in fiamme, libero
function _lzOpenTile(col, row) {
  const td = getTileAt(col, row);
  if (!td || td.impassable || td.losBlock || (td.moveCost || 1) > 1 || (td.coverBonus || 0) > 0) return false;
  return !isOnFire(col, row);
}

// Tile raggiungibili a piedi da almeno un soldato (BFS sui tile percorribili)
function _lzReachable() {
  const md = G.mapData;
  const seen = new Set();
  const queue = [];
  for (const u of G.units) {
    if (!u.alive) continue;
    const k = `${u.col},${u.row}`;
    if (!seen.has(k)) {
      seen.add(k);
      queue.push(u);
    }
  }
  while (queue.length) {
    const { col, row } = queue.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dc, r = row + dr;
      const k = `${c},${r}`;
      if (c < 0 || r < 0 || c >= md.cols || r >= md.rows || seen.has(k)) continue;
      if (!isTilePassable(c, r)) continue;
      seen.add(k);
      queue.push({ col: c, row: r });
    }
  }
  return seen;
}

// LZ casuale: si allentano i vincoli finché c'è un candidato
function chooseLandingZone() {
  const md = G.mapData;
  const alive = G.units.filter((u) => u.alive);
  if (!alive.length) return null;
  const center = {
    col: Math.round(alive.reduce((a, u) => a + u.col, 0) / alive.length),
    row: Math.round(alive.reduce((a, u) => a + u.row, 0) / alive.length),
  };
  const reach = _lzReachable();
  const seenVc = G.enemies.filter((e) => e.alive && isEnemyVisible(e));
  const E = EXTRACTION;
  const passes = [
    { min: E.minDist, max: E.maxDist, open: true, clear: E.vcClearance },
    { min: E.minDist - 2, max: E.maxDist + 4, open: true, clear: E.vcClearance - 1 },
    { min: 2, max: 99, open: true, clear: 1 },
    { min: 1, max: 99, open: false, clear: 1 },
  ];
  for (const p of passes) {
    const cands = [];
    for (let r = 0; r < md.rows; r++) {
      for (let c = 0; c < md.cols; c++) {
        const tile = { col: c, row: r };
        const d = dist(tile, center);
        if (d < p.min || d > p.max || !reach.has(`${c},${r}`)) continue;
        if (!isTilePassable(c, r) || (p.open && !_lzOpenTile(c, r))) continue;
        if (G.units.some((u) => u.alive && u.col === c && u.row === r)) continue;
        if (G.enemies.some((e) => e.alive && e.col === c && e.row === r)) continue;
        if (seenVc.some((e) => dist(e, tile) < p.clear)) continue;
        cands.push(tile);
      }
    }
    if (cands.length) return pick(cands);
  }
  return null;
}

function canCallExtraction(u) {
  return (
    EXTRACTION.enabled !== false &&
    !G.mapData?.tutorial &&
    G.phase === "player" &&
    !G.pendingDice &&
    !G.throwing &&
    !extractionState() &&
    !!u?.alive &&
    G.units.includes(u) &&
    u.ap >= EXTRACTION.apCost
  );
}

function callExtraction(u) {
  if (!canCallExtraction(u)) return;
  const lz = chooseLandingZone();
  if (!lz) {
    log(t("log.extraction_no_lz"), "system");
    return;
  }
  clearLastMove();
  u.ap -= EXTRACTION.apCost;
  const arriveTurn = G.turn + EXTRACTION.delay;
  G.missionState.extraction = {
    col: lz.col,
    row: lz.row,
    calledTurn: G.turn,
    arriveTurn,
    landed: false,
    gone: false,
    aboard: [],
  };
  faceToward(u, lz);
  unitGesture(u, "radio");
  sfx("click");
  statAdd("extractionCalled");
  log(t("log.extraction_called", { name: u.name, col: lz.col, row: lz.row, turns: EXTRACTION.delay }), "success");
  setActionMode(null);
  updateUI();
  render();
  // Il fumogeno della LZ pulsa: serve il ciclo d'animazione
  _startTileAnimLoop();
}

// Inizio del turno del giocatore (ai.js:runEnemyTurn): atterraggio e avvisi
function extractionTurnStart() {
  const ex = extractionState();
  if (!ex || ex.gone) return;
  if (!ex.landed) {
    if (G.turn < ex.arriveTurn) {
      log(t("log.extraction_eta", { turns: ex.arriveTurn - G.turn }), "system");
      return;
    }
    ex.landed = true;
    sfx("helicopter");
    log(t("log.extraction_landed", { col: ex.col, row: ex.row }), "success");
    // Il rotore si sente da lontano: i VC vicini accorrono verso la LZ
    makeNoise(ex, EXTRACTION.noise);
    // Chi aspettava già sulla LZ sale subito
    const waiting = G.units.find((u) => u.alive && u.col === ex.col && u.row === ex.row);
    if (waiting) boardExtraction(waiting);
  }
}

// ── Selezione e decollo ────────────────────────────────────────────────
// L'elicottero a terra si seleziona come un'unità: niente soldato
// selezionato, G.heliSelected (stato dell'interfaccia, non salvato;
// ui.js:updateUI lo azzera quando si seleziona un soldato)
const heliOnGround = () => {
  const ex = extractionState();
  return !!ex?.landed && !ex.gone;
};
const heliSelected = () => !!G.heliSelected && !G.selectedUnit && heliOnGround();

function selectHeli() {
  if (!heliOnGround()) return;
  G.selectedUnit = null;
  G.heliSelected = true;
  setActionMode(null);
  sfx("click");
  updateUI();
  render();
}

// Click sulla mappa: l'elicottero è sul tile (col,row)?
function heliAt(col, row) {
  const ex = extractionState();
  return heliOnGround() && ex.col === col && ex.row === row;
}

function canTakeoff() {
  return (
    heliSelected() &&
    G.phase === "player" &&
    !G.pendingDice &&
    !G.throwing &&
    !G.unitMoving &&
    extractionState().aboard.length > 0
  );
}

// Bottone "Decolla" (ui.js): conferma con il numero di chi resta a terra
function requestTakeoff() {
  if (!canTakeoff()) return;
  const ex = extractionState();
  const left = G.units.filter((u) => u.alive).length;
  sfx("click");
  askConfirm(
    t(left ? "confirm.takeoff_missing" : "confirm.takeoff", { n: ex.aboard.length, missing: left }),
    () => canTakeoff() && extractionDepart(),
  );
}

// Un soldato sulla LZ con l'elicottero a terra sale a bordo
// (unitMovement.js:moveUnit dopo il movimento)
function extractionTryBoard(u) {
  const ex = extractionState();
  if (!ex?.landed || ex.gone || !u?.alive || u.col !== ex.col || u.row !== ex.row) return false;
  boardExtraction(u);
  return true;
}

function boardExtraction(u) {
  const ex = extractionState();
  G.units = G.units.filter((x) => x !== u);
  G.overwatchList = G.overwatchList.filter((x) => x !== u);
  G.suppressList = G.suppressList.filter((x) => x !== u);
  u.overwatch = false;
  u.suppression = false;
  if (G.selectedUnit === u) G.selectedUnit = null;
  if (G.lastMove?.unit === u) G.lastMove = null;
  ex.aboard.push(u);
  statAdd("extracted");
  log(t("log.extraction_boarded", { name: u.name, n: ex.aboard.length }), "success");
  // Tutti a bordo: si decolla
  if (!G.units.some((x) => x.alive)) extractionDepart();
}

// Decollo con chi è a bordo (mai vuoto): pareggio
function extractionDepart() {
  const ex = extractionState();
  if (!ex || ex.gone || !ex.aboard.length) return;
  ex.gone = true;
  G.heliSelected = false;
  sfx("helicopter");
  const left = G.units.filter((u) => u.alive).length;
  log(t(left ? "log.extraction_departed_missing" : "log.extraction_departed", { n: ex.aboard.length, missing: left }), "success");
  showGameOver("draw");
}

// Fine partita (game.js:showGameOver): chi è a bordo torna nell'elenco della
// squadra (per statistiche e campagna); nel pareggio chi è a terra è disperso
function extractionSettle(draw) {
  const ex = extractionState();
  if (!ex?.aboard?.length) return;
  for (const u of ex.aboard) {
    u.extracted = true;
    if (!G.units.includes(u)) G.units.push(u);
  }
  ex.aboard = [];
  G.units.sort((a, b) => +a.id.slice(1) - +b.id.slice(1));
  if (draw) for (const u of G.units) if (u.alive && !u.extracted) u.missing = true;
}

// Unità ancora in gioco nel conteggio dei sopravvissuti (non disperse)
const unitSurvived = (u) => u.alive && !u.missing;

function extractionPanelHTML() {
  const ex = extractionState();
  if (!ex || ex.gone) return "";
  const text = ex.landed
    ? t("objective_panel.extraction_landed", { n: ex.aboard.length })
    : t("objective_panel.extraction_eta", { turns: ex.arriveTurn - G.turn });
  return `<div class="obj-item"><div class="obj-dot" style="background:#44ff88"></div>🚁 ${text}</div>`;
}

// Pannello "unità selezionata" con l'elicottero selezionato (selectedUnit.js)
function heliInfoHTML() {
  const ex = extractionState();
  const names = ex.aboard.map((u) => u.name).join(", ") || "—";
  return `
    <div class="si-name" style="font-family:var(--ui-font);font-size:15px;font-weight:600;color:#44ff88">🚁 ${t("extraction.heli")}</div>
    <div class="si-stats" style="font-size:10px;color:var(--paper-dark);line-height:1.7;margin-top:3px">
      ${t("extraction.lz", { col: ex.col, row: ex.row })}<br>
      ${t("extraction.aboard", { n: ex.aboard.length, names })}<br>
      ${t(ex.aboard.length ? "extraction.hint_takeoff" : "extraction.hint_empty")}
    </div>`;
}

// Scheda in fondo all'elenco della squadra (unitList.js): seleziona l'elicottero
function makeHeliCard() {
  const ex = extractionState();
  const card = document.createElement("div");
  card.className = "unit-card heli-card" + (heliSelected() ? " selected" : "");
  card.innerHTML = `
    <div class="uname" style="color:#44ff88"><span>🚁 ${t("extraction.heli")}</span></div>
    <div class="ustat"><span>${t("extraction.aboard_short", { n: ex.aboard.length })}</span><span>(${ex.col},${ex.row})</span></div>`;
  card.addEventListener("click", () => {
    selectHeli();
    if (isMobile()) switchTab("actions");
  });
  return card;
}

// ── Disegno: LZ e elicottero (render.js:renderMap, sopra la FOW) ───────
function _extractionAnimating() {
  const ex = extractionState();
  return !!ex && !ex.gone && G.phase !== "gameover";
}

function renderExtraction(ctx, ts) {
  const ex = extractionState();
  if (!ex || ex.gone) return;
  const { x, y } = tileToScreen(ex.col, ex.row);
  const cx = x + ts / 2,
    cy = y + ts / 2;
  const now = performance.now() / 1000;
  ctx.save();
  if (!ex.landed) {
    // LZ segnata dal fumogeno verde: cerchio tratteggiato che pulsa e "H"
    const pulse = 0.6 + 0.4 * Math.sin(now * 3);
    ctx.strokeStyle = `rgba(68,255,136,${pulse})`;
    ctx.lineWidth = Math.max(2, ts * 0.05);
    ctx.setLineDash([ts * 0.1, ts * 0.07]);
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#44ff88";
    ctx.font = `bold ${Math.max(10, Math.round(ts * 0.36))}px 'Oswald'`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("H", cx, cy);
    drawOddsLabel(ctx, ts, x, y, `LZ · ${ex.arriveTurn - G.turn}T`, "#44ff88");
  } else {
    // Selezionato: riquadro giallo come per i soldati
    if (heliSelected()) {
      ctx.strokeStyle = "#f0c030";
      ctx.lineWidth = Math.max(2, ts * 0.05);
      ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
    }
    _drawHuey(ctx, cx, cy, ts, now);
    // Soldati a bordo
    drawOddsLabel(ctx, ts, x, y, `🚁 👥${ex.aboard.length}`, heliSelected() ? "#f0c030" : "#44ff88");
  }
  ctx.restore();
}

// Elicottero visto dall'alto, muso a nord: fusoliera, trave di coda, pattini
// e rotore che gira
function _drawHuey(ctx, cx, cy, ts, now) {
  // Più grande del tile: un Huey occupa ben più di un soldato
  const s = ts / 46;
  ctx.save();
  ctx.translate(cx, cy);
  // Ombra
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(4 * s, 5 * s, 13 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pattini
  ctx.strokeStyle = "#2a2a22";
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(-11 * s, -14 * s);
  ctx.lineTo(-11 * s, 12 * s);
  ctx.moveTo(11 * s, -14 * s);
  ctx.lineTo(11 * s, 12 * s);
  ctx.stroke();
  // Trave di coda e rotore di coda
  ctx.fillStyle = "#4b5320";
  ctx.fillRect(-2.2 * s, 8 * s, 4.4 * s, 26 * s);
  ctx.strokeStyle = "rgba(30,30,30,0.8)";
  ctx.lineWidth = 1.5 * s;
  const ta = now * 40;
  ctx.beginPath();
  ctx.moveTo(2 * s, 31 * s + Math.sin(ta) * 5 * s);
  ctx.lineTo(2 * s, 31 * s - Math.sin(ta) * 5 * s);
  ctx.stroke();
  // Fusoliera e cabina
  ctx.fillStyle = "#56602a";
  ctx.strokeStyle = "#2f3516";
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.ellipse(0, -2 * s, 9 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(160,200,220,0.75)";
  ctx.beginPath();
  ctx.ellipse(0, -11 * s, 6 * s, 4.5 * s, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Croce bianca sul tetto (evacuazione)
  ctx.fillStyle = "rgba(240,240,230,0.85)";
  ctx.fillRect(-1.2 * s, -1 * s, 2.4 * s, 8 * s);
  ctx.fillRect(-4 * s, 1.8 * s, 8 * s, 2.4 * s);
  // Rotore principale: disco sfocato + due pale
  ctx.fillStyle = "rgba(20,20,20,0.2)";
  ctx.strokeStyle = "rgba(20,20,20,0.35)";
  ctx.lineWidth = 0.8 * s;
  ctx.beginPath();
  ctx.arc(0, 0, 30 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(now * 9);
  ctx.strokeStyle = "rgba(20,20,15,0.9)";
  ctx.lineWidth = 2.8 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-30 * s, 0);
  ctx.lineTo(30 * s, 0);
  ctx.stroke();
  ctx.fillStyle = "#222";
  ctx.beginPath();
  ctx.arc(0, 0, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
