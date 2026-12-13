function loadMissionSounds(mapData) {
  for (const k of Object.keys(MISSION_SFX_CACHE)) delete MISSION_SFX_CACHE[k];
  for (const [key, path] of Object.entries(mapData.sounds || {})) {
    if (!path) continue;
    const a = new Audio(assetUrl(path));
    a.onerror = () => {
      delete MISSION_SFX_CACHE[key];
    };
    MISSION_SFX_CACHE[key] = a;
  }
  // Suoni delle armi definite dalla mappa ("weapons", config.js:classWeapons)
  for (const path of missionWeaponSounds(mapData)) {
    if (WEAPON_SND_CACHE[path]) continue;
    const a = new Audio(assetUrl(path));
    a.onerror = () => {
      delete WEAPON_SND_CACHE[path];
    };
    WEAPON_SND_CACHE[path] = a;
  }
  // Passi per tipo di terreno (campo "sound" dei tileTypes, sfxSteps)
  for (const def of Object.values(mapData.tileTypes || {})) loadTileSound(def?.sound);
}

// Anche per i tile aggiunti in partita (mechanics.js:blastTileKey)
function loadTileSound(path) {
  if (!path || TILE_SND_CACHE[path]) return;
  const a = new Audio(assetUrl(path));
  a.onerror = () => {
    delete TILE_SND_CACHE[path];
  };
  TILE_SND_CACHE[path] = a;
}

// Passi di un movimento lungo `path` ([{col,row}…], partenza inclusa): tra i
// terreni attraversati che hanno un suono proprio (campo "sound" del
// tileType), quello su cui si cammina di più (a parità, quello più vicino
// all'arrivo); senza, il suono "move"
const TILE_SND_CACHE = {}; // percorso → HTMLAudioElement

function sfxSteps(path) {
  const counts = new Map();
  let best = null;
  let bestN = 0;
  for (const p of path.slice(1)) {
    const snd = getTileAt(p.col, p.row)?.sound;
    if (!snd) continue;
    const n = (counts.get(snd) || 0) + 1;
    counts.set(snd, n);
    if (n >= bestN) {
      best = snd;
      bestN = n;
    }
  }
  const a = best && TILE_SND_CACHE[best];
  if (!a) return sfx("move");
  if (AUDIO.muted) return;
  const clone = a.cloneNode();
  clone.volume = AUDIO.sfxVol;
  clone.play().catch(() => sfx("move"));
}

const AUDIO = {
  ctx: null,
  master: null,
  ambient: null,
  sfxVol: 0.65,
  musicVol: 0.35,
  muted: false,
};

function audioInit() {
  try {
    AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AUDIO.master = AUDIO.ctx.createGain();
    AUDIO.master.gain.value = AUDIO.sfxVol;
    AUDIO.master.connect(AUDIO.ctx.destination);
  } catch (e) {
    console.warn("[audio] Web Audio not available");
  }
}

function _audioResume() {
  if (AUDIO.ctx && AUDIO.ctx.state === "suspended") AUDIO.ctx.resume();
}

// Suono di sistema dopo `delay` ms (es. impatto sincronizzato col tracciante)
function sfxAt(type, delay) {
  if (delay > 0) setTimeout(() => sfx(type), delay);
  else sfx(type);
}

function sfx(type) {
  if (AUDIO.muted) return;
  const cached = MISSION_SFX_CACHE[type] || SFX_CACHE[type];
  if (cached) {
    const clone = cached.cloneNode();
    clone.volume = AUDIO.sfxVol;
    clone.play().catch(() => {});
    return;
  }
  if (!AUDIO.ctx) return;
  _audioResume();
  const ac = AUDIO.ctx,
    out = AUDIO.master,
    t0 = ac.currentTime;
  switch (type) {
    case "shoot":
      _sfxShoot(ac, out, t0);
      break;
    case "shoot_vc":
      _sfxShoot(ac, out, t0, true);
      break;
    case "melee":
      _sfxMelee(ac, out, t0);
      break;
    case "reload":
      _sfxReload(ac, out, t0);
      break;
    case "move":
      _sfxMove(ac, out, t0);
      break;
    case "stance":
      _sfxStance(ac, out, t0);
      break;
    case "hit":
      _sfxHit(ac, out, t0);
      break;
    case "death":
      _sfxDeath(ac, out, t0);
      break;
    case "miss":
      _sfxMiss(ac, out, t0);
      break;
    case "ambush":
      _sfxAmbush(ac, out, t0);
      break;
    case "demolition":
      _sfxDemolition(ac, out, t0);
      break;
    case "disarm":
      _sfxDisarm(ac, out, t0);
      break;
    case "heal":
      _sfxHeal(ac, out, t0);
      break;
    case "overwatch":
      _sfxOverwatch(ac, out, t0);
      break;
    case "spawn":
      _sfxSpawn(ac, out, t0);
      break;
    case "turn_end":
      _sfxTurnEnd(ac, out, t0);
      break;
    case "victory":
      _sfxVictory(ac, out, t0);
      break;
    case "defeat":
      _sfxDefeat(ac, out, t0);
      break;
    case "click":
      _sfxClick(ac, out, t0);
      break;
    case "jet":
      _sfxJet(ac, out, t0);
      break;
    case "napalm":
      _sfxNapalm(ac, out, t0);
      break;
    case "mortar":
      _sfxMortar(ac, out, t0);
      break;
    case "incoming":
      _sfxIncoming(ac, out, t0);
      break;
    case "thunder":
      _sfxThunder(ac, out, t0);
      break;
  }
}

// Tuono (senza assets/thunder.mp3): schiocco secco e brontolio lungo, a
// ondate, di rumore filtrato basso
function _sfxThunder(ac, out, t) {
  _noise(ac, "bandpass", 900, out, t, 0.25, 0.12, 0.6);
  _noise(ac, "lowpass", 140, out, t + 0.05, 2.6, 0.55);
  _noise(ac, "lowpass", 90, out, t + 0.35, 3.2, 0.45);
  _noise(ac, "lowpass", 220, out, t + 0.9, 1.8, 0.2);
  _osc(ac, "sine", 55, out, t, 1.6, 0.25, 32);
}

// Partenza del colpo di mortaio: tonfo sordo del tubo e soffio
function _sfxMortar(ac, out, t) {
  _osc(ac, "sine", 110, out, t, 0.32, 0.55, 38);
  _noise(ac, "lowpass", 260, out, t, 0.22, 0.5);
  _noise(ac, "bandpass", 700, out, t + 0.02, 0.18, 0.12, 0.8);
}

// Colpo in arrivo (senza assets/incoming.mp3): fischio che scende di tono
function _sfxIncoming(ac, out, t) {
  const dur = MORTAR.flightMs / 1000;
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(1500, t);
  o.frequency.exponentialRampToValueAtTime(520, t + dur);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function ambientPlay(url) {
  ambientStop();
  if (!url || AUDIO.muted) return;
  const a = new Audio(assetUrl(url));
  a.loop = true;
  a.volume = AUDIO.musicVol;
  a.play().catch(() => {});
  AUDIO.ambient = a;
}

function ambientStop() {
  if (AUDIO.ambient) {
    AUDIO.ambient.pause();
    AUDIO.ambient.src = "";
    AUDIO.ambient = null;
  }
}

function ambientFadeOut(ms = 800) {
  return new Promise((resolve) => {
    const a = AUDIO.ambient;
    if (!a) {
      resolve();
      return;
    }
    const steps = 20;
    const startVol = a.volume;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      a.volume = Math.max(0, startVol * (1 - step / steps));
      if (step >= steps) {
        clearInterval(timer);
        ambientStop();
        resolve();
      }
    }, ms / steps);
  });
}

function audioToggleMute() {
  AUDIO.muted = !AUDIO.muted;
  if (AUDIO.master) AUDIO.master.gain.value = AUDIO.muted ? 0 : AUDIO.sfxVol;
  if (AUDIO.ambient) AUDIO.ambient.volume = AUDIO.muted ? 0 : AUDIO.musicVol;
  document.getElementById("btn-mute").textContent = AUDIO.muted ? "🔇" : "🔊";
}
const _isVcCls = (cls) => !!ENEMY_CLASSES[cls];
function sfxShoot(cls, weapon = null) {
  if (AUDIO.muted) return;
  const path = weapon?.sound;
  const a = path ? WEAPON_SND_CACHE[path] : null;
  if (a) {
    const clone = a.cloneNode();
    clone.volume = AUDIO.sfxVol;
    clone.play().catch(() => sfx(_isVcCls(cls) ? "shoot_vc" : "shoot"));
    return;
  }
  // Arma bianca senza suono proprio: fendente ("melee" sovrascrivibile da config)
  if (weapon?.melee) return sfx("melee");
  sfx(_isVcCls(cls) ? "shoot_vc" : "shoot");
}

// ── Noise buffer helper
function _nb(ac, dur) {
  const len = Math.ceil(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function _osc(ac, type, freq, out, t0, dur, vol, freqEnd) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(out);
  o.start(t0);
  o.stop(t0 + dur + 0.01);
}

function _noise(ac, btype, freq, out, t0, dur, vol, q) {
  const src = ac.createBufferSource();
  src.buffer = _nb(ac, dur);
  const f = ac.createBiquadFilter();
  f.type = btype;
  f.frequency.value = freq;
  if (q) f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t0);
  src.stop(t0 + dur + 0.01);
}

// ── SFX implementations
function _sfxShoot(ac, out, t, vc) {
  // Crack: filtered noise + low thump
  _noise(ac, "bandpass", vc ? 900 : 1300, out, t, 0.1, 0.45, 0.7);
  _osc(ac, "sine", vc ? 100 : 130, out, t, 0.09, 0.35, vc ? 45 : 55);
}
function _sfxMelee(ac, out, t) {
  // Swish: fruscio acuto e breve della lama che fende l'aria
  _noise(ac, "bandpass", 2600, out, t, 0.14, 0.22, 1.4);
  _noise(ac, "highpass", 4200, out, t + 0.03, 0.08, 0.12);
}
function _sfxReload(ac, out, t) {
  // Caricatore che esce e rientra, poi otturatore: tre clic metallici
  _noise(ac, "bandpass", 1800, out, t, 0.04, 0.25, 3);
  _noise(ac, "bandpass", 1500, out, t + 0.18, 0.05, 0.3, 3);
  _noise(ac, "bandpass", 2400, out, t + 0.36, 0.04, 0.35, 4);
  _osc(ac, "square", 320, out, t + 0.36, 0.03, 0.08, 200);
}
function _sfxMove(ac, out, t) {
  // Soft thud (footstep on earth)
  _noise(ac, "lowpass", 280, out, t, 0.05, 0.14);
  _osc(ac, "sine", 160, out, t, 0.06, 0.12, 70);
}
function _sfxStance(ac, out, t) {
  // Cambio di postura: fruscio della divisa e tintinnio dell'equipaggiamento
  _noise(ac, "bandpass", 900, out, t, 0.16, 0.12, 0.8);
  _noise(ac, "bandpass", 3200, out, t + 0.1, 0.03, 0.08, 5);
}
function _sfxHit(ac, out, t) {
  // Impact
  _noise(ac, "bandpass", 420, out, t, 0.08, 0.3, 1.1);
  _osc(ac, "sine", 90, out, t, 0.07, 0.22, 40);
}
function _sfxMiss(ac, out, t) {
  // Whizz past
  _noise(ac, "highpass", 2200, out, t, 0.07, 0.1);
}
function _sfxDeath(ac, out, t) {
  // Low boom + descending tone
  _noise(ac, "lowpass", 200, out, t, 0.3, 0.5);
  _osc(ac, "sawtooth", 220, out, t, 0.35, 0.28, 40);
}
function _sfxAmbush(ac, out, t) {
  // Two rapid shots + alarm
  _sfxShoot(ac, out, t, true);
  _sfxShoot(ac, out, t + 0.09, true);
  _osc(ac, "square", 880, out, t, 0.14, 0.18);
}
function _sfxDemolition(ac, out, t) {
  // Explosion: rumble + sub
  _noise(ac, "lowpass", 160, out, t, 0.65, 0.7);
  _osc(ac, "sine", 75, out, t, 0.5, 0.58, 22);
  _noise(ac, "bandpass", 900, out, t + 0.05, 0.2, 0.3, 0.5);
}
function _sfxJet(ac, out, t) {
  // Passaggio di un jet: rombo che cresce, picco e si allontana (effetto Doppler)
  const dur = 3.4;
  const src = ac.createBufferSource();
  src.buffer = _nb(ac, dur);
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.45);
  f.frequency.exponentialRampToValueAtTime(260, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.55, t + dur * 0.45);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t);
  src.stop(t + dur + 0.01);
}
function _sfxNapalm(ac, out, t) {
  // Napalm: vampata sorda e crepitio
  _noise(ac, "lowpass", 380, out, t, 1.1, 0.6);
  _osc(ac, "sine", 60, out, t, 0.6, 0.4, 30);
  _noise(ac, "highpass", 2500, out, t + 0.1, 0.5, 0.12);
}
function _sfxDisarm(ac, out, t) {
  // Disinnesco: raschiate di attrezzi sul congegno, poi lo scatto metallico finale
  _noise(ac, "bandpass", 1600, out, t, 0.06, 0.18, 2.5);
  _noise(ac, "bandpass", 2100, out, t + 0.14, 0.05, 0.16, 2.5);
  _noise(ac, "bandpass", 1300, out, t + 0.27, 0.07, 0.2, 2.5);
  _osc(ac, "square", 1450, out, t + 0.48, 0.04, 0.12, 900);
  _osc(ac, "triangle", 2600, out, t + 0.5, 0.18, 0.1, 2400);
}
function _sfxHeal(ac, out, t) {
  [523, 659, 784].forEach((f, i) => {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.07);
    g.gain.linearRampToValueAtTime(0.16, t + i * 0.07 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.24);
    o.connect(g);
    g.connect(out);
    o.start(t + i * 0.07);
    o.stop(t + i * 0.07 + 0.26);
  });
}
function _sfxOverwatch(ac, out, t) {
  _osc(ac, "triangle", 660, out, t, 0.08, 0.18, 880);
}
function _sfxSpawn(ac, out, t) {
  _osc(ac, "sawtooth", 110, out, t, 0.32, 0.22, 80);
  _noise(ac, "lowpass", 250, out, t, 0.2, 0.15);
}
function _sfxTurnEnd(ac, out, t) {
  [440, 330].forEach((f, i) =>
    _osc(ac, "triangle", f, out, t + i * 0.13, 0.18, 0.14),
  );
}
function _sfxVictory(ac, out, t) {
  [523, 659, 784, 1047].forEach((f, i) =>
    _osc(ac, "square", f, out, t + i * 0.12, 0.28, 0.18),
  );
}
function _sfxDefeat(ac, out, t) {
  [440, 349, 294, 220].forEach((f, i) =>
    _osc(ac, "sawtooth", f, out, t + i * 0.16, 0.38, 0.16),
  );
}
function _sfxClick(ac, out, t) {
  _osc(ac, "triangle", 1100, out, t, 0.04, 0.12);
}
