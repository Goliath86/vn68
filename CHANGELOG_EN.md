# Changelog

## 1.4.0 — 2026-12-13

### New
- **Illumination flare**: on night missions every soldier carries a flare (1 use, range 1–6, 1 AP). It is fired at a tile like a grenade: the rocket climbs, ignites and drifts down under its parachute, lighting the tiles within 3 until the end of the VC turn. Looking at a lit tile works as in daylight, with no night penalty, for soldiers and VC alike: light up the VC while staying out of the light.
- **Night with lights**: the dark is deeper, but fires, burning tiles and flares light up the ground around them, and their glow shows through the fog of war. Gunshots, explosions, napalm and mortar rounds light the area for a moment; hidden VC shooters make no light.
- **Soft fog of war**: smooth edges between seen and unseen tiles instead of squares.
- **Camera shake** on explosions, artillery, napalm and demolitions, stronger near the centre of the screen (can be turned off in Options).
- **Lingering smoke**: after explosions, fires going out and destroyed tiles, a wisp of smoke rises for a few turns and bends with the wind.
- **Weather**: lightning and thunder in heavy rain; raindrop rings on rivers, fords and swamps.
- **Fireflies** over swamps and riverbanks at night.

### Balance
- **Medium and large procedural maps**: fewer starting VC (+1 per size instead of +3), reinforcements always 2 and less frequent.
- **Recon**: a zone is also scouted by seeing it within 3 tiles (map field `reconSightRange`), not only by reaching it; unalerted VC patrol their own area instead of sweeping the whole map.
- **Rung Sat, Search & Destroy**: won by killing 7 VC instead of all of them, reinforcements included.

### Audio
- Thunder after lightning: optional file `assets/thunder.mp3`, synthesized otherwise.

### Modding
- Weapon fields `flare` (flare: turns of light, radius in `aoe`) and `night` (weapon only on night missions); `thunder` sound; map field `reconSightRange`.

### Other
- Campaign: supply cost translated into English (RP).

## 1.3.0 — 2026-12-08

### New
- **Helicopter extraction**: when things go south, a soldier can radio for a helicopter (🚁 button or `E` key, 1 AP, once per mission, with confirmation). The landing zone is picked at random on open ground, 6–10 tiles from the squad, and marked with a green H that shows through the fog. The helicopter lands after 2 turns and the rotor noise draws in VC within 8 tiles. Soldiers who reach the LZ board and leave the map. To leave, select the helicopter (on the map or through its card in the squad list) and press **Lift off**. The mission ends in a **draw** ("EXTRACTED"): neither won nor lost, and anyone left on the ground is missing. If the squad completes the objective in the meantime, it is still a victory.
- **Campaign**: a mission ended by extraction must be replayed and gives no reward; VC pressure rises by 1. The missing go on the wall of the fallen and cost 1 RP each, like the fallen.

### Audio
- Helicopter rotor on landing and lift-off (`assets/helicopter.mp3`).

### Modding
- `EXTRACTION` constants can be changed per map with `tuning` (LZ distances, delay, noise, cost; `"enabled": false` removes the option), campaign rule `extractionPressure`, `helicopter` sound.

### Other
- End-of-mission stats: missing soldiers, and extractions in the history.
- Fixed: in Capture Objective, a victory reached at the end of the player turn still started the VC turn.

## 1.2.0 — 2026-11-01

### New
- **VC mortarman**: a new enemy that stays in position. Every turn it fires a mortar round at soldiers seen by any VC, never at one adjacent to a VC; the round is inaccurate (5×5 square around the target) and explodes leaving a crater. You hear the launch, the squad shouts "INCOMING!" and the round's shadow shows where it will land. If a soldier gets within pistol range it leaves the mortar and fights back with its Makarov. It appears on one procedural map in two.
- **Remains of the fallen**: where a soldier or a VC falls, the weapon, headgear, pack or radio, a dark stain and a few spent casings stay behind; on death the headgear flies off. Blood drops behind bleeding soldiers, bandages left on the ground after treatment.
- **Badly wounded soldiers**: they limp and, when standing still, keep a gauze pressed to their side with the weapon lowered.
- **Bullet impacts**: missed shots kick up splashes, dirt, leaves or chips depending on the terrain they hit; in the jungle the foliage moves along the shot.
- **Map overlays**: from Options or the ▦ button you choose which areas to highlight and which labels to show. Field of view, vision cone and range are off by default.

### Audio
- Mortar round launch and "INCOMING!" shout: optional `assets/mortar.mp3` and `assets/incoming.mp3` files, otherwise a synthesized thump and whistle.

### Modding
- VC role `mortar`, class `mortar_vc`, weapon field `mortar`, map field `vcMortars` to place fixed mortarmen; `mortar` and `incoming` sounds.

### Other
- End-of-mission stats: VC mortar rounds and rounds off target.

## 1.1.5 — 2026-10-28

### New
- **Contextual click on desktop**: without picking an action, clicking a reachable tile moves the soldier and clicking a VC in range fires, with a path and cost preview. Right-click cancels the action and turns the soldier toward the spot.
- **Field of view**: outline of what the selected soldier actually sees, a veil on tiles seen only by squadmates, "who sees whom" lines when hovering soldiers and VC. Colored labels on map outlines.
- **Animations**: soldier walking with smooth turning and adjustable movement speed, recoil when firing and flinch when hit, animated stance changes, gestures for throwing, radio, bandaging and engineer work.
- **Terrain that reacts to footsteps**: splashes in water, rustling foliage in the jungle, dust elsewhere.

### Audio
- Different footsteps for each terrain type (ford, swamp and more), overwatch and suppressive fire sound, bird flocks.
## 1.1.0 — 2026-10-25

### New
- **Campaign / platoon**: a persistent platoon of 8 soldiers (4 deployed per operation), wounds that keep soldiers out of action, permanent deaths and a memorial wall. Experience and ranks (Pvt → Sgt) with hit points and perks, requisition points for replacements, treatment and equipment. Easy/normal/hard operations with rising VC pressure. Two campaigns: *Delta '68* (fixed) and a procedural one generated from a seed.
- **New pieces**: top-down soldiers drawn by the game replace the portraits, with per-class look, stance, facing, shadow and a fall on death.
- **Soldier animations**: breathing, looking around, scanning, checking the weapon and reloading (can be turned off in Options).
- **Redesigned desktop menu**: accordion entries on the left, picture with title and version on the right, briefing in a tab. Mobile keeps the step-by-step menu.

### Audio
- New effects: reload, stance change, smoke grenade, demolitions, trap disarming, melee, VC reinforcements, napalm jet and flames, victory and defeat.
- Urban ambience and street footsteps for Hue City and Uncharted City.

### Modding
- Campaigns in mods (example in *nva_regulars*), `perks` and `soldierNames` in `config.json`.
- `unitImages` accepts one top-down picture or one per stance (`stand`/`crouch`/`prone`); terrain `sound` field for different footsteps per terrain; `menuImage` for the menu picture.

### Other
- Rung Sat no longer has a background picture: it now uses the terrain drawn by the game.
