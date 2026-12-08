function saveGame() {
  if (!G.mapData || G.phase === "gameover") return;

  try {
    const state = {
      version: 1,
      savedAt: Date.now(),
      mapName: (mt("name") ?? G.mapData.name ?? "?").toUpperCase(),
      missionType: G.missionType,
      // Mod attive: senza, classi e armi della partita mancherebbero (mods.js)
      mods: ACTIVE_MODS,
      turn: G.turn,
      fowEnabled: G.fowEnabled,
      mapData: G.mapData,
      units: G.units,
      enemies: G.enemies,
      overwatchIds: G.overwatchList.map((u) => u.id),
      suppressIds: G.suppressList.map((u) => u.id),
      activeFires: G.activeFires,
      missionState: G.missionState,
    };

    localStorage.setItem(currentSaveKey(), JSON.stringify(state));
  } catch (e) {
    console.warn("[save] failed:", e);
  }
}

// Le operazioni di una campagna hanno un salvataggio loro: una partita
// libera non sovrascrive mai quella in corso (campaign.js)
function currentSaveKey() {
  return G.missionState?.campaign ? CAMPAIGN_SAVE_KEY : SAVE_KEY;
}

function clearSave(key = currentSaveKey()) {
  try {
    localStorage.removeItem(key);
  } catch (e) {}
}

function loadSave(key = SAVE_KEY) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const s = JSON.parse(raw);
    if (s?.version !== 1) {
      clearSave(key);
      return null;
    }

    return s;
  } catch (e) {
    clearSave(key);
    return null;
  }
}

async function resumeGame(save) {
  // Nascondi modal, prepara canvas
  document.getElementById("modal-overlay").style.display = "none";
  //setupCanvas();
  clearLog();

  // Ripristina mapData (include griglia modificata da demolizioni)
  G.mapData = save.mapData;
  applyMissionTuning(G.mapData);
  loadMissionSounds(G.mapData);

  // Carica immagine mappa se presente
  if (G.mapData.image) {
    G.tileImg = new Image();
    await new Promise((r) => {
      G.tileImg.onload = r;
      G.tileImg.onerror = r;
      G.tileImg.src = assetUrl(missionImagePath(G.mapData));
    });
    if (!G.tileImg.naturalWidth) G.tileImg = null;
  } else {
    G.tileImg = null;
  }

  // Ripristina stato partita
  G.missionType = save.missionType;
  G.turn = save.turn;
  G.phase = "player";
  G.fowEnabled = save.fowEnabled ?? true;
  G.units = save.units;
  G.enemies = save.enemies;
  // Salvataggi precedenti all'orientamento: direzione iniziale di default
  G.units.forEach((u) => (u.facing ??= initialFacing(u)));
  // Salvataggi precedenti ai caricatori: campi presi dal config attuale
  // (caricatore pieno); il vecchio blocco del cecchino non esiste più
  G.units.forEach((u) => {
    // Istante della ricarica animata: riferito alla pagina precedente
    delete u.animReload;
    delete u.hasShot;
    delete u.needReload;
    for (const w of u.weapons || []) {
      if (w.mag) continue;
      const cfg = classWeapons(u.cls).find((c) => c.id === w.id);
      if (!cfg?.mag) continue;
      Object.assign(w, {
        mag: cfg.mag,
        mags: cfg.mags ?? null,
        reloadAp: cfg.reloadAp,
        shotsPerTurn: cfg.shotsPerTurn,
      });
      initWeaponMag(w);
    }
  });
  G.enemies.forEach((e) => (e.facing ??= rnd(0, 3)));
  G.missionState = save.missionState;
  G.activeFires = save.activeFires || [];
  G.selectedUnit = null;
  G.heliSelected = false;
  G.actionMode = null;
  G.currentWeapon = null;
  G.pendingAoe = null;
  G.aimTarget = null;
  G.diceQueue = null;
  G.pendingDice = false;
  G.throwing = false;
  G.reachable = [];
  G.attackable = [];

  // Re-collega overwatch/suppress (le liste contengono riferimenti agli oggetti in G.units)
  G.overwatchList = (save.overwatchIds || [])
    .map((id) => G.units.find((u) => u.id === id))
    .filter(Boolean);

  G.suppressList = (save.suppressIds || [])
    .map((id) => G.units.find((u) => u.id === id))
    .filter(Boolean);

  // Aggiorna header
  document.getElementById("turn-num").textContent = G.turn;
  document.getElementById("phase-label").textContent = t("phases.player");
  document.getElementById("vc-remain").textContent = G.enemies.filter(
    (e) => e.alive,
  ).length;
  document.getElementById("mission-subtitle").textContent = missionSubtitle();

  document.getElementById("btn-endturn").disabled = false;
  document.getElementById("btn-menu").style.display = "inline-block";

  // Aggiorna FOW button
  const fowBtn = document.getElementById("btn-fow");
  if (fowBtn) fowBtn.classList.toggle("fow-on", G.fowEnabled);

  // Musica e render
  ambientPlay(G.mapData.ambient);
  history.pushState({ game: true }, "");
  render();
  _startTileAnimLoop();
  updateUI();

  log(t("log.game_resumed", { turn: G.turn }), "system");
  // Lezione del tutorial ripresa: torna il pannello dell'istruttore
  renderTutorialPanel();
}
