# Changelog

## 1.4.0 — 13/12/2026

### Novità
- **Bengala illuminante**: nelle missioni notturne ogni soldato ha un bengala (1 uso, gittata 1–6, 1 AP). Si spara su un tile come una granata: il razzo sale, si accende e scende appeso al paracadute, illuminando i tile entro 3 caselle fino alla fine del turno VC. Verso un tile illuminato si vede come di giorno, senza penalità notturna, sia per i soldati sia per i VC: conviene illuminare i VC restando fuori dalla luce.
- **Notte con le luci**: il buio è più profondo, ma fuochi, incendi e bengala illuminano il terreno intorno e il loro bagliore si vede anche nella nebbia di guerra. Spari, esplosioni, napalm e mortaio accendono la zona per un attimo; i tiratori VC nascosti non fanno luce.
- **Nebbia di guerra sfumata**: bordi morbidi tra i tile visti e quelli non visti al posto dei quadrati.
- **Scossone della telecamera** con esplosioni, artiglieria, napalm e demolizioni, più forte vicino al centro dello schermo (disattivabile dalle Opzioni).
- **Fumo che resta**: dopo esplosioni, incendi spenti e tile distrutti un filo di fumo sale per qualche turno e si piega col vento.
- **Meteo**: sotto la pioggia battente lampi e tuoni; cerchi della pioggia su fiume, guado e palude.
- **Lucciole** di notte sulla palude e sulle rive.

### Bilanciamento
- **Mappe procedurali medie e grandi**: meno VC iniziali (+1 per taglia invece di +3), rinforzi sempre da 2 e più radi.
- **Ricognizione**: una zona è rilevata anche vedendola entro 3 caselle (campo mappa `reconSightRange`), non solo arrivandoci accanto; i VC non allertati pattugliano la loro zona invece di battere tutta la mappa.
- **Rung Sat, Cerca e distruggi**: si vince uccidendo 7 VC invece di tutti, rinforzi compresi.

### Audio
- Tuono dopo i lampi: file opzionale `assets/thunder.mp3`, altrimenti sintetizzato.

### Modding
- Campi arma `flare` (bengala: turni di luce, raggio in `aoe`) e `night` (arma solo nelle missioni notturne); suono `thunder`; campo mappa `reconSightRange`.

### Altro
- Campagna: costo delle dotazioni tradotto in inglese (RP).

## 1.3.0 — 08/12/2026

### Novità
- **Estrazione in elicottero**: quando la situazione precipita, un soldato può chiamare l'elicottero via radio (bottone 🚁 o tasto `E`, 1 AP, una volta per missione, con conferma). La zona d'atterraggio viene scelta a caso su terreno aperto, a 6–10 tile dalla squadra, ed è segnata da una H verde visibile anche nella nebbia. L'elicottero atterra dopo 2 turni e il rumore del rotore richiama i VC nel raggio di 8 tile. Chi entra nella LZ sale a bordo e lascia la mappa. Per partire si seleziona l'elicottero (sulla mappa o dalla sua scheda nella squadra) e si preme **Decolla**. La missione finisce in **pareggio** ("ESTRATTI"): né vinta né persa, e chi è rimasto a terra è disperso. Se nel frattempo la squadra completa l'obiettivo, resta una vittoria.
- **Campagna**: una missione chiusa con l'estrazione va ripetuta e non dà ricompensa; la pressione VC sale di 1. I dispersi finiscono nel muro dei caduti e costano 1 PR come i caduti.

### Audio
- Rotore dell'elicottero all'atterraggio e al decollo (`assets/helicopter.mp3`).

### Modding
- Costanti `EXTRACTION` modificabili per mappa con `tuning` (distanze della LZ, ritardo, rumore, costo; `"enabled": false` toglie l'opzione), regola di campagna `extractionPressure`, suono `helicopter`.

### Altro
- Statistiche di fine missione: dispersi ed estrazioni nello storico.
- Corretto: in Conquista Obiettivo, una vittoria ottenuta alla fine del turno del giocatore faceva partire comunque il turno dei VC.

## 1.2.0 — 01/11/2026

### Novità
- **Mortaista VC**: nuovo nemico fermo in postazione. A ogni turno tira un colpo di mortaio sui soldati visti da un VC qualsiasi, mai su chi è adiacente a un VC; il colpo è impreciso (quadrato 5×5 attorno al bersaglio) ed esplode lasciando un cratere. Si sente la partenza, la squadra grida "INCOMING!" e l'ombra del proiettile mostra dove cadrà. Se un soldato gli arriva a distanza di pistola lascia il mortaio e si difende con la Makarov. Compare su una mappa procedurale su due.
- **Resti dei caduti**: dove cade un soldato o un VC restano arma, copricapo, zaino o radio, una macchia scura e qualche bossolo; alla morte il copricapo vola via. Gocce di sangue dietro a chi ha l'emorragia, bende a terra dopo le cure.
- **Feriti gravi**: zoppicano e, da fermi, tengono la garza premuta sul fianco con l'arma abbassata.
- **Impatti dei proiettili**: i colpi mancati alzano schizzi, terra, foglie o schegge secondo il terreno su cui cadono; in giungla le fronde si muovono lungo la traiettoria.
- **Aree sulla mappa**: dalle Opzioni o dal bottone ▦ si sceglie quali aree evidenziare e quali scritte mostrare. Di default spenti campo visivo, cono visivo e gittata.

### Audio
- Partenza del colpo di mortaio e grido "INCOMING!": file opzionali `assets/mortar.mp3` e `assets/incoming.mp3`, altrimenti tonfo e fischio sintetizzati.

### Modding
- Ruolo VC `mortar`, classe `mortar_vc`, campo arma `mortar`, campo mappa `vcMortars` per piazzare mortaisti fissi; suoni `mortar` e `incoming`.

### Altro
- Statistiche di fine missione: colpi di mortaio VC e colpi deviati.

## 1.1.5 — 28/10/2026

### Novità
- **Click contestuale su desktop**: senza scegliere l'azione, un click su un tile raggiungibile muove il soldato e un click su un VC a tiro spara, con anteprima di percorso e costo. Il click destro annulla l'azione e ruota il soldato verso il punto.
- **Campo visivo**: contorno di ciò che vede davvero il soldato selezionato, velo sui tile visti solo dai compagni, linee "chi vede chi" passando col mouse su soldati e VC. Etichette colorate sui contorni della mappa.
- **Animazioni**: camminata dei soldati con girata morbida e velocità dei movimenti regolabile, rinculo allo sparo e sobbalzo del colpito, cambio di postura animato, gesti per lancio, radio, bende e lavori del geniere.
- **Terreno che reagisce ai passi**: schizzi nell'acqua, fronde che si muovono nella giungla, polvere sul resto.

### Audio
- Passi diversi per ogni tipo di terreno (guado, palude e altri), suono dell'overwatch e del fuoco soppressivo, stormo di uccelli.
## 1.1.0 — 25/10/2026

### Novità
- **Campagna / plotone**: plotone persistente di 8 soldati (4 schierati per operazione), ferite che tengono fuori dal servizio, caduti definitivi e muro dei caduti. Esperienza e gradi (Pvt → Sgt) con punti ferita e perk, punti requisizione per rimpiazzi, cure e dotazioni. Operazioni facili/normali/difficili con pressione VC crescente. Due campagne: *Delta '68* (fissa) e una procedurale generata dal seed.
- **Nuove pedine**: soldati disegnati visti dall'alto al posto dei ritratti, con aspetto per classe, postura, orientamento, ombra e caduta alla morte.
- **Animazioni dei soldati**: respiro, sguardi intorno, perlustrazione, controllo dell'arma e ricarica (disattivabili dalle Opzioni).
- **Menu desktop rinnovato**: voci a fisarmonica a sinistra, immagine con titolo e versione a destra, briefing in scheda. Su mobile resta il menu a passi.

### Audio
- Nuovi effetti: ricarica, cambio di postura, fumogeno, demolizioni, disinnesco trappole, corpo a corpo, rinforzi VC, jet e fiamme del napalm, vittoria e sconfitta.
- Ambiente urbano e passi sulle strade per Hue City e Città Ignota.

### Modding
- Campagne nelle mod (esempio in *nva_regulars*), `perks` e `soldierNames` in `config.json`.
- `unitImages` accetta un'immagine vista dall'alto o una per postura (`stand`/`crouch`/`prone`); campo `sound` dei terreni per passi diversi a seconda del terreno; `menuImage` per l'immagine del menu.

### Altro
- Rung Sat senza immagine di sfondo: ora usa il terreno disegnato dal gioco.
