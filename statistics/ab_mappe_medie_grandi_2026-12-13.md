# A/B mappe medie e grandi — 2026-12-13

Seguito di `simulazioni_2026-12-12.md`. 60 partite per variante (seed 1–60, missione a rotazione, 15 per tipo), squadra assault/sniper/engineer/medic. Rumore ±6 punti sul totale, ±12 sul singolo tipo di missione.

Varianti (applicate al mapData generato):
- `vc-`: VC iniziali −2 per step (media −2, grande −4)
- `rein-`: rinforzi sempre 2 per ondata e ogni 5+2·step turni (giungla) / 4+2·step (città)
- `vc-rein-`: le due insieme
- `noflank`: aggiramento VC spento (`VC_TACTICS.flankMinGroup=99`)

## Vittorie

| Mappa | base | vc- | rein- | vc-rein- | noflank |
|---|---|---|---|---|---|
| Giungla media | 35% | 32% | 35% | 33% | 28% |
| Giungla grande | 18% | 30% | 18% | **35%** | 25% |
| Città media | 33% | 22% | 33% | 38% | 32% |
| Città grande | 13% | 13% | 18% | **27%** | 18% |

## Per tipo di missione (base, 15 partite ciascuno)

| Mappa | Ricognizione | S&D | Pilota | Conquista |
|---|---|---|---|---|
| Giungla media | 7% | 73% | 20% | 40% |
| Giungla grande | 0% | 40% | 7% | 27% |
| Città media | 7% | 80% | 33% | 13% |
| Città grande | 0% | 40% | 13% | 0% |

Ricognizione resta 0–20% e conquista in città 0–13% con qualunque variante.

## Ricognizione "a vista" (40 partite, solo ricognizione)

Punto esplorato se un soldato lo vede entro 3 caselle invece di arrivarci adiacente:
giungla M 5→8%, G 0→0%, città M 3→8%, G 10→13%. Nessun effetto: la squadra muore prima (3.8–4.0 caduti a partita).

## Applicato: crescita VC più dolce (`mapGen.js`)

VC iniziali `+step` invece di `+3·step`, rinforzi sempre 2 ogni `5+2·step` (giungla) / `4+2·step` (città) turni: è la variante `vc-rein-` qui sopra.

## Ricognizione e conquista sul codice nuovo (40 partite per variante)

Varianti: `patrol` = in ricognizione i VC non allertati vagano entro ±4 caselle come in S&D invece di puntare caselle casuali della mappa; `2of3` = tolto il punto più lontano dalla partenza; `alarm` = rinforzi solo se c'è già un VC allertato; `adj` = la conquista conta anche con un soldato adiacente; `hold1` = `holdTurns: 1`.

| Ricognizione | base | patrol | 2of3 | alarm | patrol+2of3 |
|---|---|---|---|---|---|
| Giungla media | 13% | 33% | 38% | 13% | 55% |
| Giungla grande | 23% | 35% | 50% | 23% | 75% |
| Città media | 23% | 35% | 68% | 23% | 78% |
| Città grande | 20% | 43% | 73% | 20% | 88% |

| Conquista | base | adj | hold1 |
|---|---|---|---|
| Giungla media | 53% | 65% | 65% |
| Giungla grande | 48% | 63% | 58% |
| Città media | 18% | 18% | 23% |
| Città grande | 23% | 25% | 25% |

- `alarm` identico alla base: quando arrivano i rinforzi c'è sempre già un VC allertato.
- La conquista in città non migliora con regole più facili sull'obiettivo: il problema è arrivarci (cittadella, tutti i VC di pattuglia convergono sull'obiettivo).

## Verifica sul codice (ricognizione, 40 partite)

Pattuglie locali in ricognizione per tutte le mappe, 2 punti su 3 sulla mappa grande:

| Mappa | Piccola | Media | Grande |
|---|---|---|---|
| Giungla | 23% | 33% | 75% |
| Città | 18% | 35% | 88% |

Rung Sat 48%, Hue City 13%. Con 2 punti la grande diventa più facile della piccola.

Il commit dei 2 punti su 3 (3dab970) è stato annullato (57026f6).

## Ricognizione sulla mappa piccola (60 partite, codice con pattuglie locali)

| Variante | Giungla | Città |
|---|---|---|
| base | 25% | 28% |
| `see3`: punto esplorato se un soldato lo vede entro 3 caselle | 35% | 40% |
| `raggio2`: basta arrivare entro 2 caselle | 33% | 33% |
| `vc-2`: 2 VC iniziali in meno | 37% | 38% |
| `rein+2`: rinforzi 2 turni più radi | 42% | 33% |
| `noamb`: nessuna imboscata | 27% | 28% |
| `2of3` | 47% | 70% |
| `see3` + `vc-2` | 47% | 55% |
| `see3` + `rein+2` | 53% | 45% |

`see3` su tutte le dimensioni (60 partite):

| | Piccola | Media | Grande |
|---|---|---|---|
| Giungla base → see3 | 25 → 35% | 32 → 40% | 32 → 53% |
| Città base → see3 | 28 → 40% | 30 → 28% | 48 → 57% |

La grande resta la più facile in ricognizione anche senza 2 punti su 3 (VC più radi per casella dopo c6d3a3c).

### Applicato: ricognizione a vista entro 3 caselle

`game.js:scoutReconPoints` (dopo movimento, rotazione e a fine turno), campo mappa `reconSightRange` (0 nella lezione 4 del tutorial). Verifica sul codice, ricognizione:

| | Piccola | Media | Grande |
|---|---|---|---|
| Giungla (60) | 37% | 40% | 53% |
| Città (60) | 40% | 28% | 57% |

Rung Sat 58% (era 48%), Hue City 35% (era 13%), 40 partite.

## Conclusioni

- Media: il numero di VC non è la causa (nessuna variante si stacca dal rumore).
- Grande: solo ridurre insieme VC iniziali e rinforzi raddoppia le vittorie (18→35%, 13→27%).
- L'aggiramento non c'entra.
- Il crollo è concentrato in ricognizione (VC che pattugliano punti casuali su tutta la mappa, tre punti lontani) e conquista in città; S&D e pilota reggono.
- Le sconfitte sono per logoramento: danno VC ~35–40 a partita in tutte le varianti, le partite più lunghe lo accumulano.
