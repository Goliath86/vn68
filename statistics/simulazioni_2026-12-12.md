# Giro di simulazioni — 2026-12-12

800 partite (`tools/sim/run.js`, 80 per configurazione, seed 1–80, squadra assault/sniper/engineer/medic, missione casuale).
Il bot è più debole e meno furtivo di un umano: le percentuali valgono come confronto, non come difficoltà reale. Rumore ±5–6 punti a 80 partite, ±10–11 sui singoli tipi di missione (20 partite).

## Per mappa

| Configurazione | Vittorie | Turni | Caduti | VC uccisi/totali | Prec. VC | Morti per emorragia |
|---|---|---|---|---|---|---|
| Giungla piccola | 54% | 14.7 | 2.44 | 5.5/14.6 | 89% | 14% |
| Giungla media | 33% | 18.8 | 3.19 | 6.0/23.5 | 85% | 11% |
| Giungla grande | 23% | 23.5 | 3.34 | 6.0/30.2 | 88% | 13% |
| Città piccola | 43% | 12.4 | 2.94 | 6.0/15.3 | 86% | 14% |
| Città media | 29% | 14.5 | 3.27 | 7.3/23.5 | 86% | 11% |
| Città grande | 14% | 17.7 | 3.66 | 7.6/29.5 | 86% | 11% |
| Giungla piccola notte | 48% | 14.9 | 2.64 | 4.7/14.6 | 86% | 9% |
| Città media notte | 25% | 14.4 | 3.45 | 6.7/23.5 | 83% | 13% |
| Rung Sat | 38% | 18.8 | 3.02 | 7.6/15.3 | 83% | 14% |
| Hue City | 38% | 14.8 | 3.05 | 7.3/16.2 | 87% | 15% |

## Per tipo di missione (mappe di giorno, 160 partite ciascuno)

| Missione | Vittorie | Caduti |
|---|---|---|
| Search & Destroy | 59% | 2.32 |
| Recupero pilota | 31% | 3.28 |
| Conquista obiettivo | 25% | 3.40 |
| Ricognizione | 20% | 3.46 |

## Casi estremi (20 partite ciascuno)

- Rung Sat Search & Destroy: **0%** (come a ottobre). `eliminateAll: true` con rinforzi ogni 5 turni: uccidere tutti non finisce mai. Hue (`minKills: 5`): 95%.
- Conquista obiettivo in città: 0–15% (Hue 5%, città grande 0%).
- Ricognizione su mappe medie/grandi: 0–10%.

### Correzione Rung Sat (stesso giorno)

A/B su 100 partite Search & Destroy, seed 1–100:

| Obiettivo | Vittorie | Turni | Caduti |
|---|---|---|---|
| `eliminateAll: true` (prima) | 0% (11% timeout) | 27.0 | 3.78 |
| `minKills: 5` | 93% | 13.4 | 1.02 |
| `minKills: 6` | 89% | 15.1 | 1.39 |
| `minKills: 7` | 80% | 16.7 | 1.71 |

Scelto `eliminateAll: false, minKills: 7` (in linea con Search & Destroy sulle mappe procedurali piccole, 75–85%). Verificato sul file reale: 80%.

## Rispetto a ottobre

- Emorragia: 11–15% dei caduti (era 31%): la correzione `BLEED_STOP_CHANCE` funziona.
- Notte: 4–6 punti sotto il giorno, entro il rumore: va bene.
- Recupero pilota: non più a 0% su M/L (10–25%).
- Precisione VC ancora ~86%, uguale a quella attesa dai dadi: l'IA spara solo con buone probabilità, quindi la copertura riduce quante volte spara, non quante volte sbaglia.
- La difficoltà sale ancora molto con la dimensione: i VC passano da ~15 a ~30, la squadra resta di 4.
- Mortaista ~1 colpo a partita, munizioni finite in 0–4% delle partite: nessun problema.
