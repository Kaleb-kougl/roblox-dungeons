# The Mage: plan

A third playable character, the **Mage**. **FIRE** holds a stream of **slow homing missiles** that burst in a small
splash. **ALT** casts **Flame Nova**, a ring around the Mage on a cooldown that erases enemy bullets in reach, burns the
enemies it touches and counts as her guard: it parries, braces, and drives Riposte and Mirror Cloak. The Mage has the
Knight's roll and half a heart fewer than the Knight (1 1/2 hearts). She is a Silver unlock at 1,200, picked on the
character screen like the Archer. Bow items are never dealt to her.

Work it task by task, like `PLAN.md`; each task ends with a **Verify**.

This is **gameplay** (a new weapon, one new trait row, the draft pools, the guard-side builds learning a second
source) plus a third card on the character screen, a wallet catalogue row, art and audio. It rides the path
docs/ARCHER.md built: a character is a **loadout** (one weapon set; set 1 empty) and a **traits** record, both from the
run config; the sim never learns a character id. M1 (`KALEB_VALE_MVP_PARAMS`, the `game` world), every golden fixture,
the tutorial and **every Knight and Archer replay** keep their hashes (MGD12). The Mage's own runs are new.
`DAILY.ruleset` bumps once (MGD10).

## Status (2026-11-30)

Building on branch `mage` from `continue-silver-topup` @ `8f4a5657` (Roblox Dungeons; the owner asked to implement,
2026-11-30). The owner answered every design call the same day (below) and gave the art (`6Mage`, measured in "Mage
art"). Open call 1 (the spells' colour) was not answered before the build started: the build takes its recommended
default, **arcane blue** (MGD14), which is a string and colour-role change to reverse.

## Owner answers (2026-11-30)

1. **The kit:** FIRE fires slow homing missiles; ALT casts Flame Nova, a cooldown ring that erases nearby bullets and
   burns what it touches.
2. **The defence:** the Knight's roll (no roll trait) and fewer hearts. The Nova is her answer to bullets.
3. **The art:** SmallScaleInt's paid pack, its **`6Mage`** (the owner connected `Downloads/2D HD Character pack 1
   V1.2/6Mage` and `.../Spritesheets/Shadowless/6Mage`, 2026-11-30): the Knight's and the Archer's pack.
4. **Splash:** yes, a small one.
5. **The unlock:** 1,200 Silver (tier 6).
6. **The guard-side items:** Riposte (with its duos) and Mirror Cloak work off the Nova.
7. **The Nova:** radius 2.4, damage 3, cooldown 4 s; it feeds the parry feed and braces.

## What the code gives us (read on `continue-silver-topup` @ `8f4a5657`)

Paths under `src/shared/` unless noted.

| Fact | Where | Consequence |
|---|---|---|
| A character is `{ id, visualId, loadout, traits }` in `CHARACTERS` (append only); `CharacterId` is `"knight" \| "archer"`; `STARTER_CHARACTERS` = Knight; Knight hearts delta -2, Archer -3 with roll 140 % / i-frames 125 % | `characters/characters.ts` | The Mage is a third row: `"mage"`, one weapon, the Knight's roll, `heartsMaxDelta` -3 (MGD3) |
| **Weapon indices are the position among registered ids in code-unit order** (`registry.ts`, `compareIds`): today `weapon.bow` 0, `weapon.sword` 1, `weapon.test` 2, `weapon.test.melee` 3. The index is hashed (`writeWeaponsHash`) and is a player bullet's payload `source` - 1 | `sim/combat/weapons/registry.ts`, `weapons.ts` | **`weapon.staff` would sort between bow and sword and move the sword's index in every hash, golden fixtures included.** The id must sort last: **`weapon.wand`** (index 4; MGD2). A spec pins the four existing indices |
| A weapon is a `WeaponDef` (data, `trigger` hold / press / custom, `fire`, optional `step`, `moveMultiplier`, `spacing`); scratch `slot.v` has 8 slots, hashed with the slot | `weapons/types.ts` | The wand is one def file `defs/wand.ts`; the Nova's cooldown lives in a scratch slot: **no new hash group, no new `SimConfig` field** |
| **Homing exists:** Soul Swarm's steering turns live shards toward the nearest living enemy within range, `v' = \|v\| x normalize(v/\|v\| + TURN x d)`, sqrt only, `BulletSimulation.setVelocity`, at most atan(`SOUL_SWARM_TURN` 0.25) a tick | `sim/builds/evolutions.ts` (`steerVisit`), `builds/effectsData.ts` | The missiles reuse that rule through a shared helper (MG2). The refactor must keep Soul Swarm's replays identical |
| **Novas exist:** Overflowing (Deep Flask III) and Bulwark (Warding III) fire `sweepArc` around the player, full circle (`NOVA_HALF_ANGLE_COS`), enemy bullets only, goo erased quietly, `STRIKE` not erased, no erase sink (no parry feed), no guard points | `sim/builds/evolutions.ts`, `sim/combat/weapons/melee.ts` | Flame Nova is the same sweep with damage, fired by the wand on ALT, and unlike the builds novas it feeds the parry feed and the braces (owner answer 7) |
| The sword's guard reach is 1.9; its erases go to the guard's erase sink (`ScoreEvents.guardX / guardZ`: parry sparks, PARRY!, the contribution's parries), to `buildsOnGuardCancels` (braces) and to `buildsOnRiposteGuard` (Riposte's `riposteCount`, Thunder Guard's sparks, Stillwater, Rebuke's mark); Mirror Cloak reflects through `sweepArc`'s `reflectSource` | `weapons/defs/sword.ts`, `builds/hooks.ts`, `builds/riposte.ts` | The Nova calls the same three hooks as a one-tick guard (MG3 / MG4); Mirror Cloak comes nearly free because the Nova is a `sweepArc` |
| Weapon tags: `BoonDef.requires` / `RelicDef.requires` (one weapon id): Piercing Arrows, Ballista (bow), Riposte, Mirror Cloak (sword). 20 boons, 20 duos, 4 relics | `sim/progression/progressionData.ts`, `eligibility.ts` | `requires` becomes a list read as **any of** (MGD8): Riposte and Mirror Cloak `[sword, wand]`. **Mage pool: 18 boons (11 of 12 classic), 16 duos, 4 relics** (MG1 recounts). Knight's and Archer's pools unchanged |
| Items wired into a weapon's own file: Swift Strikes' evolution Flurry (sword crescent / bow arrows in threes, `buildsFlurryArrow`), Storm Blade (finisher / every 5th arrow hit), Full Heart (finisher / charged arrow beam), Bastion's full-ring guard | `builds/hooks.ts`, `duos.ts`, `fullHeart.ts`, `weapons/defs/*.ts` | Each needs a wand version (MG4) or it is a dead card for the Mage |
| The heavy hit is recognised by speed (`isHeavyArrow`) or the `finisher` flag: Shieldwall's guard break (`shield.ts`), the secret wall's `HEAVY` opener (`secrets/open.ts`) | `sim/combat/shield.ts`, `sim/secrets/open.ts` | The Nova is the Mage's heavy hit: it breaks a Shieldwall guard in reach and opens a crack in reach (MG3). Missiles knock |
| A new burst shape needs an arc-table row (`combat/arcTablePort.ts` for port-only shapes) | CLAUDE.md | Flurry's missiles in threes is a new shape (MG4) |
| The prediction mirror looks up the sword's and bow's indices and mirrors their motion | `lockstep/predictMotion.ts` | The wand never slows the walk; the mirror must still know it (MG5) |
| `BulletKind` 14-15 are free; player bullets are `PLAYER` told apart by `source` | `combat/patterns.ts` | Missiles stay `PLAYER` with the wand's source: no new kind |
| The theme reserves `class.pyromancer` (placeholder colour `#d9784a`, name "Pyromancer") | `theme/contract/ids.ts`, `packs/placeholder/manifest.ts` | The Mage draws as `class.pyromancer` (MGD1); only its `.name` changes |
| The Knight (`class.vanguard`, free edition sheets) and the Archer (`class.ranger`, paid edition `2Archer`, `naming: "smallscale"`, AR12) are both SmallScaleInt's "HD Character Pack 1". (The Dungeon TD fork reskinned its Archer with KayKit's Ranger; Roblox Dungeons did not.) | `art/atlases.json`, `THIRD_PARTY_NOTICES.md` | `6Mage` is the same pack and format: the Mage matches both (MGD13) |
| The character screen lays cards in a row: 232 wide, 12 apart (`CHARACTER_VIEW`); compact (landscape phone) keeps 232 | `view/menu/character.ts` | **Three cards are 720 wide: more than the 693 x 320 phone.** MG7 refits the compact row and the portrait column |
| The Silver ladder puts "the next character" at tier 6 (1,200); catalogue rows `characterUnlockId(id)` with `character` | docs/SILVER.md, `wallet/catalog.ts` | `character.mage` at tier 6 (owner answer 5) |
| Cosmetics: dye sheets per character (`dye.knight` plate, `dye.archer` leathers: 8 colours, tiers 2-6, + Prismatic) | docs/COSMETICS.md | `dye.mage` (the robe) the same way (MG11) |
| `DAILY.ruleset` 26 | docs/FACTS.md | 26 -> 27 once (MGD10) |

## Player experience

1. **The character screen** shows three cards: Knight, Archer, Mage. The Mage's card is locked until bought (`Unlock
   1,200`, the Silver top-up's `Get N Silver` as for the Archer). Her lines: "Wand: slow missiles that seek their
   target and burst." / "Flame Nova clears the bullets around you."
2. **Her run.** She holds FIRE and her missiles drift out, curve onto the nearest enemy and burst, singeing whatever
   stands beside it. She can keep moving and dodging instead of aiming, but a missile is slow, so a fast enemy or one
   round a corner is hard to reach. When a volley closes in she casts the Nova: a ring of fire bursts around her,
   erases the bullets in it, burns adjacent enemies and breaks a Shieldwall's guard. Then she waits four seconds for
   it, with only the roll as cover.
3. **What she is dealt.** Never Piercing Arrows or Ballista, or their duos. Riposte answers a Nova with its counter-wave;
   Mirror Cloak throws the Nova's erased bullets back; Swift Strikes evolves into missiles in threes; Storm Blade
   sparks every 5th missile hit; Full Heart's beam fires from the Nova.
4. **Co-op.** Any mix, duplicates allowed. Her Nova clears bullets around her only: a Mage stands beside a teammate to
   cover them.
5. **Boards** show her icon; the Daily is played as any character.

## Design

### The character (`shared/characters`)

```
CharacterId = "knight" | "archer" | "mage"
{ id: "mage", visualId: "class.pyromancer", loadout: [WAND_WEAPON_ID],
  traits: { ...NEUTRAL_TRAITS, heartsMaxDelta: MAGE_HEARTS_MAX_DELTA } }   // -3: 1 1/2 hearts
```

`WAND_WEAPON_ID` = `"weapon.wand"` beside `SWORD_WEAPON_ID` / `BOW_WEAPON_ID` (`weapons/loadout.ts`).
`DEFAULT_LOADOUT` is unchanged (sword + bow): M1 never carries the wand.

### The wand (`sim/combat/weapons/defs/wand.ts`, new)

```
FIRE held  a missile every missileTicks (the first on the press tick), launched along the facing at missileSpeed,
           steering toward the nearest living enemy within missileSeekRange of it (the Soul Swarm rule, missileTurn a
           tick); no pierce; it expires after missileLife. On an enemy hit it deals `damage` to that enemy and bursts:
           every OTHER living enemy within splashRadius of the hit point takes splashDamage. A wall or a piece consumes
           it without a burst.
ALT press  Flame Nova when V_NOVA_CD is 0: sweepArc around the player, full circle, radius novaRadius: every enemy in
           it takes novaDamage; enemy bullets in it are erased by the guard's rules (goo quietly, STRIKE not, HOOK a
           parry), through the guard's erase sink, brace hook and Riposte hook as a one-tick guard;
           V_NOVA_CD = novaCooldownTicks. Never while rolling or dead (the generic gate).
```

Scratch (`slot.v`): `WAND_V_NOVA_CD` ticks until the Nova is ready (counted down in `step`), `WAND_V_NOVA_TICK` the
tick after the last Nova (render flash, like the bow's `V_HEAVY_TICK`), `WAND_V_HITS` missile hits (Storm Blade's count).

`WAND_DATA` (owner answers 4 and 7; the rest defaults that MG12 measures; ticks at 60 Hz):

| Field | Value | Compare |
|---|---|---|
| `missileTicks` (= `cooldownTicks`) | 24 (2.5 a second) | bow stream 12 |
| `damage` | 2 (5 dps on one target) | bow stream 1 (5 dps) |
| `splashRadius` / `splashDamage` | 0.6 tiles, 1 (half) | |
| `missileSpeed` / `missileLife` | 9 units/s, 1.4 s (12.6 tiles of path) | stream arrow 16, 0.75 s (12 tiles) |
| `missileTurn` | 0.25 (Soul Swarm's) | |
| `missileSeekRange` | 7 tiles from the missile | Soul Swarm's range |
| `novaRadius` | 2.4 tiles (answer 7) | guard reach 1.9 |
| `novaDamage` | 3 per enemy (answer 7) | heavy arrow 5 |
| `novaCooldownTicks` | 240, 4 s (answer 7) | |
| `moveMultiplier` | 1 (never slowed) | bow charge 0.5 |

**Homing.** The steering moves out of `evolutions.ts` into one shared helper (`combat/steer.ts`, `steerToward(ctx, i,
pos, turn, range2, exclude)`). Soul Swarm calls it with its own constants; the missiles call it in a **new phase that
runs only for wand-source bullets**, placed in `stepCombat` right after the player bullet walk. A run without a wand
has no such bullet, so every existing replay steps exactly as before (asserted, MG2).

**Splash.** The player bullet walk reports a wand missile's hit point; the burst runs after the walk, in the hit
order, over the actors in index order, never the struck enemy. MG0 looks for an existing area-damage helper (Volatile's,
Supernova's, Powder Keg's) to reuse; the burst has no bullet of its own, erases nothing and does not count as a heavy
hit. Kills from it are the missile's (on-kill builds proc at the same generation).

### Flame Nova's rules (MG3)

| Against | Rule | Precedent |
|---|---|---|
| Enemy bullets in reach | Erased; goo quietly; `STRIKE` not erased; a `HOOK` erased as a parry | the guard |
| The parry feed | **Fed** through the guard's erase sink (sparks, PARRY! flash, the contribution's parries) (answer 7) | the guard (builds novas skip it) |
| Braces | **A brace source** through `buildsOnGuardCancels`: 8+ bullets erased by one Nova is a brace (Bastion, Citadel, Stone Heart) (answer 7) | the guard |
| Riposte and its duos | Through `buildsOnRiposteGuard` as a guard that starts and ends on the cast tick (answer 6; MG4) | the guard |
| Mirror Cloak | Erased bullets come back as player bullets (`sweepArc`'s `reflectSource`) (answer 6) | the guard |
| Shieldwall (`bulwark`) | In reach, breaks its guard (`shieldStopsMelee(..., finisher = true)`) | the finisher, heavy arrow, Siege slam |
| Jackal lunge | In reach, stops it as a parry | the sword guard |
| Secret wall crack | A crack cell in reach opens (`HEAVY`); a missile knocks | the finisher / heavy arrow |
| Breakables | In reach break, paying Silver and drops as any break | Wrecker's smash |
| Mender beam | Any hit cuts it (a missile does too) | |
| Goldling's barrel | Broken by the Nova like any player break | |

### Who gets what

**K** Knight, **A** Archer, **M** Mage. Only what changes from docs/ARCHER.md is listed.

| Item | Characters | How it works for the Mage |
|---|---|---|
| Piercing Arrows, Ballista and their duos (Fire Arrows, Conductor, Skewer, Dragon Bolt) | A | not dealt (tag `[bow]`) |
| Riposte (Counterstrike) | K, **M** | tag `[sword, wand]`: the Nova's erases fill `riposteCount` and the counter-wave (Counterstrike's ring and returns) goes out after the cast |
| Thunder Guard (Riposte + Chain Spark) | K, **M** | every bullet a Nova erases queues a spark |
| Stillwater (Composure + Riposte) | K, **M** | a Nova that erases at least one bullet counts as the guard tick that restores (MG0 reads its window) |
| Rebuke (Bastion + Riposte) | K, **M** | a Nova or roll brace marks the next counter-wave |
| Mirror Cloak (relic) | K, **M** | tag `[sword, wand]`: the Nova's erased bullets reflect |
| Swift Strikes | all | scales `missileTicks` (not the Nova's cooldown). **Flurry**: missiles in threes (a new arc-table shape) |
| Storm Blade | all | every 5th missile hit sparks (`WAND_V_HITS`) |
| Full Heart | all | at full hearts a Nova also fires Full Heart's beam along the facing |
| Bastion | all | +1 pip; Nova and roll braces (no full-ring guard: the Nova already is one) |
| Citadel, Stone Heart | all | any brace, the Nova included |
| Ember Wake | all | fires from the slot in hand |
| Everything weapon-free | all | unchanged |

Text overrides `<key>.mage` (docs/ARCHER.md AR10's lookup; placeholder wording for the owner):

| Key | Mage |
|---|---|
| `boon.swiftStrikes.evo.desc.mage` | 40% faster; missiles fly in threes |
| `boon.bastion.desc.mage` | +1 armor pip; a Nova or roll through 8 bullets: +1 pip |
| `boon.riposte.desc.mage` | Bullets your Nova erases return as a counter-wave |
| `boon.riposte.evo.desc.mage` | The Nova's counter-wave is a full ring |
| `duo.stormBlade.desc.mage` | Every 5th missile hit sparks |
| `duo.fullHeart.desc.mage` | At full hearts, the Nova fires a beam |
| `duo.citadel.desc.mage` | Every Nova or roll through 8 bullets restores a pip |
| `duo.thunderGuard.desc.mage` | Every bullet your Nova erases sparks |
| `duo.stillwater.desc.mage`, `duo.rebuke.desc.mage` | MG0 reads the base lines; the Mage's say "Nova" for "guard" |
| `relic.mirrorCloak.desc.mage` | Bullets your Nova erases fly back |

MG10's text pass (`l10n/context.json`) checks the exact base keys; any override with no base key is dropped.

### Run configs, server, wallet

- `WorldBuildOptions.characters` already carries any `CharacterId`; `withCharacters` needs no change beyond the new row.
- `StartRunRequest.characterId`, `Lobby.characters`, `RunSession.characters`, `PartyRunStart.characters`, leaderboard
  `classId`: no change but the union. MG0 lists every place that names the Archer by id (the lock row's text, wallet
  config examples, the Silver top-up's card).
- Wallet: catalogue row `character.mage` (kind `unlock`, tier 6, `character: "mage"`); `ownsCharacter` refuses her until
  bought (`locked_character` / `lockedCharacter`, as for the Archer).
- Analytics: `RunDuration` field01 and `RunRecap` field03 take a third character; the catalogue's combinations are
  recounted against the 8,000 budget (`analyticsCatalog.spec`). `Purchase` (docs/SHOP_ANALYTICS.md) item
  `character.mage`.

### View, audio, input

- **Character screen**: three cards. The compact row (693 x 320 phone) fits three narrower cards or previews (MG7 picks
  by fit spec); the portrait column fits three on the shortest portrait phone, or scrolls with the focused card in view.
- **Weapon panel**: the wand's slot with the Nova's cooldown as a sweep on the ALT glyph. Touch: the ALT button reads
  "Nova" for the Mage with the same sweep; pad and keyboard glyphs unchanged.
- **Colour (open call 1).** Her sprite's spell effects are baked in cyan and blue; the missiles, the burst and the Nova
  match whatever the call decides (blue, or her effects recoloured to fire). The names below say "Flame"; with blue they
  become "Arcane".
- **Projectiles** (docs/PROJECTILE_ART.md): missiles drawn with the Player Bullets pack (the Hyper flame for fire, a
  bolt recoloured blue for arcane, as PA recoloured the enemy chevrons), oriented along their velocity. The splash is a small burst flash (the existing `fx.bullet.hit`, scaled to `splashRadius`, unless it
  reads too small).
- **Nova FX**: a ring sprite expanding to `novaRadius` in 0.2 s and a short scorch, original greyscale pixel art tinted
  by a role (docs/HAZARD_ART.md's method), or a Ninja Adventure FX sheet if one reads right; its colour role per open
  call 1.
- **Audio**: missile cast, missile burst, Nova burst; the Nova ready again (a soft tick). From the Ninja Adventure
  Audio set first.
- **Haptics**: the Nova is a parry-weight thump on your own cast.
- **Local prediction**: your Nova's ring and sound play from the merged state, as the guard's do; MG5 checks what the
  guard does under prediction and matches it.

### Mage art (owner answer 3; measured 2026-11-30)

**Source.** SmallScaleInt's "2D HD Character pack 1" V1.2, paid edition (the Archer's original pack, already under the
Standard Commercial License in `THIRD_PARTY_NOTICES.md`), folder **`6Mage`**: individual sprites with the shadow baked
in, `<Anim>/<facing>/<Anim>_<angle>_<2 f + 1, 3 digits>.png` (the `smallscale` naming AR12 added), facings `E NE N NW
W SW S SE` at angles 0..315, **128 x 128, RGBA**. 30 animations, 3,832 files. The shadowless sheets
(`Spritesheets/Shadowless/6Mage/<Anim>_Shadowless.png`, 1920 x 1024 = 15 x 8 cells of 128) are not needed: the game's
other SmallScaleInt sets use the baked shadow.

**What she looks like.** A bald figure in a dark, almost black robe; every attack carries **baked-in magic effects in
cyan and blue**: glowing hands, a swirl, a white flash at the release. Idle S frame 0: body (alpha > 240) 51 px tall
(the Knight 57, SmallScaleInt's old Archer 52). Union box over every frame: x 10..124, y 9..125 (114 x 116, the effects
reach the cell's edge), so one animation is one 912 x 928 atlas of 8 x 8 cells.

**Irregular folders** (counted per facing, all 8 facings alike):

| Animation | Frames | Note |
|---|---|---|
| 26 of 30 | 15 (files 001..029) | the regular grid |
| `QuickShot` | 14 (001..027) | one short |
| `TakeDamage` | 18 (001..035) | three long |
| `Run` | 15 + 15 | **two sets**: `Run_<angle>_*` (dated 2024-04) and `Run_<letter>_*` (2026-04, the V1.2 re-export: same first frame, differs by about 8,000 pixels a frame from frame 1 on). The pipeline's naming reads the angle set; MG10 compares them at 2x by eye and takes the letter set if it is the fix (a copy step renames it into the angle naming in `art/vendor/smallscale-mage/`) |
| `StrafeRight` | 12 + 15 | the same two sets (unused) |

**Proposed mapping** (from a contact sheet of every animation facing S; MG10 checks all 8 facings by eye at 2x):

| Animation | Source | Kept frames | Why |
|---|---|---|---|
| `idle` | Idle | 8 of 15, the Knight's loop spacing | a calm staff-less stance |
| `run` | Run (the set MG10 picks) | 8 of 15 | |
| `roll` | Rolling | 0 2 .. 14, stretched over the roll's 21 ticks | a forward dive and back up; FrontFlip is a showy flip with a long shadow, rejected |
| `hit` | TakeDamage | 8 of 18 | a small flinch |
| `death` | Die | 0 2 .. 14, holds the last | falls flat |
| `attack.1` (a missile) | Attack1, the throw: kept frames over its wind-up (orb in the hand, 1-4) and release (5-8) | 8 | one throw per missile's 24 ticks; walking at run speed plays `run` instead (the Archer's `streamYieldsToRun`): the glow on every missile would be noisy, and she kites |
| `attack.2` (the Nova) | Attack3: arms in (1-7), the **burst with a white flash at 8**, arms spread wide (9-11), settle (12-14) | 8, release mark on the flash | the one that reads as a ring going out; Special1 (particles round the feet at 7-8) is the alternative |

Rejected: QuickShot (one glowing cast of 14 frames, the glow nearly every frame), CastSpell and Special2 (an overhead
swirl: a channel, not a burst), AttackRun (a lunge-throw), Attack2 (a two-handed throw: Attack1's twin).

**Built like AR12:** a set `class.pyromancer` (`frames` source, `naming: "smallscale"`, `pixelsPerTileFrom:
"class.vanguard"`, the knight's pivot cut on the lit body, `noiseAlpha` 0, the 1 px outline sheets with
`clipAtCellEdge`), `node scripts/art/build-atlases.js --lock --only class.pyromancer` then `--only class.pyromancer`;
`SPRITE_ANIM_MARKS.mage` for the throw's and the Nova's release frames; `THIRD_PARTY_NOTICES.md`'s paid-edition entry
and the Credits line gain the Mage ("Knight, Archer, Mage"). Raw files to gitignored `art/vendor/smallscale-mage/`.
Upload: 7 sheets, 7 outlines and the dye sheets (MG11).

**Readability.** The robe is close to black on the dungeon's dark floors: the player outline (`playerOutline`, the 1 px
rim) carries her silhouette, and MG14 checks her on every biome. The effects are baked into her sprite, so they draw at
the player's layer, under bullets and telegraphs as every body does: they never hide a bullet.

## Tasks

- **MG0 Audit.** On the branch's base, record as "MG0 findings": every reader of `CharacterId`, `CHARACTER_IDS` and the
  literal `"archer"` / `class.ranger` outside data tables (what assumes two characters: screen layout, lock row, top-up
  card, wallet config, analytics, cosmetics, secret rooms' first-knock card); every reader of the weapon ids and
  `weaponIndex` (what assumes two weapons: predictMotion, the view's sprite input, telemetry, harnesses); every reader
  of `requires` (what assumes one tag); the guard's three hooks (erase sink, `buildsOnGuardCancels`,
  `buildsOnRiposteGuard`) and what each expects of a guard's start, ticks and end (Riposte's wave timing, Stillwater's
  window, Rebuke's mark); `sweepArc`'s damage, reflect and push paths; an area-damage helper for the splash; how the
  guard is drawn under local prediction; Flurry / Storm Blade / Full Heart's call sites; the three-card fit numbers;
  the base keys of every text override. Record the **Knight / Archer replay lock**: the final hashes of 6 recorded
  endless runs (3 seeds x Knight / Archer, with Riposte and Mirror Cloak builds among them, plus one co-op mixed party)
  and the Daily seed's first 3 floors, kept as a spec every later task runs. **Verify:** findings written; the lock spec
  passes on the base.
- **MG1 Character and tags.** `WAND_WEAPON_ID`; the Mage's row, `MAGE_HEARTS_MAX_DELTA` -3; `requires` as an any-of
  list (Riposte and Mirror Cloak `[sword, wand]`); the pool counts. **Verify:** `characters.spec` (the table, every
  boon / duo / relic per character against "Who gets what": Knight and Archer exactly as before, Mage 18 / 11 / 16 / 4
  or MG0's recount); `npm run verify` green, no hash moved.
- **MG2 The wand: missiles and splash.** `defs/wand.ts` registered in `defs/index.ts`; `WAND_DATA`; the shared steering
  helper; the steering phase for wand bullets; the burst. **Verify:** specs: the four existing weapon indices unchanged
  and the wand's 4; Soul Swarm's specs, every golden fixture, determinism spec and the replay lock unchanged; a missile
  launched past an enemy turns and hits it; one fired with no enemy in range flies straight and expires at 12.6 tiles;
  the first missile on the press tick, then one per 24 ticks; the burst hits an enemy 0.5 from the struck one, not one
  0.7 away, never the struck one twice; a wall consumes a missile without a burst; Swift Strikes shortens the interval;
  two runs hash alike every tick; no trig on the path (the determinism runner).
- **MG3 Flame Nova.** The ALT press, cooldown, sweep, erase rules, parry feed, brace, Shieldwall, Jackal, secret crack,
  breakables. **Verify:** specs per row of "Flame Nova's rules" (Riposte and Mirror Cloak in MG4); a Nova on cooldown
  does nothing (no event, no sound cue); a roll and a death block the cast; a co-op Mage's Nova erases only bullets in
  its own reach; `secrets/openers` gains the Nova (opens) and missiles (knock); the replay lock unchanged.
- **MG4 Builds for the Mage.** Riposte / Counterstrike, Thunder Guard, Stillwater and Rebuke from the Nova; Mirror
  Cloak's reflection; Flurry's threes (arc-table row in `arcTablePort.ts`); Storm Blade's 5th hit; Full Heart's Nova
  beam; Bastion's Nova and roll braces; the text overrides. **Verify:** builds specs per item for the Mage; the
  Knight's Riposte family and Mirror Cloak specs and the replay lock unchanged; `characterOffers` (2,000 runs) never
  deals the Mage a bow item and deals her Riposte and Mirror Cloak.
- **MG5 Prediction.** `predictMotion` knows the wand (never slows); the Nova drawn the guard's way. **Verify:**
  `predictMotion.spec` with a Mage (prediction equals the sim's motion over a recorded Mage run).
- **MG6 Runs, server, wallet, analytics.** The union everywhere MG0 found; catalogue row; ownership; the analytics
  catalogue; `DAILY.ruleset` 26 -> 27. **Verify:** `characterRuns` (endless / daily / dev solo and co-op with a Mage),
  `runSessions` (a Mage session validates a Mage run and rejects one built as the Archer), `lobbies` (a locked Mage pick
  refused), wallet and catalogue specs (`character.mage` at 1,200), `analyticsCatalog` within budget, `daily.spec` 27.
- **MG7 Character screen and lobby.** Three cards; compact and portrait refits; the Mage's lock row and top-up; lobby
  icons. **Verify:** `character.spec` fit cases (every landscape phone, portrait phone, console TV-safe, desktop) with
  three cards; focus order Knight, Archer, Mage; Studio items 1-2.
- **MG8 In-run view, audio, haptics.** Visual per player (`class.pyromancer`), the Mage's sprite input (missile cycle,
  Nova), the weapon panel and touch ALT with the cooldown sweep, missile, burst and Nova art, cues, the haptic.
  **Verify:** pure specs (sprite input, cooldown fraction, touch layout unchanged in boxes); footprint specs unchanged;
  Studio items 3-6.
- **MG9 Theme and strings.** `class.pyromancer.name` "Mage"; `character.mage.line.1` / `.2`; the overrides;
  `THEME_CHARACTER_IDS`; `l10n/context.json`. **Verify:** theme validator, `l10n:check`, `check:locals` on
  `contract.luau` / `validate.luau`.
- **MG10 Mage art.** Copy `6Mage` into gitignored `art/vendor/smallscale-mage/` (the Run set MG10 picks, renamed into
  the angle naming if it is the letter set); the `class.pyromancer` set and `SPRITE_ANIM_MARKS.mage` per "Mage art"; if
  open call 1 says fire, a build step that turns the baked effects' hue (saturated cyan / blue pixels only, the robe
  untouched) and its spec; `art:build` / `art:lock`; notices and Credits; a contact sheet for the owner's look; upload
  (14 files; ids in `assetIds.ts`). Until then the capsule in `class.pyromancer`'s colour. **Verify:** `test:art`, vale
  validates, every other set byte-identical (the `--only` build); the marks land on kept frames; the owner's look;
  Studio item 3.
- **MG11 Cosmetics.** `dye.mage`: dye sheets of the robe cut from the Mage's body sheets, 8 colours + Prismatic, as
  `dye.archer`. A near-black robe takes a tint poorly: the dye region may need a lift in value first (docs/COSMETICS.md's
  method). **Verify:** the cosmetics specs (`cosmeticReport` for every Mage colour); Studio try-on.
- **MG12 Tuning.** A `mage` fighter in `characterTune` (kites at 5-6 tiles holding FIRE, casts the Nova when 2+ bullets
  are within `novaRadius` or a body is within 1.5 and it is ready, else the volley roll); rooms by kind, builds
  (Riposte and Mirror Cloak on the Nova among them), both bosses, the survival census with four characters, offers per
  pool. **Verify:** tables in this doc; recommendations as owner calls, no number changed here.
- **MG13 Docs.** This plan as `docs/MAGE.md`, its row in CLAUDE.md's table and docs/README.md, the decision log entry,
  `npm run facts`, `npm run tasks:open`. **Verify:** `facts:check`, `docs:check`.
- **MG14 Studio check, playtest.** The checklist; solo as the Mage, a Knight + Archer + Mage party, the Daily as the
  Mage. **Verify:** checklist passed; owner notes here.

Studio checklist: 1. three cards on every screen size, mouse / pad / touch / portrait, the Mage locked until bought
(`Unlock 1,200`), the top-up on her card; 2. a lobby with a Mage pick on every row; 3. her sprite, rim and cast
animations, her robe readable on every biome with its rim, the effects in the chosen colour; the capsule until uploaded; 4. missiles curve onto enemies and burst, and
read as hers in co-op; 5. the Nova's ring, sound and haptic, PARRY! on its erases, the cooldown sweep on the panel and
the touch button; 6. a Shieldwall broken, a Jackal stopped and a secret wall opened by the Nova; Riposte's wave and
Mirror Cloak's reflections after a Nova; 7. no bow item in her drafts, pedestals or vaults.

## Edge cases

- A Nova pressed on its cooldown's last tick: the press edge is read after the step's countdown (MG3 fixes the order
  and specs it).
- Missiles that lose their target (it dies) re-target on the next tick or fly straight.
- A missile curving into a wall is consumed like any player bullet, without a burst.
- Two Mages: each Nova erases in its own reach; one bullet erased by two Novas the same tick counts once (the sweep
  order is the player index order). Mirror Cloak reflects it once.
- A Nova on a Riposte owner whose guard state is mid-count cannot happen (the Mage has no sword); a dev "Both weapons"
  Mage carries sword and bow, not the wand.
- Greed and empty pools: the existing empty-pool paths (Greed dimmed, the vault's 2-boost fallback).
- A Mage picked on a client whose wallet does not own her: refused at Ready or run start, as for the Archer.

## Decisions (2026-11-30)

- **MGD1** The Mage draws as `class.pyromancer` (the reserved slot; the id is internal, its colour role follows open
  call 1); its name becomes "Mage".
- **MGD2** The weapon id is `weapon.wand` so it sorts after every existing id and no index moves; the player-facing
  word is "Wand".
- **MGD3** Traits: the Knight's roll, hearts delta -3 (1 1/2 hearts) (owner answer 2).
- **MGD4** FIRE: slow homing missiles by the Soul Swarm rule, no pierce, with a small splash: 0.6 tiles, half damage,
  never the struck enemy (owner answers 1 and 4).
- **MGD5** ALT: Flame Nova, a full-circle `sweepArc`: radius 2.4, 3 damage, 4 s cooldown (owner answer 7).
- **MGD6** The Nova feeds the parry feed (owner answer 7).
- **MGD7** The Nova is a brace source (owner answer 7).
- **MGD8** `requires` is an any-of list; Riposte and Mirror Cloak carry `[sword, wand]` (owner answer 6); bow items stay
  the Archer's. The Knight's and Archer's pools are unchanged.
- **MGD9** Unlock at tier 6, 1,200 Silver (owner answer 5).
- **MGD10** `DAILY.ruleset` 26 -> 27 once; the all-time boards stay `_v1`.
- **MGD11** The tutorial stays the Knight's.
- **MGD12** Knight and Archer replays are locked from MG0 on: every sim task proves them unchanged.
- **MGD13** The art is SmallScaleInt's `6Mage` (owner answer 3), mapped as in "Mage art": Rolling for the roll,
  Attack1's throw per missile, Attack3's burst for the Nova.
- **MGD14** Until open call 1 is answered, the spells are **arcane blue**: the Nova is "Arcane Nova", the missiles
  "arcane missiles", the `class.pyromancer` colour role blue in both packs, the effects as drawn. Code names stay neutral
  (`nova`, `missile`), so fire is a string, colour and art-step change.

## Open owner calls

1. **The spells' colour** (built as (a) until answered, MGD14). `6Mage`'s spell effects are cyan and blue, baked into every attack frame. Options: (a)
   **arcane blue** (recommended): the art as drawn, the Nova and missiles blue, the names "Arcane Nova" / "arcane
   missiles"; blue also stays clear of the fire the game already uses (the Pyre-keeper's flame bullets, Ember Wake and
   Blazing Trail's embers); (b) **fire**: a build step turns the effects' hue to orange (only saturated cyan / blue
   pixels; the robe is near black, so it is a clean cut), "Flame Nova" as planned, the orange `class.pyromancer` colour.

## Risks

- **Homing trivialises aim.** Slow missiles must be outrun by imps and chargers, or the Mage plays herself. MG12's
  tables decide `missileSpeed` / `missileTurn`.
- **A Nova too strong.** All round, parrying, bracing, and now with Riposte and Mirror Cloak riding it: a Nova into a
  dense volley with Mirror Cloak returns every bullet in reach. The cooldown is the lever; MG12 measures Mirror Cloak
  and Counterstrike on the Nova against the Knight's guard.
- **Shared code.** The steering helper, the any-of tags and the guard hooks learning a second source touch code the
  Knight, Archer and Soul Swarm run; the replay lock (MGD12) catches any drift.
- **Three cards on a phone.** The compact row is already tight; MG7's fit specs gate it.
- **Art gates the release**, as for the Archer.
- **A dark robe** on dark floors: the rim must carry her; MG14 checks every biome.

## Out of scope

- Blink or any new movement rule; a Mage roll trait.
- Mage-only boons or relics.
- A tutorial for the Mage.
- The Knight's reskin; the other reserved classes (Tinkerer, Hexblade).

## MG10 (as built)

Presentation only (no sim, dungeon, lockstep, hash, replay, fixture or score change). Built on branch `mage-art` from
the owner's `6Mage` folder in `art/vendor/smallscale-mage/` (3,832 PNGs, gitignored). Not uploaded: the vale pack draws
the placeholder capsule for `class.pyromancer` until the files below have IDs in `packs/vale/assetIds.ts`. Open call 1
stayed at blue (MGD14), so no hue step was built.

**The Run set: the letter-named V1.2 re-export.** Measured on all 8 facings (body mask alpha > 240, XOR between
consecutive frames): the angle-named set (`Run_<angle>_*`, rendered 2024-04-16) completes its cycle in 11 frames and
**holds frame 0 over frames 11-14** (0-16 px change between them against 100-400 px a step elsewhere), so a loop of its
kept frames 0 1 3 .. 13 would show the first pose three times running: a hitch every cycle. The letter-named set
(`Run_<E|NE|...>_*`, re-rendered 2026-04-29) moves on every frame and its wrap 14 -> 0 is an ordinary step: a true
15-frame cycle. Taken. Side by side at 2x / 4x (E, S, N, SW) the body reads the same; two differences, accepted: the
re-export is quantised to about 128 colours a frame (the 2024 renders about 175) and its baked shadow is dithered
(stippled) where every other animation's is smooth. (The plan's "same first frame": frame 0 has the identical body mask
but not identical colours, mean difference about 4 levels.)

**Prep step** (`scripts/art/prep-smallscale-letters.js`, spec `prep-smallscale-letters.test.js`, 6 cases). The vendor
folder is gitignored, so the step is a script the owner reruns after copying `6Mage` from his download:
`node scripts/art/prep-smallscale-letters.js art/vendor/smallscale-mage Run`. Per facing it moves every angle-named file
into `Run/<facing>/_angle-set/` (the pipeline reads only the exact file names it builds, never that folder), then copies
each letter-named file to the angle name; the letter files stay. Idempotent (a facing whose angle files already equal
its letter files is skipped) and it refuses, touching nothing, a facing without letter files or a letter set with a gap.
Run here: 120 files copied, 120 moved aside; a second run: 0 / 0. `StrafeRight/` (12 + 15, unused) was left as
downloaded. `art/README.md` names the folder and the step.

**Mapping, checked on all 8 facings** (contact sheets of every source frame at 1x / 2x). Facings as AR12: E / W stride
and dive right / left, N, NE and NW show the back of the bald head, S, SE and SW the face. Kept 8 frames each:

| Animation | Source | Kept frames | Note |
|---|---|---|---|
| `idle` | Idle | 0 1 3 5 7 9 11 13 (loop, 7 fps) | the knight's loop spacing |
| `run` | Run (letter set) | 0 1 3 5 7 9 11 13 (loop, 12 fps) | |
| `roll` | Rolling | 0 2 .. 14 (14 fps) | a flat dive held over f4-f12, up at f13-f14 |
| `hit` | TakeDamage (18 frames) | 0 2 4 6 8 11 14 17 (14 fps) | denser over the flinch (f1-f8) than the recovery |
| `death` | Die | 0 2 .. 14 (10 fps, holds 14) | |
| `attack.1` (a missile) | Attack1 | 1 3 5 6 \| 7 8 10 12 (20 fps: 8 frames = 24 ticks) | **deviation**: the plan's "wind-up 1-4, release 5-8". The frames: orb gathers in the hand f1-f4, the swing f5-f6, the orb out in front of her at **f7** (every facing), its white burst f8, a new orb re-forms f9-f14, and f14 = f0 (the clip loops; f13 ~ f1). So the release is f7, and the kept frames span one whole throw that can loop |
| `attack.2` (the Nova) | Attack3 | 4 7 \| 8 9 10 11 12 14 (14 fps) | **deviation**: only two frames before the flash. The Nova is cast on the press tick, so the burst (the white flash at **f8**, every facing), the spread (f9-f10) and the settle (f11-f14) get six; the whole body glows cyan from f1 to f14 |

**Marks** (`shared/view/config.ts` `SPRITE_ANIM_MARKS.mage`, doc-commented): `missileRelease` 4 / 8 (`attack.1`: the orb
out in front; [0, 4) gather and swing, [4, 8) burst and re-form) and `novaRelease` 2 / 8 (`attack.2`: the flash; [0, 2)
a lead-in at most). **For MG8:** a missile is spawned on the fire tick, so to show the throw on it play one cycle per
missile cooldown phased to start at `missileRelease` and wrap (the clip loops); the Nova plays [novaRelease, end) from
the cast tick (or the 2-frame lead-in first if it reads better at 14 fps); the Archer's `streamYieldsToRun` idea
applies (Attack1 is a planted throw).

**The set** (`art/atlases.json` `spriteSets["class.pyromancer"]`): `frames` source `smallscale-mage`, `naming:
"smallscale"`, `pixelsPerTileFrom: "class.vanguard"`, the knight's pivot cut (body alpha > 240, lit), `noiseAlpha` 0,
`pad` 0, 1 px outline sheets with `clipAtCellEdge`, sheets `pyromancer-idle`, `-run`, `-roll`, `-hit`, `-death`,
`-attack1`, `-attack2`. Union box over the kept frames 12..118 x 21..122 (smaller than the plan's every-frame 10..124 x
9..125): cells **107 x 102**, one **856 x 816** atlas per animation (8 facings x 8 frames); pivot (55, 77) (the feet of
Idle S frame 0), body 51 px, 38 px a tile (the knight's scale). Rim clipped at the cell edge in 0 cells.

**Pipeline runs.** `node scripts/art/build-atlases.js --lock --only class.pyromancer`: 448 files added to
`art/vendor.lock.json` (all `smallscale-mage/`), no entry changed or removed (compared entry by entry). Then
`--only class.pyromancer`: `layout.ts` gained exactly one hunk, the `class.pyromancer` entry (0 lines removed). The
knight is built only to read its pixelsPerTile (never written); its 24 outputs from `--only class.vanguard` before and
after this change are byte-identical (`cmp`, PNG by PNG), and that build left `layout.ts` unchanged. No other set was
built.

**Contact sheets.** The pipeline's `art/build/contact/class.pyromancer.png` (gitignored; every facing and kept frame,
the rim in red) and, committed for the owner's look, **`docs/img/mage/mage-contact.png`** (1712 x 3520: each
animation's 8 kept frames facing S and facing E at 2x, idle in every facing, and the robe dye in MG11's 8 colours).

**Files to upload** (21, `art/upload/`; the switch needs the first five sheets; paste each id into
`packs/vale/assetIds.ts`): sheets `pyromancer-idle.png`, `pyromancer-run.png`, `pyromancer-roll.png`,
`pyromancer-hit.png`, `pyromancer-death.png`, optional `pyromancer-attack1.png` (missile) and `pyromancer-attack2.png`
(Nova); each one's `-outline.png` (the player rim, 7); each one's `-dye.png` (MG11, 7). The plan's "14 files" did not
count the dye sheets.

**Notices.** `THIRD_PARTY_NOTICES.md`'s paid-edition entry is "(paid edition: Archer, Mage)" with the `6Mage` use and
`art/vendor/smallscale-mage/`; the Credits line (`view/menu/credits.ts`) reads "HD 8-Directional Top-Down Character
Pack 1 (Knight, Archer, Mage)".

**Specs.** `src/shared/view/mageArt.spec.ts` (4: seven animations of 8 frames, loops, the knight's scale and facings;
the seven sheets with rim and dye files and the dye measurements; `missileRelease` resolves to [0, 4) / [4, 8) and
`novaRelease` to [0, 2) / [2, 8) on the built set). `vale.spec.ts` "class.pyromancer": as bundled no sheet, rim or dye
sheet has an id and the asset is the placeholder; any core sheet missing keeps the placeholder; with every id it is
sprites with both wand animations, rim and dye on every sheet, at the knight's scale, and the pack validates; without
the two attack sheets the core five switch on. `scripts/art/sprite-set-only.test.js` gains "class.pyromancer with the
real packs on disk" (the prepared Run set, the chain, the committed entry rebuilds exactly; skipped without the packs).

**Ran** (this worktree, Linux, 2 cores): `npm run test:art` 368 tests, 363 pass, 5 skipped (packs not on this box:
Archer, Slime, Kenney, ToffeeCraft, generated frames), 0 fail; `npm run build`; `npm run test:only -- shared/theme` 71
suites / 834 tests; `view/sprites view/mageArt view/archerSprite view/characters view/variants view/newEnemies3` 6 / 170;
`view/menu/credits view/mageArt` 2 / 8; `check:docs`, `check:locals` (none at or above 185), `check:assets`,
`facts:check`; eslint and prettier on the changed TS files. All passed. Not run: the full suite, `npm run verify`,
Studio (item 3 waits for the upload and MG8).

## MG11 (as built)

The robe's dye sheets are built and measured; **the catalogue is not wired** (below: it needs `CharacterId` to hold
`"mage"`, which this branch does not have).

**The rule** (`art/atlases.json` `class.pyromancer.dye`): alpha > 240, max RGB > 8, luminance <= 110, HLS saturation <
0.7, hue [180, 250): the robe's dark slate blue (median hue 205, saturation 0.29, luminance 35). The baked spell effects
are the same hues but saturated (0.7-1) and bright, so `satMax` / `lumMax` keep them out; skin (hue ~25), the
near-black hem and trousers (saturation ~0) and the shadow never pass. The Archer's shape steps: 3 x 3 opening, 1 px
regrowth, 20 px area cut (the 1-2 px trim strokes go). No `unless`, no exclusion rects. Where an effect lights the robe
(Attack1's swing, the Nova's whole-body glow) those pixels turn saturated and stay undyed, as the Knight's swing smears
do: a dyed Mage casting the Nova shows her default glow.

| | Mage (`class.pyromancer`) |
|---|---|
| Dyed share of body pixels | **48.6 %** (168,508 of 346,560) |
| Per sheet (px) | idle 26,427, run 27,646, roll 33,322, hit 27,498, death 28,454, attack1 19,952, attack2 5,209 |
| Normaliser p (98th percentile luminance) | 94 |
| `dyeMeanValue` | **0.4861** (the Archer 0.5114, the Knight 0.7342) |
| `dyeSourceMean` | **`#203140`** |

**No value lift was needed.** The normaliser already maps the robe's p98 luminance (94) to full grey, so the dyed mean
sits next to the Archer's; COSMETICS.md's rules hold an 8-colour palette with small changes. Rule 3's bar is the undyed
robe's own contrast per floor (1.11-1.34 : 1; the robe is near black).

**The palette, through cosmeticReport's rules 1-3** (a temporary probe spec with `COSMETIC_RULES`, `dyedMean`,
`colorDifference`, `contrastRatio` on both bundled packs, the layout's mean and source; not committed). Worst margins;
danger is always the enemy bullet's dark outline `enemyBulletOutline`; floor = the worst ratio over its bar, vale
(placeholder in brackets):

| Item (proposed id) | Hex | Danger (>= 40) | Pickup (>= 30) | Floor ratio (bar) | Note |
|---|---|---|---|---|---|
| Frost Robe `dye.mage.frost` | `#a0dcff` | 44.2 | 53.2 aegis | 3.17 (1.34) [2.63 (1.11)] | the Archer's hex |
| Ivory Robe `dye.mage.ivory` | `#f0ead6` | 46.2 | 60.4 aegis | 3.72 (1.34) [3.08] | the Archer's hex |
| Teal Robe `dye.mage.teal` | `#28b4aa` | 42.3 | 59.9 quickstep | 2.15 (1.34) [1.78] | the Archer's hex |
| Verdant Robe `dye.mage.verdant` | `#3cb44b` | 55.3 | 62.1 quickstep | 2.08 (1.34) [1.72] | the Archer's hex |
| Cobalt Robe `dye.mage.cobalt` | `#4068e8` | 42.1 | 52.2 aegis | 1.51 (1.34) [1.25] | the Archer's `#3c64dc` fails danger at **39.6**: brightened |
| Amethyst Robe `dye.mage.amethyst` | `#9650d2` | 40.8 | 51.4 aegis | 1.51 (1.34) [1.25] | the Archer's hex (thin) |
| Bronze Robe `dye.mage.bronze` | `#f0a050` | 45.5 | 63.7 fury | 2.45 (1.34) [2.05] | the Archer's `#d89048` passes at 40.9 but fails inside the Prismatic loop: brightened |
| Scarlet Robe `dye.mage.scarlet` | `#e61d32` | 44.8 | 81.6 aegis | 1.51 (1.34) [1.25] | the Archer's hex |
| Prismatic Robe `dye.mage.prismatic` | stops Bronze `#f0a050`, Verdant, Teal, Frost, Ivory | 42.1 | 53.2 | worst 1.55 x its bar | the Archer's loop with the Mage's Bronze; with the Archer's Bronze the loop dims to **39.8** (fail) |

Also probed and rejected: the Knight's Lilac `#c294d1` (33.5) and Rose `#f98686` (36.7), a midnight blue `#283c8c`
(26.0, and under the robe's own floor contrast); loops through Scarlet, Cobalt or Amethyst (26-36).

**Catalogue wiring left for the orchestrator** (after MG1 puts `"mage"` in `CharacterId` / `CHARACTER_IDS`; until then
every edit below is a type error, because `DYE_SLOTS` and `COSMETIC_DYE_SETS` are `Record<CharacterId, ...>`):

1. `src/shared/cosmetics/items.ts`: `CosmeticSlot` gains `"dye.mage"`; `COSMETIC_SLOTS` gains it after `"dye.archer"`;
   `DYE_SLOTS.mage = "dye.mage"`; `COSMETIC_ITEMS` **appends at its end** (append-only): frost 2, ivory 2, teal 3,
   verdant 3, cobalt 4, amethyst 4, bronze 5, scarlet 6, prismatic 8 (`prismatic: true`), ids `dye.mage.<colour>`
   (the Archer's tiers).
2. `src/shared/theme/cosmetics.ts`: `COSMETIC_DYE_SETS.mage = "class.pyromancer"`; `COSMETIC_COLORS` the eight hexes
   above; `PRISMATIC_STOPS["dye.mage.prismatic"] = ["#f0a050", "#3cb44b", "#28b4aa", "#a0dcff", "#f0ead6"]`.
3. `src/shared/theme/testing/cosmeticReport.ts` `dyeCharacter`: `"dye.mage"` -> `"mage"`. (`cosmetics.spec`'s
   `dyeMeans()` / `dyeSources()` iterate `CHARACTER_IDS` and error without a mean: the layout already has the Mage's.)
4. Strings: `src/shared/theme/packs/placeholder/manifest.ts` `"cosmetic.slot.dye.mage": "Mage dye"` and
   `"cosmetic.dye.mage.<colour>.name"` ("Frost Robe" .. "Scarlet Robe", "Prismatic Robe"), and the same keys in
   `l10n/context.json` beside the Archer's.
5. Specs that list the catalogue: `wallet/catalog.spec.ts` (the order lock and the totals), `cosmetics/cosmetics.spec.ts`,
   `view/cosmetics/cosmetics.spec.ts`, `theme/cosmetics.spec.ts` (the strings, the report's printed table).
6. Robux: Prismatic is Robux-only through a game pass (`wallet/passes.ts` `COSMETIC_PASSES`, `passes.spec`'s
   `robuxItemIds`): the owner creates a "Prismatic Robe" pass in the Creator Hub and its id goes there; until then it
   is off sale. `wallet/config.ts` `WALLET_FAKE_DRESSED` may add `"dye.mage.prismatic"` (`fake.spec`).
7. Upload: the seven `pyromancer-*-dye.png` (MG10's list); the vale manifest wires a sheet's dye only once its id exists.

**Ran:** as MG10 (the dye is part of the same set and runs). The probe spec ran once under `test:only` and was deleted.
Not run: `cosmeticReport` over a catalogue with the Mage's rows (not wired), Studio try-on.
