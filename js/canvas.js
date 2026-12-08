function resizeCanvas() {
  const c = document.getElementById("center");
  const w = c.clientWidth;
  const h = c.clientHeight;
  G.canvas.width = G.oCanvas.width = w;
  G.canvas.height = G.oCanvas.height = h;
  if (G.mapData) {
    clampCamera();
    render();
  }
}

function setupCanvas() {
  // Main canvas
  G.canvas = document.getElementById("map-canvas");
  G.ctx = G.canvas.getContext("2d");

  // Overlay canvas
  G.oCanvas = document.getElementById("overlay-canvas");
  G.oCtx = G.oCanvas.getContext("2d");

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // Input events
  G.canvas.addEventListener("click", onCanvasClick);
  G.canvas.addEventListener("mousemove", onCanvasMove);
  G.canvas.addEventListener("mousedown", onMouseDown);
  G.canvas.addEventListener("mouseup", onMouseUp);
  G.canvas.addEventListener("mouseleave", () => {
    document.getElementById("tile-tooltip").style.display = "none";
    // Il raggio di mira sparisce quando il mouse esce dalla mappa
    const prev = G.hoveredTile;
    G.hoveredTile = null;
    if (hoverPreviewMode() || hasSpotLines(prev)) render();
  });
  G.canvas.addEventListener("wheel", onWheel, { passive: true });

  // Touch
  G.canvas.addEventListener("touchstart", onTouchStart, {
    passive: true,
  });

  G.canvas.addEventListener("touchmove", onTouchMove, {
    passive: false,
  });

  G.canvas.addEventListener("touchend", onTouchEnd);

  // ── TOUCH mobile: pan 1 dito, pinch zoom, tap ────────────────────────────
  // ── TOUCH: pan con UN dito (anche senza tasto destro su mobile) ────────
  let touchPanActive = false;
  let touchPanStart = null;
  const TAP_THRESHOLD = 8; // pixel -> Minimum distance for considering a "pan" vs "tap" gesture

  G.canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 1) {
        touchPanStart = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          camX: G.camX,
          camY: G.camY,
        };
        touchMoved = false;
        touchPanActive = true;
      } else if (e.touches.length === 2) {
        // Pinch zoom inizializzazione
        touchPanActive = false;
        G._pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
        G._pinchScale = G.scale;
        G._pinchMid = {
          x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
          y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        };
      }
    },
    { passive: true },
  );

  G.canvas.addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      if (e.touches.length === 1 && touchPanActive && touchPanStart) {
        const dx = e.touches[0].clientX - touchPanStart.x;
        const dy = e.touches[0].clientY - touchPanStart.y;
        if (Math.abs(dx) > TAP_THRESHOLD || Math.abs(dy) > TAP_THRESHOLD) {
          touchMoved = true;
          G.camX = touchPanStart.camX + dx;
          G.camY = touchPanStart.camY + dy;
          clampCamera();
          render();
        }
      } else if (e.touches.length === 2 && G._pinchDist) {
        // Pinch zoom
        const newDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
        const ratio = newDist / G._pinchDist;
        const newScale = clamp(G._pinchScale * ratio, 0.3, 2.5);
        const rect = G.canvas.getBoundingClientRect();
        const mx = G._pinchMid.x - rect.left;
        const my = G._pinchMid.y - rect.top;
        G.camX = mx - (mx - G.camX) * (newScale / G.scale);
        G.camY = my - (my - G.camY) * (newScale / G.scale);
        G.scale = newScale;
        clampCamera();
        render();
      }
    },
    { passive: false },
  );

  G.canvas.addEventListener(
    "touchend",
    (e) => {
      touchPanActive = false;
      touchPanStart = null;
      touchMoved = false;
      G._pinchDist = null;
    },
    { passive: true },
  );

  // ── DRAG HANDLE per ridimensionare bottom sheet ───────────────────────
  (function () {
    const handle = document.getElementById("sheet-handle");
    const sheet = document.getElementById("bottom-sheet");
    const app = document.getElementById("app");
    let dragging = false,
      startY,
      startH;

    handle.addEventListener(
      "touchstart",
      (e) => {
        dragging = true;
        startY = e.touches[0].clientY;
        startH = sheet.offsetHeight;
      },
      { passive: true },
    );

    window.addEventListener(
      "touchmove",
      (e) => {
        if (!dragging) return;
        const dy = startY - e.touches[0].clientY; // drag up = aumenta
        const appH = app.offsetHeight;
        const newH = clamp(startH + dy, 80, appH - 80);
        sheet.style.setProperty("--sheet-h", newH + "px");
        sheet.style.height = newH + "px";
        resizeCanvas();
      },
      { passive: true },
    );

    window.addEventListener("touchend", () => {
      dragging = false;
    });
  })();
}

// Click destro (senza trascinare): annulla la modalità corrente e ruota il
// soldato selezionato verso il tile (gratis, una volta per turno)
function onCanvasRightClick(e) {
  if (!G.mapData || G.phase !== "player" || G.throwing || G.unitMoving || G.pendingDice)
    return;
  const { col, row } = screenToTile(e.clientX, e.clientY);
  if (col < 0 || row < 0 || col >= G.mapData.cols || row >= G.mapData.rows)
    return;
  const u = G.selectedUnit;
  const f = u?.alive && !u.rotated ? facingToward(u, { col, row }) : null;
  if (f !== null && f !== (u.facing ?? 0)) {
    sfx("click");
    rotateUnit(u, col, row);
  }
  setActionMode(null);
}

// Attacco diretto dell'unità selezionata, con l'arma corrente, su `target`
function fireAtTarget(target) {
  const w = G.currentWeapon;
  if (!G.selectedUnit || !G.attackable.includes(target)) return;
  clearLastMove();
  G.selectedUnit.ap -= 1;
  consumeShot(w);
  resolveCombat(G.selectedUnit, target, false, w);
  setActionMode(null);
  updateUI();
}

function onCanvasClick(e) {
  if (G.phase !== "player" || G.throwing || G.unitMoving) return;

  const { col, row } = screenToTile(e.clientX, e.clientY);
  if (col < 0 || row < 0 || col >= G.mapData.cols || row >= G.mapData.rows)
    return;

  // Un proprio soldato cliccato fuori dai bersagli della modalità corrente
  // annulla la modalità e lo seleziona (sotto)
  const clickedUnit = G.units.find(
    (u) => u.alive && u.col === col && u.row === row,
  );

  if (G.actionMode === "move") {
    const reach = G.reachable.find((r) => r.col === col && r.row === row);
    if (reach) {
      moveUnit(G.selectedUnit, col, row, reach.cost);
    }
    setActionMode(null);
    if (reach || !clickedUnit) return;
  }

  if (G.actionMode === "rotate") {
    const valid = G.reachable.some((r) => r.col === col && r.row === row);
    if (valid) {
      sfx("click");
      rotateUnit(G.selectedUnit, col, row);
    }
    setActionMode(null);
    if (valid || !clickedUnit) return;
  }

  // In modalità attesa conferma AoE o scelta postura: click su canvas annulla
  if (G.actionMode === "aoe_confirm" || G.actionMode === "stance") {
    setActionMode(null);
    updateUI();
    return;
  }

  if (G.actionMode === "attack") {
    const w = G.currentWeapon;

    // Napalm: primo click = inizio della linea, secondo = fine (mechanics.js)
    if (w?.napalm) {
      const tile = G.attackable.find((t) => t.col === col && t.row === row);
      if (!tile) {
        setActionMode(null);
      } else if (!G.pendingAoe) {
        sfx("click");
        G.pendingAoe = { col, row, weapon: w };
        G.attackable = napalmEndTiles(G.pendingAoe, w);
      } else {
        G.pendingAoe.line = napalmLine(G.pendingAoe, tile);
        G.actionMode = "aoe_confirm";
      }
      render();
      updateUI();
      return;
    }

    if (w?.aoe) {
      // AoE: click tile → mostra anteprima e chiedi conferma
      const tile = G.attackable.find((t) => t.col === col && t.row === row);
      if (tile) {
        G.pendingAoe = { col, row, weapon: w };
        G.actionMode = "aoe_confirm";
        render();
        updateUI();
        return;
      }
      setActionMode(null);
      updateUI();
      if (!clickedUnit) return;
    }

    // Singolo bersaglio. Senza hover (touch) il primo tap punta e mostra la
    // scomposizione nel pannello, il secondo sullo stesso bersaglio spara
    const target = G.attackable.find((e) => e.col === col && e.row === row);
    if (target) {
      if (!aimRayEnabled() && G.aimTarget !== target) {
        sfx("click");
        G.aimTarget = target;
        render();
        updateUI();
        return;
      }
      fireAtTarget(target);
      return;
    }

    setActionMode(null);
    if (!clickedUnit) return;
  }

  // In modalità speciale
  if (G.actionMode === "special") {
    // Solo un bersaglio valido esegue l'abilità (un click a vuoto annulla e basta)
    if (G.reachable.some((r) => r.col === col && r.row === row))
      clearLastMove();
    handleSpecialAction(col, row);
    setActionMode(null);
    return;
  }

  // Click contestuale (actions.js:quickActions): muove o spara senza
  // scegliere prima l'azione
  const qa = !clickedUnit && quickActions();
  if (qa) {
    const reach = qa.reach.find((r) => r.col === col && r.row === row);
    if (reach) {
      moveUnit(G.selectedUnit, col, row, reach.cost);
      return;
    }
    const target = qa.targets.find((e) => e.col === col && e.row === row);
    if (target) {
      setActionMode("attack", qa.weapon);
      fireAtTarget(target);
      return;
    }
  }

  // Elicottero d'estrazione a terra (extraction.js): se il soldato
  // selezionato può raggiungerlo il click sopra lo fa salire (sopra), se no
  // lo seleziona; lo si seleziona sempre anche dalla scheda nella squadra
  if (heliAt(col, row)) {
    selectHeli();
    return;
  }

  // Selezione unità
  if (clickedUnit) {
    G.selectedUnit = clickedUnit;
    tutorialEvent("select", { cls: clickedUnit.cls, col: col, row: row });
    updateUI();
    render();
    return;
  }

  // Deseleziona
  G.selectedUnit = null;
  G.heliSelected = false;
  updateUI();
  render();
}
