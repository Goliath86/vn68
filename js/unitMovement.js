/**
 * Moves a unit to a specified column and row, consuming AP if necessary.
 * @param {object} unit The unit to move
 * @param {number} toCol Column to move to
 * @param {number} toRow Row to move to
 * @param {number} apCost AP cost of the move
 */
async function moveUnit(unit, toCol, toRow, apCost) {
  // Durante il movimento (animazione, agguato) i click sulla mappa sono ignorati
  G.unitMoving = true;
  try {
    await _moveUnit(unit, toCol, toRow, apCost);
  } finally {
    G.unitMoving = false;
    render();
  }
}

async function _moveUnit(unit, toCol, toRow, apCost) {
  const fromCol = unit.col, fromRow = unit.row;
  // Stato prima del movimento, per consentire l'annullamento (vedi undoLastMove)
  const prevAp = unit.ap;
  const prevFacing = unit.facing;
  const prevRotated = unit.rotated;
  const prevStance = unit.stance;
  const prevStanceChanged = unit.stanceChanged;
  const seenBefore = visibleEnemyIds();
  const missionBefore = JSON.stringify(G.missionState);
  G.lastMove = null;

  // Trappola nascosta lungo il percorso: il movimento si ferma lì
  // (il sovraccosto di postura e ferite si paga comunque)
  const trapHit = hiddenTrapOnPath(unit, toCol, toRow);
  if (trapHit) {
    toCol = trapHit.col;
    toRow = trapHit.row;
    apCost = Math.min(apCost, trapHit.cost + moveActionExtra(unit));
  }

  // Passi: suono del terreno attraversato (sounds.js:sfxSteps)
  sfxSteps(_movePath(fromCol, fromRow, toCol, toRow));

  unit.col = toCol;
  unit.row = toRow;

  await animateEnemyMove(unit, fromCol, fromRow, toCol, toRow);

  unit.ap = Math.max(0, unit.ap - apCost);

  log(
    t("log.unit_move", {
      name: unit.name,
      col: toCol,
      row: toRow,
      ap: apCost,
    }),
  );

  if (trapHit) {
    triggerTrap(unit, trapHit.trap);
    if (!unit.alive || G.phase === "gameover") {
      updateUI();
      render();
      return;
    }
  }
  revealTrapsAroundEngineers();
  revealTunnelsNearUnits();

  if (G.missionType === "rescue_pilot") {
    const st = G.missionState;

    if (
      !st.pilotFound &&
      unit.col === st.pilotCol &&
      unit.row === st.pilotRow
    ) {
      st.pilotFound = true;
      unit.carriesPilot = true;
      log(t("log.pilot_found", { name: unit.name }), "success");
    }

    if (
      st.pilotFound &&
      unit.carriesPilot &&
      unit.col === st.extractCol &&
      unit.row === st.extractRow
    ) {
      st.pilotExtracted = true;
      log(t("log.pilot_extracted"), "success");
      checkVictory();
    }
  }

  if (G.missionType === "recon") {
    for (const pt of G.missionState.points || []) {
      if (!pt.scouted && dist(unit, pt) <= 1) {
        pt.scouted = true;
        const zoneLabel =
          missionObjLabel("recon", G.missionState.points.indexOf(pt)) ??
          pt.label;
        log(t("log.zone_scouted", { label: zoneLabel }), "success");
      }
    }
    checkVictory();
  }

  // Zona d'atterraggio con l'elicottero a terra: sale a bordo e lascia la
  // mappa (extraction.js); niente agguati né annullamento
  if (G.phase === "player" && extractionTryBoard(unit)) {
    G.lastMove = null;
    updateUI();
    render();
    return;
  }

  // Annullabile solo se il movimento non ha rivelato nuovi nemici
  // né cambiato lo stato della missione (pilota, zone ricognite, estrazione)
  if (G.fowEnabled) recomputeVisibility();
  const revealed = [...visibleEnemyIds()].some((id) => !seenBefore.has(id));

  // VC in agguato: sparano al soldato che termina il movimento nel loro campo di tiro
  const ambushed = await vcAmbushFire(unit);
  if (!unit.alive || G.phase !== "player") {
    G.lastMove = null;
    updateUI();
    render();
    return;
  }

  if (
    G.phase === "player" &&
    !revealed &&
    !ambushed &&
    JSON.stringify(G.missionState) === missionBefore
  ) {
    G.lastMove = {
      unit,
      fromCol,
      fromRow,
      prevAp,
      prevFacing,
      prevRotated,
      prevStance,
      prevStanceChanged,
    };
  }

  // Dopo il controllo sull'annullabilità: il tutorial scrive in missionState
  tutorialEvent("move", { cls: unit.cls, col: unit.col, row: unit.row });

  updateUI();

  render();
}

function visibleEnemyIds() {
  return new Set(
    G.enemies
      .filter((e) => e.alive && isEnemyVisible(e))
      .map((e) => e.id),
  );
}

// Invalida l'annullamento: da chiamare dopo ogni azione che non sia un movimento
function clearLastMove() {
  G.lastMove = null;
}

function canUndoMove() {
  const lm = G.lastMove;
  return (
    !!lm &&
    G.phase === "player" &&
    lm.unit.alive &&
    G.units.includes(lm.unit) &&
    !isOccupied(lm.fromCol, lm.fromRow)
  );
}

function undoLastMove() {
  if (!canUndoMove()) return;
  const {
    unit,
    fromCol,
    fromRow,
    prevAp,
    prevFacing,
    prevRotated,
    prevStance,
    prevStanceChanged,
  } = G.lastMove;
  G.lastMove = null;
  unit.col = fromCol;
  unit.row = fromRow;
  // Anche una rotazione o un cambio postura fatti dopo il movimento vengono annullati
  unit.facing = prevFacing;
  unit.rotated = prevRotated;
  unit.stance = prevStance;
  unit.stanceChanged = prevStanceChanged;
  // L'animazione lascia vx/vy sulla destinazione: senza reset il render userebbe quelle
  delete unit.vx;
  delete unit.vy;
  unit.ap = prevAp;
  G.selectedUnit = unit;
  setActionMode(null);
  log(t("log.unit_move_undone", { name: unit.name }));
  updateUI();
}
