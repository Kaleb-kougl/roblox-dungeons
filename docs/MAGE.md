# The Mage: plan

A third playable character, the **Mage**. **FIRE** holds a stream of **slow homing missiles** that burst in a small
splash. **ALT** casts **Arcane Nova**, a ring around the Mage on a cooldown that erases enemy bullets in reach, burns the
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

**Built MG0-MG13** on branch `mage` from `continue-silver-topup` @ `8f4a5657` (Roblox Dungeons; the owner asked to
implement, 2026-11-30): the character, the wand (missiles, splash, the Arcane Nova), her builds, prediction, runs /
server / wallet / analytics (`DAILY.ruleset` 27), the character screen with three cards, the in-run view, audio and
haptic, strings, art, the robe's dyes, the tuning tables, these docs. The owner answered every design call the same
day (below) and gave the art (`6Mage`, measured in "Mage art"). Open call 1 (the spells' colour) was not answered
before the build started: the build takes its recommended default, **arcane blue** (MGD14), which is a string and
colour-role change to reverse. The replay lock (`run/mageLock`) held through every task: no Knight / Archer, M1,
fixture or tutorial hash moved. The task list below is the plan as written; each task's "(as built)" section says
what was built.

- **Uploads done (2026-11-30, owner):** the 21 `pyromancer-*.png` (7 sheets, 7 rims, 7 dye sheets) and `bullets-3.png`
  (her missile) have their IDs in `packs/vale/assetIds.ts`, so the bundled vale pack draws her. Her four sounds fall
  back to uploaded clips (MG8) until the owner picks her own (`art/audio.json` + `audio:build`); the lobby icon
  `ui.character.mage` has no art (the pyromancer square).
- **Open, the owner's:**
  - **Open owner calls 1-12** (below): the spells' colour, then MG12's tuning calls (Shieldwall vs missiles, homing,
    clear speed, splash, the Nova's cooldown, Mirror Cloak, Thunder Guard, Stillwater, braces, hearts, pools). Nothing
    was retuned.
  - **MG14, the Studio pass and playtest**: the checklist (items 1-7 below) is session 7 of docs/STUDIO_PASS.md; then
    solo as the Mage, a Knight + Archer + Mage party and the Daily as the Mage. None of the client code (character
    screen, weapon panel, touch ALT, Nova ring, sprite casts, sounds, haptic) has run in Studio.
  - **The Prismatic Robe game pass**: create a "Prismatic Robe" pass in Creator Hub, put its id in `COSMETIC_PASSES`
    and remove `dye.mage.prismatic` from `COSMETIC_PASSES_TO_CREATE` (`wallet/passes.ts`); until then the item is off
    sale (MG6).
- **Open, code:** `out/shared/sim/combat/combat.luau` has **151 top-level locals** (MG2 took it from 150; CLAUDE.md
  asks for a split past about 150, `check:locals` warns at 185 and fails at 200). Not split in this branch: a pure-move
  split into a `combat/` directory with `dump:lists` / `out:digest` proof, before the next feature adds to it.

## Owner answers (2026-11-30)

1. **The kit:** FIRE fires slow homing missiles; ALT casts Arcane Nova, a cooldown ring that erases nearby bullets and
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
| **Weapon indices are the position among registered ids in code-unit order** (`registry.ts`, `compareIds`): today `weapon.bow` 0, `weapon.sword` 1, `weapon.test` 2, `weapon.test.melee` 3. The index is hashed (`writeWeaponsHash`) and is a player bullet's payload `source` - 1 | `sim/combat/weapons/registry.ts`, `weapons.ts` | **`weapon.staff` would sort between bow and sword and move the sword's index in every hash, golden fixtures included.** The id must sort last: **`weapon.wand`** (index 4; MGD2). A spec pins the four existing indices. **MG0:** the golden run specs (`runPlayer` / `runBoss` / `runBullets` / `runFull` `.spec.ts` and `constants.spec.ts`) pinned the WHOLE `weaponIds()` list to the web fixture: registering any weapon failed them (not a hash). MG1 changes them to the fixture's ids followed by `PORT_WEAPON_IDS` (`loadout.ts`) |
| A weapon is a `WeaponDef` (data, `trigger` hold / press / custom, `fire`, optional `step`, `moveMultiplier`, `spacing`); scratch `slot.v` has 8 slots, hashed with the slot | `weapons/types.ts` | The wand is one def file `defs/wand.ts`; the Nova's cooldown lives in a scratch slot: **no new hash group, no new `SimConfig` field** |
| **Homing exists:** Soul Swarm's steering turns live shards toward the nearest living enemy within range, `v' = \|v\| x normalize(v/\|v\| + TURN x d)`, sqrt only, `BulletSimulation.setVelocity`, at most atan(`SOUL_SWARM_TURN` 0.25) a tick | `sim/builds/evolutions.ts` (`steerVisit`), `builds/effectsData.ts` | The missiles reuse that rule through a shared helper (MG2). The refactor must keep Soul Swarm's replays identical |
| **Novas exist:** Overflowing (Deep Flask III) and Bulwark (Warding III) fire `sweepArc` around the player, full circle (`NOVA_HALF_ANGLE_COS`), enemy bullets only, goo erased quietly, `STRIKE` not erased, no erase sink (no parry feed), no guard points | `sim/builds/evolutions.ts`, `sim/combat/weapons/melee.ts` | Arcane Nova is the same sweep with damage, fired by the wand on ALT, and unlike the builds novas it feeds the parry feed and the braces (owner answer 7) |
| The sword's guard reach is 1.9; its erases go to the guard's erase sink (`ScoreEvents.guardX / guardZ`: parry sparks, PARRY!, the contribution's parries), to `buildsOnGuardCancels` (braces) and to `buildsOnRiposteGuard` (Riposte's `riposteCount`, Thunder Guard's sparks, Stillwater, Rebuke's mark); Mirror Cloak reflects through `sweepArc`'s `reflectSource`. **MG0:** the guard tick also pushes one `ScoreEvents.guardPlayer` per erase, calls `scoreGuardCancels` (**GUARD points**, hashed, one award per bullet) and `tutorialOnGuardCancels` (sword.ts:355-361); `buildsOnGuardEnd` fires the counter-wave | `weapons/defs/sword.ts`, `builds/hooks.ts`, `builds/riposte.ts` | The Nova calls the same three hooks as a one-tick guard (MG3 / MG4); Mirror Cloak comes nearly free because the Nova is a `sweepArc`. MG3 decides whether the Nova's erases score GUARD points (MG0 recommends yes: the guard's whole block, so MGD6 holds everywhere) |
| Weapon tags: `BoonDef.requires` / `RelicDef.requires` (one weapon id): Piercing Arrows, Ballista (bow), Riposte, Mirror Cloak (sword). 20 boons, 20 duos, 4 relics | `sim/progression/progressionData.ts`, `eligibility.ts` | `requires` becomes a list read as **any of** (MGD8): Riposte and Mirror Cloak `[sword, wand]`. **Mage pool: 18 boons (11 of 12 classic), 16 duos, 4 relics** (MG1 recounts: confirmed, the Knight's pool exactly). Knight's and Archer's pools unchanged. **MG0:** the Codex reads `requires` too (`codex/catalog.ts` characterFor / joinGates: one character per gate, and it threw for a weapon two characters carry) |
| Items wired into a weapon's own file: Swift Strikes' evolution Flurry (sword crescent / bow arrows in threes, `buildsFlurryArrow`), Storm Blade (finisher / every 5th arrow hit), Full Heart (finisher / charged arrow beam), Bastion's full-ring guard | `builds/hooks.ts`, `duos.ts`, `fullHeart.ts`, `weapons/defs/*.ts` | Each needs a wand version (MG4) or it is a dead card for the Mage |
| The heavy hit is recognised by speed (`isHeavyArrow`) or the `finisher` flag: Shieldwall's guard break (`shield.ts`), the secret wall's `HEAVY` opener (`secrets/open.ts`) | `sim/combat/shield.ts`, `sim/secrets/open.ts` | The Nova is the Mage's heavy hit: it breaks a Shieldwall guard in reach and opens a crack in reach (MG3). Missiles knock. **MG0:** `sweepArc(..., finisher = true)` opens a crack as **`SecretHow.FINISHER`** (breakables.ts meleeHitBreakables), not HEAVY: MG3 either accepts FINISHER (the recap / codex read it as the finisher) or adds a `how` |
| A new burst shape needs an arc-table row (`combat/arcTablePort.ts` for port-only shapes) | CLAUDE.md | ~~Flurry's missiles in threes is a new shape (MG4)~~ **MG0:** the arc table is keyed by (count, spread) only; the bow's Flurry triple (FLURRY_ARROW_COUNT 3, FLURRY_ARROW_SPREAD 0.12) is the web table's `weapon.test` volley shape (3, 0.12), so a wand triple with the same two constants needs no row |
| The prediction mirror looks up the sword's and bow's indices and mirrors their motion | `lockstep/predictMotion.ts` | The wand never slows the walk; the mirror must still know it (MG5) |
| `BulletKind` 14-15 are free; player bullets are `PLAYER` told apart by `source` | `combat/patterns.ts` | Missiles stay `PLAYER` with the wand's source: no new kind |
| The theme reserves `class.pyromancer` (placeholder colour `#d9784a`, name "Pyromancer") | `theme/contract/ids.ts`, `packs/placeholder/manifest.ts` | The Mage draws as `class.pyromancer` (MGD1); only its `.name` changes |
| The Knight (`class.vanguard`, free edition sheets) and the Archer (`class.ranger`, paid edition `2Archer`, `naming: "smallscale"`, AR12) are both SmallScaleInt's "HD Character Pack 1". (The Dungeon TD fork reskinned its Archer with KayKit's Ranger; Roblox Dungeons did not.) | `art/atlases.json`, `THIRD_PARTY_NOTICES.md` | `6Mage` is the same pack and format: the Mage matches both (MGD13) |
| The character screen lays cards in a row: 232 wide, 12 apart (`CHARACTER_VIEW`); compact (landscape phone) keeps 232 | `view/menu/character.ts` | **Three cards are 720 wide: more than the 693 x 320 phone.** MG7 refits the compact row and the portrait column. **MG0 measured (character.spec with three cards):** the landscape compact row (752 wide panel, 262 tall cards) and the desktop / console rows FIT; the **portrait column fails** (0.591 effective scale against the 0.6 floor; 0.507 against 0.525 with the top-up's room). MG1 keeps the Mage off the screen (`SHOWN_CHARACTERS`) until MG7 |
| The Silver ladder puts "the next character" at tier 6 (1,200); catalogue rows `characterUnlockId(id)` with `character` | docs/SILVER.md, `wallet/catalog.ts` | `character.mage` at tier 6 (owner answer 5) |
| Cosmetics: dye sheets per character (`dye.knight` plate, `dye.archer` leathers: 8 colours, tiers 2-6, + Prismatic) | docs/COSMETICS.md | `dye.mage` (the robe) the same way (MG11) |
| `DAILY.ruleset` 26 | docs/FACTS.md | 26 -> 27 once (MGD10) |

## Player experience

1. **The character screen** shows three cards: Knight, Archer, Mage. The Mage's card is locked until bought (`Unlock
   1,200`, the Silver top-up's `Get N Silver` as for the Archer). Her lines: "Wand: slow missiles that seek their
   target and burst." / "Arcane Nova clears the bullets around you."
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
ALT press  Arcane Nova when V_NOVA_CD is 0: sweepArc around the player, full circle, radius novaRadius: every enemy in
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
| `missileSpeed` / `missileLife` | 9 units/s, **0.98 s (8.82 tiles of path)**; was 1.4 s (12.6 tiles) until MGD15 | stream arrow 16, 0.75 s (12 tiles) |
| `missileTurn` | 0.25 (Soul Swarm's) | |
| `missileSeekRange` | 7 tiles from the missile | Soul Swarm's range |
| `novaRadius` | 2.4 tiles (answer 7) | guard reach 1.9 |
| `novaDamage` | 3 per enemy (answer 7) | heavy arrow 5 |
| `novaCooldownTicks` | 240, 4 s (answer 7) | |
| `moveMultiplier` | 1 (never slowed) | bow charge 0.5 |

**Homing.** The steering moves out of `evolutions.ts` into one shared helper (`combat/steer.ts`, `steerToward(ctx, i,
pos, turn, range2, exclude)`). Soul Swarm calls it with its own constants; the missiles call it in a **new phase that
runs only for wand-source bullets** (**MG0:** the wand's source alone is not a missile: Mirror Cloak's reflections off
the Nova carry `slot.weapon + 1` and the roll ring (`rollRing`, weapons.ts:123) fires from the slot in hand; tell
missiles by kind PLAYER + the wand's source + `missileSpeed`, as `bowArrowLife` tells arrows, or give the Nova's
reflections another source), placed in `stepCombat` right after the player bullet walk. A run without a wand
has no such bullet, so every existing replay steps exactly as before (asserted, MG2).

**Splash.** The player bullet walk reports a wand missile's hit point; the burst runs after the walk, in the hit
order, over the actors in index order, never the struck enemy. MG0 looks for an existing area-damage helper (Volatile's,
Supernova's, Powder Keg's) to reuse (**MG0: there is none**: Volatile / Supernova / Powder Keg fire bullets; the one
radial damage loop is Siege Bolt's shockwave, inline in `builds/siege.ts` slam: centre distance <= radius, slot order,
never the struck actor, skips `spawnTick === tick`, `shieldStopsSlam` for a guarding Shieldwall; MG2 mirrors it); the
burst has no bullet of its own, erases nothing and does not count as a heavy hit. Kills from it are the missile's (on-kill builds proc at the same generation).

### Arcane Nova's rules (MG3)

| Against | Rule | Precedent |
|---|---|---|
| Enemy bullets in reach | Erased; goo quietly; `STRIKE` not erased; a `HOOK` erased as a parry | the guard |
| The parry feed | **Fed** through the guard's erase sink (sparks, PARRY! flash, the contribution's parries) (answer 7) | the guard (builds novas skip it) |
| Braces | **A brace source** through `buildsOnGuardCancels`: ~~8+ bullets erased by one Nova is a brace~~ **MG0:** its erases count toward the room's brace total (`braceTotal`: BASTION_BRACE_BULLETS = **10** stopped by guards, rolls and Novas, once per room; Citadel every 10 with its cooldown) (Bastion, Citadel, Stone Heart) (answer 7) | the guard |
| Riposte and its duos | Through `buildsOnRiposteGuard` as a guard that starts and ends on the cast tick (answer 6; MG4) | the guard |
| Mirror Cloak | Erased bullets come back as player bullets (`sweepArc`'s `reflectSource`) (answer 6) | the guard |
| Shieldwall (`bulwark`) | In reach, breaks its guard (`shieldStopsMelee(..., finisher = true)`) | the finisher, heavy arrow, Siege slam |
| Jackal lunge | In reach, stops it as a parry. **MG0:** `jackalGuardStops` (jackal.ts:296) runs in the ACTORS phase, before the weapons phase, and reads the sword slot's `SWORD_V_GUARD`: a Nova cast this tick is not seen. MG3 staggers lunging Jackals in reach from the Nova itself (export jackal.ts `stagger`'s rule) | the sword guard |
| Secret wall crack | A crack cell in reach opens (~~`HEAVY`~~ **MG0:** `FINISHER` through sweepArc's flag, unless MG3 adds a `how`); a missile knocks | the finisher / heavy arrow |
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
| Swift Strikes | all | scales `missileTicks` (not the Nova's cooldown). **Flurry**: missiles in threes (~~a new arc-table shape~~ **MG0:** the bow's rule is every FLURRY_ARROW_EVERY-th (6th) arrow a triple, `buildsFlurryArrow`; the (3, 0.12) shape is already in the table) |
| Storm Blade | all | every 5th missile hit sparks (`WAND_V_HITS`) |
| Full Heart | all | at full hearts a Nova also fires Full Heart's beam along the facing |
| Bastion | all | +1 pip; Nova and roll braces (no full-ring guard: the Nova already is one) (**MG0:** 10 bullets a room, see "Arcane Nova's rules") |
| Citadel, Stone Heart | all | any brace, the Nova included |
| Ember Wake | all | fires from the slot in hand |
| Everything weapon-free | all | unchanged |

Text overrides `<key>.mage` (docs/ARCHER.md AR10's lookup; placeholder wording for the owner):

| Key | Mage |
|---|---|
| `boon.swiftStrikes.evo.desc.mage` | 40% faster; missiles fly in threes |
| `boon.bastion.desc.mage` | ~~+1 armor pip; a Nova or roll through 8 bullets: +1 pip~~ **MG0:** +1 armor pip; stop 10 bullets in a room with Novas or rolls: +1 pip (base `+1 armor pip; omni-guard; stop 10 bullets in a room: +1 pip`) |
| `boon.riposte.desc.mage` | Bullets your Nova erases return as a counter-wave |
| `boon.riposte.evo.desc.mage` | The Nova's counter-wave is a full ring |
| `duo.stormBlade.desc.mage` | Every 5th missile hit sparks |
| `duo.fullHeart.desc.mage` | At full hearts, the Nova fires a beam |
| `duo.citadel.desc.mage` | ~~Every Nova or roll through 8 bullets restores a pip~~ **MG0:** Every 10 bullets your Novas and rolls stop restore a pip (base `Every 10 bullets you stop restore a pip`; the Archer's `.archer` says "roll through") |
| `duo.thunderGuard.desc.mage` | Every bullet your Nova erases sparks |
| `duo.stillwater.desc.mage`, `duo.rebuke.desc.mage` | MG0 reads the base lines; the Mage's say "Nova" for "guard". **MG0:** base `duo.stillwater.desc` "Blocking a bullet within 3 s of a hit gives back the combo it cut" (-> "A Nova that erases a bullet within 3 s of a hit gives back the combo it cut"); base `duo.rebuke.desc` "A brace fires Riposte's counter-wave as a full ring" (names no weapon: no override needed) |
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
and the Credits line gain the Mage ("Knight, Archer, Mage"). Raw files read in place from the gitignored pack folder `art/vendor/2D HD Character pack 1 V1.2/6Mage/`.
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
- **MG3 Arcane Nova.** The ALT press, cooldown, sweep, erase rules, parry feed, brace, Shieldwall, Jackal, secret crack,
  breakables. **Verify:** specs per row of "Arcane Nova's rules" (Riposte and Mirror Cloak in MG4); a Nova on cooldown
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
- **MG10 Mage art.** Read `6Mage` in place from the gitignored pack folder `art/vendor/2D HD Character pack 1 V1.2/6Mage/` (the Run set MG10 picks, renamed into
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
- **MGD15** (owner, 2026-11-30, after MG12) The Mage's range is **30 % shorter**: `missileLife` 1.4 -> 0.98 s, so a
  missile flies 8.82 tiles instead of 12.6 (59 ticks of flight). `missileSpeed` (9) and `missileSeekRange` (7) are
  unchanged, so homing and what outruns a missile are as measured. MG12's tables were measured at 1.4 s; re-measured
  after the change: the open-arena kind table (`sim/mage.missiles`) hits 98 % (was 99 %; 2 % expire). No Knight / Archer
  hash moved (`run/mageLock` 9 / 9).
  The survival census at 0.98 s (`run/mage.survival --census`, run seeds 1-12, to floor 20; 314 s; on the review-fixes
  tree, "Review fixes (as built)"), the Mage's row against MG12's at 1.4 s (section 4):

  | Mage | floor reached mean / median | alive entering f2 / f5 / f6 | s per room f1-4 / f5-9 | bosses killed / fought |
  |---|---|---|---|---|
  | 1.4 s (MG12) | 4.6 / 5.0 | 12 / 7 / 1 | 11.3 / 16.6 | 1 / 4 |
  | 0.98 s (MGD15) | 5.2 / 5.0 | 12 / 10 / 2 | 11.9 / 15.0 | 2 / 6 |

  Also at 0.98 s: deaths room 5 / boss 4 / walk 3 (was 8 / 3 / 1), 1 run alive entering f10; hits per room 0.03 (349
  rooms) / 0.30 (89); rooms cleared 335 / 84; 33.1 s per boss fight; 244 Novas. The Knight, Archer and Both rows
  reproduce MG12's to the digit. Twelve seeds: the shorter range did not cost her survival in this sample (the bot
  kites at 5.5, inside 8.82 tiles); read it as "no worse", not as a gain.

## Open owner calls

1. **The spells' colour** (built as (a) until answered, MGD14). `6Mage`'s spell effects are cyan and blue, baked into every attack frame. Options: (a)
   **arcane blue** (recommended): the art as drawn, the Nova and missiles blue, the names "Arcane Nova" / "arcane
   missiles"; blue also stays clear of the fire the game already uses (the Pyre-keeper's flame bullets, Ember Wake and
   Blazing Trail's embers); (b) **fire**: a build step turns the effects' hue to orange (only saturated cyan / blue
   pixels; the robe is near black, so it is a clean cut), "Flame Nova" as planned, the orange `class.pyromancer` colour.

Calls 2-12 come from MG12's measurements (the numbers, options and reasons in "MG12 (as built): tuning"; nothing was
changed):

2. **Missiles and the Shieldwall**: 40 % of her missiles on real floors end on a Shieldwall's front. (a) accept, the
   Nova is the answer (a codex line) **(suggested, then a closing bot)**; (b) missiles skip a guarding front's covered
   targets; (c) a shield-blocked missile still bursts.
3. **Homing in the open**: 99 % hits, no kind outruns them. (a) accept **(suggested for the playtest)**; (b)
   `missileTurn` 0.25 -> 0.12; (c) `missileSeekRange` 7 -> 4 (first if aim must matter); (d) `missileSpeed` 9 -> 7.
4. **Clear speed**: rooms mostly 1.3-2.6x the old player, 0.9-1.6x the Archer; 11.3 s a room in the census against the
   Archer's 6.5. (a) accept; (b) `damage` 2 -> 3; (c) `missileTicks` 24 -> 18; (d) decide 2 first and re-measure
   **(suggested; then (c) if still past 1.5x the Archer)**.
5. **The splash**: 1 % of kills. (a) accept; (b) `splashRadius` 0.6 -> 1.0; (c) from the struck body's edge
   **(suggested)**.
6. **Nova cooldown** 240: (a) keep **(suggested)**; (b) 180; (c) 300.
7. **Mirror Cloak off the Nova** (15 % of reflections hit, 1.2 damage a cast vs the Knight's 3.4): (a) accept
   **(suggested)**; (b) the Nova's reflections home; (c) a 1.5 s life for them.
8. **Thunder Guard's cap per Nova**: (a) keep 8 per guard tick **(suggested: it costs her the Knight's share)**; (b) 16
   per Nova.
9. **Stillwater and the Nova** (3 of 12 cuts restored vs 16 of 19): (a) accept **(suggested)**; (b) a Nova in the
   window restores without erasing.
10. **Bastion / Citadel off the Nova** (fewer braces than the guard): no change **(suggested)**.
11. **Hearts** (1 1/2): (a) keep **(suggested; re-measure after 2 / 4)**; (b) 2 hearts.
12. **Pools and offers**: no change **(suggested; the Knight's pool exactly)**.

## Risks

- **Homing trivialises aim.** Slow missiles must be outrun by imps and chargers, or the Mage plays herself. MG12's
  tables decide `missileSpeed` / `missileTurn`. **MG12:** borne out in the open (99 % of missiles hit, nothing
  outruns them); on real floors the Shieldwall, not the walls, is what stops them (owner calls 2-3).
- **A Nova too strong.** All round, parrying, bracing, and now with Riposte and Mirror Cloak riding it: a Nova into a
  dense volley with Mirror Cloak returns every bullet in reach. The cooldown is the lever; MG12 measures Mirror Cloak
  and Counterstrike on the Nova against the Knight's guard. **MG12:** not borne out (1.6
  casts and 4.3 bullets a room, Mirror Cloak's reflections mostly expire; owner calls 6-8).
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

## MG0 (as built): findings

Read on the branch's base (`mage` @ `1a1c0632`: `continue-silver-topup` @ `8f4a5657` + this plan). Paths under
`src/shared/` unless noted; line numbers at that commit. The plan's tables above are corrected in place where the code
disagreed (marked **MG0**).

### The replay lock (MGD12)

**Run it after every sim change: `npm run test:only -- run/mageLock`** (about 45 s headless; 9 cases).

- Spec `run/mageLock.spec.ts`; harness `run/testing/replayLock.ts` (`LOCK_CASES`, `playLockCase`). Each case records
  the state hash at the ticks of `LOCK_CHECKPOINT_TICKS` (600, 3000, 6000, 12000, 24000, 48000) it reaches and the final
  tick, floor and hash; the spec pins them (`PINNED`, by label) and prints paste-ready rows plus a coverage line.
  Recorded on the base before any Mage code; **never re-pin a moved hash: find the drift.**
- Cases: `knight.101` / `.202` / `.303` and `archer.101` / `.202` / `.303`: solo endless (`buildEndlessRunConfig(seed, 1,
  { characters })`), AR13's survival bot (`survivalBot.ts`: rooms fought by the AR13 fighter, greedy drafts, the first
  boss) until death or past floor 5, honest (no god mode); builds and relics granted before tick 0 by grantCard /
  grantRelic: Counterstrike + Mirror Cloak (`knight.101`), Riposte + Thunder Guard + Stillwater + Mirror Cloak
  (`knight.202`), Bastion + Rebuke, Flurry, Storm Blade, Full Heart and Soul Swarm (`knight.303`), nothing
  (`archer.101`), Flurry arrows, Storm Blade, Full Heart (`archer.202`), Soul Swarm, Volatile, Citadel (`archer.303`).
  `party.404`: a Knight + Archer party (`recordPartyRun`: floor 1 walked, the floor 5 boss), the Knight granted
  Counterstrike, Bastion, Rebuke and Mirror Cloak, the Archer Soul Swarm. `daily.knight` / `daily.archer`: the `daily`
  world's setup (`buildWorldSetup`) on `LOCK_DAILY_SEED` 20261130, floors 1-3, the survival bot with hearts topped up
  (the Driver's `immortal`) so both reach floor 4.
- Coverage printed on the base: the Knights' guards erased 182 / 297 / 164 bullets (Riposte waves 11 / 43 / 10, Thunder
  Guard sparks, Mirror Cloak reflections), Flurry, Full Heart beams (27 Knight / 167 Archer), Soul Swarm shards (78 /
  117). No brace fired in any case (10 bullets a room is rarely reached by the bot): Rebuke's and Citadel's brace paths
  are NOT covered; the party bot never guards.
- Bots changed (additive, every existing caller unchanged): `SurvivalOptions.setup` / `.prepare`,
  `PartyRunScript.prepare` / `.onStep`, `PartyDriver.onStep`. The lock depends on these bots: **a task must not change
  what the survival, party or endless bots do for a Knight or an Archer** (MG12's Mage fighter is a new mode).
- Ran on the base: `run/mageLock` 9 / 9 passed (47 s).

### 1. Readers of CharacterId / CHARACTER_IDS / "archer" / class.ranger (outside data tables)

Typed generically (no change needed but the union): `run/runSessions.ts`, `run/characters.ts`, `run/worlds.ts`,
`run/validate.ts`, `run/silverAccess.ts`, `run/telemetry.ts`, `run/recapAnalytics.ts`, `lobby/lobbies.ts`,
`network.ts`, `settings/display.ts` (the remembered pick, `isCharacterId`), `view/characters.ts` (visual per player:
reads `characterDef(id).visualId`), `view/hud/characterIcon.ts` (by id), `leaderboard/posting.ts`, client
`SimController`, `MenuController`, `LobbyController`, `HudController`, `RecapController`, `SettingsController`,
`store/wallet.ts`, server `SilverAccessService.ts`, `WalletService.ts`.

What assumes two characters (or names the Archer):
- **The character screen** `view/menu/character.ts`: cards, focus order and layout from `CHARACTER_IDS` (`characterCards`
  :73, `characterFocusIndex` :83, `characterFocusStep` :89, `characterLayout` :274 and `characterContentHeight` :293 take
  `n = CHARACTER_IDS.size()`); `character.spec.ts` asserts "two cards side by side" (`2 * cardWidth + gap`). Fit
  numbers with three cards in "What the code gives us" (the portrait column fails).
- **Offered picks** `view/menu/characterLock.ts:95` `offeredCharacters` (a loaded wallet offers every id). The lock row
  (`characterLockState`) reads `characterUnlock(id)` and `itemPrice`: a character with no catalogue row is
  `unavailable` (never buyable, never pickable). Its doc and `characterTopUpShown` say "the Archer card".
- **Armory** `view/menu/armory.ts:281`: Vigor's effect lines, one per character.
- **Wallet** `wallet/catalog.ts:103`: the Archer's unlock row (`character.archer`, tier 4); `catalog.spec.ts` asserts
  every non-starter character has one. `view/silver/wallet.ts:44` `statusOwns` (unlock level >= 1).
  `view/menu/topUp.ts:33` finds a character by its unlock id; client `SilverShopController.ts:275` loops CHARACTER_IDS.
- **Analytics** `onboarding/analyticsCatalog.ts:220 / :265`: RunRecap field03 and RunDuration field01 enumerate
  CHARACTER_IDS (the spec pins 2 characters, 7 x 11 x 13 and 3 combinations).
- **Cosmetics**: `cosmetics/items.ts` `CosmeticSlot` (`dye.knight`, `dye.archer`), `DYE_SLOTS: Record<CharacterId, ...>`;
  `theme/cosmetics.ts` `COSMETIC_DYE_SETS: Record<CharacterId, ...>` (both forced by the union);
  `view/cosmetics/looks.ts:72`; `theme/cosmetics.spec.ts` measures every character's dye set in the vale layout
  (fails for a set with no art); `cosmetics.spec.ts` wants one Prismatic dye per character.
- **Codex** `codex/catalog.ts:265` characterFor / joinGates and `theme/codex.ts` (`CODEX_REQUIRES_CHARACTERS`,
  `codex.requires.<c>`), `view/codex/screen.ts:519` (the tag).
- **Secret rooms' first-knock card**: `theme/secrets.ts:66` `SECRET_BESTIARY_ARCHER_KEY`
  (`bestiary.secret.crack.archer`, "A charged arrow, ..."); the base names "a finishing blow": the Mage needs
  `bestiary.secret.crack.mage` (the Nova) (MG9).
- **Theme**: `theme/testing/features.ts` `THEME_CHARACTER_IDS` (kept equal to CHARACTER_IDS), `contract/strings.ts:130`
  (the summary lines written out), `theme/characters.ts` `CHARACTER_OVERRIDE_KEYS`; `view/minimap/config.ts:88`
  (`class.pyromancer` is already a teammate dot role); `theme/minimap.spec.ts:145` pins `class.pyromancer` orange as
  the nearest class colour (42.5): **MGD14's blue role moves it (MG9)**.
- **Sprites**: `view/sprites/player.ts:322` `playerSpriteInputFor` switches on the Archer's visual, else the Knight's
  sword input (a Mage would draw as the Knight's input); `view/config.ts:107` `ARCHER_SPRITE`.
- **Harnesses**: `run/testing/characterTune.ts` `TuneCharacter` / `fighterModeOf` (returns the character id as the
  mode: forced by the union), `legendaryTune.ts`, `snagCensus.ts`, `partyBot.ts`.

### 2. Readers of the weapon ids and weaponIndex

- `lockstep/predictMotion.ts:236` mirrors the sword and the bow only; any other weapon "keeps its slot" (its merged
  moveMultiplier held). The wand (moveMultiplier 1) needs no mirror for the body; MG5 checks it.
- `view/sprites/player.ts:113 / :268` (swordSwing / bowShot by index), `view/fx/fxCues.ts:351` (sword swing and guard
  shield cues), client `WeaponViewController.ts:48` (swing fan, guard sector, charge ring: sword / bow only),
  `PlayerViews.ts:486 / :494`.
- Sim: `combat/actors/archetypes/jackal.ts:286` (the sword's guard stops a lunge), `builds/fullHeart.ts:33`
  (`FULL_HEART_WEAPON_ID` = sword: the beam's damage is the finisher's), `builds/duos.ts:131` (`DUO_ARROW_WEAPON_ID` =
  bow: Storm Blade / Conductor count arrows by bow source + speed), `builds/evolutions.ts:141` (`RICOCHET_WEAPON_ID`).
- **Golden specs**: `sim/runPlayer|runBoss|runBullets|runFull.spec.ts:71` and `sim/constants.spec.ts:168` pinned the
  whole `weaponIds()` list / count to the web fixture (MG1 changes them: fixture ids + `PORT_WEAPON_IDS`).
- `sim/drops/boosts.spec.ts:140` adds every registered weapon's `data.damage` to its damage list (the stub's 2 is
  harmless). Telemetry counts swaps only (no weapon id).

### 3. Readers of `requires`

`sim/progression/eligibility.ts` (boonEligible :30, relicEligible :37, eligibleBoonMask :47; every pool goes through
these: drawCardOffers, legendaryPool, drawBoonOffers, unownedRelics, Greed) and `codex/catalog.ts:337 / :391` (one
character per gate; threw for a weapon carried by two characters). Nothing else (view and server read the codex's gate
or eligibility, never `requires`).

### 4. The guard's three hooks (sword.ts `step`, :313-373)

Order in a guard tick: ALT press edge off `slot.cooldown` -> `SWORD_V_GUARD = swordGuardTicks` (18; Bastion 27),
`slot.cooldown = 60`, `starting = true`; every guard tick: `guardFrom = score.events.guardX.size()`, sweepArc (guard
reach 1.9, sweep cos -0.2 / Bastion full ring, no actor hit, erase, record false, `reflectSource` = `slot.weapon + 1`
with Mirror Cloak, the sink, goo erased) -> `cancels` = bulletsDeleted delta -> `guardPlayer` pushes, `scoreGuardCancels`
(GUARD points), tutorial hook -> builds only: `buildsOnGuardCancels(state, i, cancels, starting)` -> `braced` (a brace
pushed this call) -> `buildsOnRiposteGuard(ctx, cancels, starting, guardFrom, braced)` -> when the counter reached 0:
`buildsOnGuardEnd(ctx)`.
- **Erase sink** (melee.ts ArcEraseSink): x / z of each erased non-goo bullet, pushed in walk order; presentation only.
  Thunder Guard reads `guardX[guardFrom + k]`, so the sink must be pointed at the score events before the sweep.
- **buildsOnGuardCancels** (hooks.ts:291): Bastion owners only; `starting` resets `braceCount` (the current guard's
  count, Rebuke's damage); `addBraceCount` adds to `braceTotal` while `braceReady` (or always with Citadel) and braces at
  BASTION_BRACE_BULLETS **10** (the room's total; re-armed when a room's enemies spawn). Expects nothing of the end.
- **buildsOnRiposteGuard** (riposte.ts:182): Riposte owners; `starting` zeroes `riposteCount` and Rebuke's mark;
  adds `cancels`; `braced` + Rebuke -> `rebukePending = GUARD`; Thunder Guard: min(cancels, THUNDER_GUARD_MAX 8) sparks
  from the sink's positions; **Stillwater**: an owner's guard tick with cancels >= 1 within STILLWATER_TICKS (180) of
  the recorded combo cut (`stillTick`, recorded in stepScore) restores the combo once.
- **Riposte's wave timing** (`buildsOnGuardEnd`, riposte.ts:221): only on the tick the guard counter reaches 0 (a roll
  or a swap zeroes the counter without it and discards the count: buildsOnRollStart / buildsOnSwap); count >=
  RIPOSTE_MIN_ERASED (1); damage min(count, RIPOSTE_MAX_COUNT[level]); Counterstrike (III) with count >= 5 a ring + the
  returns; **Rebuke's mark** turns it into the full ring (WaveKind.REBUKE). The wave is spawned in the weapons phase and
  first stepped in stepBuilds the same tick.
- **For the Nova** (one tick): call them in the same order with `starting = true` and then `buildsOnGuardEnd` at once:
  count, Rebuke's mark (a brace during the Nova), Thunder Guard, Stillwater and the wave all work unchanged. A roll
  cannot interleave (the cast needs rollTicks 0).

### 5. sweepArc (melee.ts:124)

`sweepArc(ctx, x, z, dirX, dirZ, radius, halfAngleCos, onActor?, deleteEnemyBullets, record = true, reflectSource?,
breakableDamage?, eraseSink?, eraseGoo = false, finisher = false): number` (actors hit). Order: actors (slot order; body
circle within radius + a.radius and in the cone, or the origin inside the body) -> `onActor(ctx, a)` (the damage path:
the caller damages; the sword's callbacks call `shieldStopsMelee` first) -> breakables (`meleeHitBreakables` with
`breakableDamage`; `finisher` opens a crack as SecretHow.FINISHER) -> enemy bullets (`bulletInArc`: centre within
radius and in the cone; STRIKE never; goo only with eraseGoo, quietly; each erase counted into `events.bulletsDeleted`,
pushed to the sink, and **reflected** with `reflectSource`: one player bullet back at its own speed,
MIRROR_BULLET_DAMAGE 2, MIRROR_BULLET_LIFE, `ctx.weapons.emitterId`'s) -> `record` writes the swing fields (the view's
swing fan) and `meleeSwings`. A full circle: `NOVA_HALF_ANGLE_COS` (-2). **There is no push path** (no knockback): the
only "push" is the Shieldwall's `pushBlock` event inside shieldStopsMelee. Module scratch: never re-entered. For the
Nova: `record = false` (else a sword fan is drawn), its own `onActor` (shieldStopsMelee(..., true), then damage).

### 6. Area damage for the splash

No helper (see "Splash"): the precedent is Siege Bolt's shockwave loop (builds/siege.ts:244 `slam`, :260-270).

### 7. The guard under local prediction

`predictMotion.ts` mirrors the guard's counters only for the walk (x 0.5). The guard is DRAWN from the merged weapon
state on the drawn (predicted) body: `WeaponViewController.ts:128-201` (`getDrawnPlayer` for the position, the merged
slot's `SWORD_V_GUARD` for the sector); its fx cue (`fx.guard.shield`) and the PARRY! / sparks come from the merged
state's events (fxCues.ts:640-651, nearMissEvents.ts:109). So the Nova: ring centred on the drawn Mage from the merged
`WAND_V_NOVA_TICK`, cues from the merged events, as late as the lead (MG5 / MG8).

### 8. Flurry / Storm Blade / Full Heart call sites

- Flurry: bow `bow.ts:306` `buildsFlurryArrow(ctx)` (every FLURRY_ARROW_EVERY = 6th stream arrow, `p.arrows`) and
  :315 `buildsFlurryArrowsFired`; sword `evolutions.ts:116` `buildsOnFinisher` (the crescent).
- Storm Blade: sword `duos.ts:207` `stormBladeFinisher` (from buildsOnFinisher); bow `duos.ts:218` `buildsOnArrowHit`,
  called from combat.ts:585 (piercing) and :673 (plain) for EVERY player bullet hit, counting only bow arrows
  (`bowArrowLife`: bow source + speed) into `p.bigHits` (5 -> a spark). A missile hit lands there and is ignored: MG4
  either counts the wand's missiles there (reusing the hashed `bigHits`, no new slot) or uses `WAND_V_HITS`.
- Full Heart: sword `evolutions.ts:121` (in buildsOnFinisher), bow `bow.ts:295` `fullHeartBeam(ctx, dirX, dirZ)`
  (the heavy release). The wand calls `fullHeartBeam(ctx, p.faceX, p.faceZ)` on the Nova's cast (damage: the sword's
  finisherDamage, 6).
- Bastion's full-ring guard: `swordGuardTicks` / `swordGuardSweepCos` (sword only). Ember Wake / the roll ring:
  weapons.ts:123 fires from the slot in hand (works for the wand as is).

### 9. Character screen fit numbers (three cards)

Card 232 wide (row / compact), 280 (column); gap 12; panel pad 16. Panel width: two cards 508, **three 752** (row and
compact); column 312. Card heights (reference px): row 318, compact 262, column 286; with the top-up's room 352 / 288
/ 348. Column stack: two 584 (top-up 708), **three 882 (top-up 1068)**. Measured with three cards in `character.spec`:
landscape phones (693 x 320 included, 70-125 %) compact fits above the floor; consoles and desktops at full size;
**portrait phones fail the floor** (0.591 < 0.6; with the top-up room 0.507 < 0.525). MG7's refit is the portrait
column (smaller previews, two columns, or a scroll).

### 10. Base keys of the text overrides

All exist in the placeholder (`theme/packs/placeholder/manifest.ts`): `boon.swiftStrikes.evo.desc` (+ `.archer`),
`boon.bastion.desc` (+ `.archer`), `boon.riposte.desc`, `boon.riposte.evo.desc`, `duo.stormBlade.desc` (+ `.knight`,
`.archer`), `duo.fullHeart.desc` (+ `.knight`, `.archer`), `duo.citadel.desc` (+ `.archer`), `duo.thunderGuard.desc`,
`duo.stillwater.desc`, `duo.rebuke.desc` (names no weapon: no Mage override needed), `relic.mirrorCloak.desc`; plus
`bestiary.secret.crack` (+ `.archer`). `CHARACTER_OVERRIDE_KEYS` (theme/characters.ts) lists the shipped overrides;
`l10n/context.json` needs a note per new key (MG9 / MG10).

### 11. The Nova's ALT edge and cooldown in the weapon step order

`stepWeapons` (weapons.ts:114): (1) every set's `slot.cooldown` -1 (dead players too); alive only: (2) the roll ring /
`buildsOnRollStart` on a roll's first tick; (3) the SWAP edge; (4) the slot in hand's `def.step(ctx, slot)` (runs while
rolling: the def must gate itself, as sword.ts:307 does); (5) the generic trigger: FIRE held ("hold") and
`slot.cooldown === 0` and not rolling -> `def.fire`, then `slot.cooldown = attackTicks(cooldownTicks)` (Swift Strikes /
Frenzy scale it); (6) `prevButtons = buttons`. The missiles use the generic "hold" trigger, so `slot.cooldown` is the
missile interval and **the Nova's cooldown must be its own scratch slot** (`WAND_V_NOVA_CD`). Put the Nova in `step`:
first count `WAND_V_NOVA_CD` down, then (not rolling, alive by construction) `altPressed(ctx)` (against
`weapons.prevButtons`, set at step 6) and `WAND_V_NOVA_CD === 0` -> cast and set it to novaCooldownTicks. So a press on
the tick the countdown reaches 0 casts (the plan's edge case), as the sword's guard reads `slot.cooldown` after step 1.
The Nova then precedes a missile fired the same tick. Note the countdown runs only while alive (step is skipped for the
dead); the Jackal check runs in the actors phase before all of this (see the Jackal row).

### Other findings

- Weapon `slot.v` has WEAPON_SCRATCH_SLOTS (8) slots, all hashed.
- Phase order in stepCombat (combat.ts:704): actors -> affixes -> guard list -> weapons -> bullets move -> Siege pins ->
  enemy bullet walk -> player bullet walk -> stepBuilds (procs, waves, Soul Swarm's steering in stepEvolutions) ->
  contact damage. Soul Swarm's steering lives in stepBuilds (builds runs only); the missiles' phase (MG2) sits between
  the player bullet walk and stepBuilds.
- The builds novas (Overflowing / Bulwark, evolutions.ts:243) erase without the sink, points or braces.
- `shieldStopsMelee(ctx, a, finisher)` uses `ctx.player`'s position for the front test: in co-op the Nova must run with
  the caster bound (the weapons phase already binds each player).

## MG1 (as built)

**Built** (2026-11-30): the Mage's row, the wand's id, `requires` as an any-of list; the Mage exists for the sim, the
run configs, the server's checks, the analytics catalogue and the theme, and is **not shown or pickable** yet.

- `sim/combat/weapons/loadout.ts`: `WAND_WEAPON_ID = "weapon.wand"` and `PORT_WEAPON_IDS = [WAND_WEAPON_ID]` (the port's
  own weapons, sorted after every web id). **Deviation: the wand is registered now**, as a stub
  `weapons/defs/wand.ts` (`WAND`: ranged, `cooldownTicks` 0, `damage` 2, `fire` returns false, no `step`), imported last
  in `defs/index.ts`: the Mage's loadout must resolve wherever a state is built from it (the per-character eligibility
  specs, `characterOfWeapons`, predictMotion's and the stage specs' loops over CHARACTER_IDS). **MG2 fills it** (keep the
  export name `WAND` and the file). Indices: bow 0, sword 1, test 2, test.melee 3, **wand 4** (characters.spec pins all
  five). The golden specs (`sim/runPlayer|runBoss|runBullets|runFull.spec.ts`, `sim/constants.spec.ts`) now check the
  registry is the fixture's `weaponIds` followed by `PORT_WEAPON_IDS` (the web indices unchanged).
- `shared/characters`: `CharacterId = "knight" | "archer" | "mage"`; `MAGE_HEARTS_MAX_DELTA` -3; the row `{ id: "mage",
  visualId: "class.pyromancer", loadout: [WAND_WEAPON_ID], traits: { ...NEUTRAL_TRAITS, heartsMaxDelta: -3 } }` (the
  Knight's roll); `STARTER_CHARACTERS` unchanged (the Knight). New **`SHOWN_CHARACTERS`** (CHARACTER_IDS without the
  Mage): what the menus show (see below).
- `requires: ReadonlyArray<string>` on BoonDef / RelicDef, read as any of (`eligibility.ts` `carriesAnyWeapon`, used by
  boonEligible / relicEligible / eligibleBoonMask). `REQUIRES_BOW` = [bow] (Piercing Arrows, Ballista), `REQUIRES_GUARD`
  = [sword, wand] (Riposte, Mirror Cloak) in progressionData.ts.
- Pools: Knight 18 boons (11 classic) / 16 duos / 4 relics, Archer 19 (12) / 17 / 3 (unchanged), **Mage 18 (11) / 16 /
  4** (the plan's count; the Knight's pool exactly).
- **Codex** (forced: it read `requires` as one weapon and threw for a weapon two characters carry): `CodexEntry.requires`
  is now the list of characters who can find the entry (CHARACTERS order; a duo the characters both boons allow);
  `codexRequiresKey(characters)` gives `codex.requires.<c>` or `codex.requires.<a>.<b>`; `CODEX_REQUIRES_CHARACTERS` +
  "mage", `CODEX_REQUIRES_GATES` = [[knight, mage]]; two new required strings `codex.requires.mage` ("Mage only") and
  `codex.requires.knight.mage` ("Knight and Mage only") with l10n context. The detail panel's tag shows only the
  SHOWN_CHARACTERS of a gate, so Riposte still reads `Knight only` until MG7.
- **Records over CharacterId** (forced by the union): `cosmetics/items.ts` `DYE_SLOTS.mage = "dye.mage"` (a new
  `CosmeticSlot`, NOT in `COSMETIC_SLOTS` and with no items until MG11), `theme/cosmetics.ts`
  `COSMETIC_DYE_SETS.mage = "class.pyromancer"`; `run/testing/characterTune.ts` `fighterModeOf("mage")` throws (MG12
  adds her fighter).
- **Theme (placeholder wording, MG9 refines)**: `class.pyromancer.name` "Mage"; `character.mage.line.1` "Wand: slow
  missiles that seek their target and burst.", `.2` "Arcane Nova clears the bullets around you." (required, in
  REQUIRED_STRING_KEYS); `THEME_CHARACTER_IDS` + "mage"; l10n/context.json notes for the four new keys and the
  pyromancer name's note rewritten.
- **Kept off the menus (deviation, minimal UI)**: with the Mage in CHARACTERS the character screen grew a third card
  (an `unavailable` one: no unlock row) and its portrait fit failed (MG0 numbers), the Armory listed her Vigor line and
  the Codex tagged Riposte `Knight and Mage only`. `SHOWN_CHARACTERS` now feeds `view/menu/character.ts` (cards, focus,
  layout count), `characterLock.ts offeredCharacters`, `armory.ts` (Vigor's lines) and `view/codex/screen.ts` (the tag),
  so every menu is exactly as before. **MG7 drops the filter** (SHOWN_CHARACTERS = CHARACTER_IDS, or removes it) with the
  three-card refit; `characters.spec` pins `SHOWN_CHARACTERS` = [knight, archer] and `character.spec` the cards.
- **Locked**: no `character.mage` catalogue row (MG6 adds it): `characterUnlock("mage")` is undefined, so
  `statusOwns` / `ownsCharacter` refuse her (run starts, Readies); `wallet/catalog.spec.ts` asserts exactly that (MG6
  replaces the assertion).
- **Analytics** (derived from CHARACTER_IDS): RunRecap field03 13 -> 17 values (7 x 11 x 17 = 1,309), RunDuration
  field01 3 -> 4; the 8,000 total still holds (analyticsCatalog.spec). MG6 need not recount these.

Specs changed: `characters.spec` (the table for three, the Mage's row, the wand's index 4, the any-of tags,
`carriesAnyWeapon`, the pools of all three, a three-character party), `run/characterOffers.spec` (the Mage over 2,000
runs per policy: never a bow item), `sim/progression/eligibility.spec` (a wand-only player: the sword's pool and Mirror
Cloak), `codex/catalog.spec` (gates as lists, every gate's tag a codex string), `theme/codex.spec` (59 strings, the
gates' keys), `theme/characters.spec` (the Mage's lines and name), `theme/cosmetics.spec` (dye measurements for
characters with dyes: not the Mage), `cosmetics.spec` (the Mage's slot empty), `wallet/catalog.spec` (no Mage unlock
before MG6), `onboarding/analyticsCatalog.spec` (the recounts), `view/menu/character.spec` (cards = SHOWN_CHARACTERS),
the five golden weapon-list checks.

`docs/FACTS.md` regenerated: analytics combinations 6,052 -> 6,361 of 8,000, REQUIRED_STRING_KEYS 698 -> 702.

**Ran** (after MG1, build of the final tree): `run/mageLock` 9 / 9 (**no hash moved**); `sim/golden` (golden, goldenVault,
payouts), `sim/determinism`, `sim/combat.determinism`, `sim/hash`, `sim/constants`, `sim/progression` (eligibility,
progression, progression.party), `sim/oneWeapon`, `sim/weapons`, `sim/runPlayer` / `runPlayerDungeon` / `runBoss` /
`runBullets` / `runFull`, `sim/drops/boosts`, `run/characterOffers`, `run/characterRuns`, `shared/characters`,
`lockstep/predictMotion`: 26 suites, 288 tests passed. `shared/theme`, `shared/view`, `shared/codex`,
`shared/cosmetics`, `shared/wallet`, `shared/onboarding`: 333 suites, 4,199 tests passed. `sim/builds`, `run/tutorial`,
`sim/tutorial`, `run/buildsPool`, `run/buildsOffers`, `run/legendariesOffers`: 24 suites, 312 tests passed. Also
`shared/lobby`, `shared/settings`, `run/archerUnlock`, `run/looks`, `run/runSessions`, `run/upgrades`,
`run/recapAnalytics`, `run/dailyAnalytics`, `run/stageInput`: passed. `typecheck`, eslint and prettier on every changed
file, `check:docs`, `docs:check`, `check:locals` (none at or above 185), `check:kvnames`, `check-asset-ids`,
`facts:check` (after `npm run facts`), `test:l10n` (36), `l10n:check` (0 errors): clean. **Not run**: the full suite /
`npm run verify` (16 h here, per the brief), the AR13 census specs (`sim/archer.*`, `run/archer.*`; they iterate
TUNE_CHARACTERS, which MG1 does not change).

## MG10 (as built)

**Uploaded (2026-11-30, owner):** all 21 `pyromancer-*.png` (7 sheets, 7 outlines, 7 dye sheets) and `bullets-3.png`
(her missile, MG8); their IDs are in `packs/vale/assetIds.ts`. The bundled vale pack now draws `class.pyromancer` as her
sprite set with both wand animations, the rim and the robe dye, and her missile from `bullets-3.png` (`vale.spec`,
`valeBullets.spec` pin it). Studio item 3 is the next check.

**Moved (2026-11-30, owner):** the owner unzipped the whole pack as `art/vendor/2D HD Character pack 1 V1.2/` (all nine
characters), so the set reads `6Mage` there in place: `source.dir` is `2D HD Character pack 1 V1.2/6Mage` and the lock's
448 entries moved to that prefix with the same hashes (compared entry by entry; no other entry changed). Rebuilt with
`--only class.pyromancer` from the new path after the prep step: `layout.ts` and all 21 `art/upload/pyromancer-*.png`
byte-identical to the build below. Where this section says `art/vendor/smallscale-mage/`, read the pack folder.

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
`node scripts/art/prep-smallscale-letters.js "art/vendor/2D HD Character pack 1 V1.2/6Mage" Run`. Per facing it moves every angle-named file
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


## MG6 (as built)

**Built** (2026-11-30): the Mage end to end on the server side, her unlock in the wallet, the robe's dyes in the
catalogue (MG11's wiring), the analytics, `DAILY.ruleset` 27. No sim, dungeon, lockstep, hash or fixture change; the
character screen and the lobby UI are untouched (MG7).

**Runs, sessions, lobbies, telemetry, boards: no code change was needed.** MG0's list was right that every reader is
typed by `CharacterId` and checks ids with `isCharacterId`: `partyCharacters` / `withCharacters`, `sessionCharacters`,
`lockedCharacterReason`, `Lobbies.setReady` / `lockedPickReason`, `accessOwnsCharacter`, `RunTelemetry.character`,
`RunRecap` field03 / `RunDuration` field01 (derived from CHARACTER_IDS since MG1), the board entries' `classId`
(RunSessionService copies `s.characters[i]`), the remotes' Flamework guards (generated from the union at build). So the
work is the wallet row and the specs that prove the Mage goes through every path. The dev world is played on the
client only (SERVER_REFUSED_WORLDS) and solo only: a Mage there is a `characterRuns` case, not a server one.

**Wallet** (`shared/wallet`):
- `ARMORY_CATALOG` gains `character.mage` (`unlock`, tiers `[6]` = 1,200 Silver, `character: "mage"`, no sim lever)
  **at the very end, after the cosmetics' block** (append only: no existing row moves). Note for later features: the
  cosmetics' block is COSMETIC_ITEMS' spread, so a cosmetic appended later lands before `character.mage` in the order
  lock (catalog.ts says so); no stored value is an index (wallets and SKUs are ids).
- `ownsCharacter` / `characterUnlock` / `SilverAccess` need nothing: with the row, an empty wallet refuses her
  (`locked_character` at a start, `lockedCharacter` at a Ready, a cancelled countdown), her buyer plays her, owning the
  Archer does not give her (and her unlock does not give the Archer). `nextGoals` now lists her as the dearest goal
  (1,200) once everything cheaper is owned.
- The Silver top-up is generic (`characterLockState` / `topUpOfferNow` find a character by `characterUnlockId`): the
  Mage at 500 Silver gets a Chest (300 left over), at 0 the Hoard. Only comments named the Archer's card
  (`SILVER_TOPUP` in config.ts, `SilverShop` field02 in shopAnalytics.ts): reworded.
- Analytics: `ArmoryPurchase` (field01 `character.mage`, field02 `tier6`) and `Purchase` (`unlock` / `silver` /
  `character.mage`; her Prismatic Robe `cosmetic` / `robux`) come from the catalogue. The analytics catalogue's
  combinations **6,361 -> 6,761** of 8,000 (+320 ArmoryPurchase: 10 more items x 8 tiers x 4 levels; +80 Purchase:
  10 x 4 kinds x 2 currencies); economy SKUs 58 -> 68 of 100. RunRecap / RunDuration unchanged since MG1.
- `WALLET_FAKE_DRESSED` (the `dressed` fake) equips `dye.mage.prismatic` too; the `KV_FakeWallet` example names
  `character.mage:1`.

**The robe's dyes (MG11's note, items 1-6)**:
- `shared/cosmetics`: `COSMETIC_SLOTS` gains `dye.mage` after `dye.archer`; COSMETIC_ITEMS appends at its end
  `dye.mage.frost` 2, `.ivory` 2, `.teal` 3, `.verdant` 3, `.cobalt` 4, `.amethyst` 4, `.bronze` 5, `.scarlet` 6,
  `.prismatic` 8 (`prismatic: true`). (`DYE_SLOTS.mage` and `COSMETIC_DYE_SETS.mage` were MG1's.)
- `shared/theme/cosmetics.ts`: the eight hexes of MG11's table (Cobalt `#4068e8`, Bronze `#f0a050` brightened, the rest
  the Archer's), `PRISMATIC_STOPS["dye.mage.prismatic"]` = Bronze `#f0a050`, Verdant, Teal, Frost, Ivory.
  `theme/testing/cosmeticReport.ts` `dyeCharacter("dye.mage")` = mage. **cosmeticReport passes every rule on both
  bundled packs for all nine** (theme/cosmetics.spec; the undyed robe's floor contrast is under 3 : 1, so her bar is its
  own contrast like the Archer's; asserted).
- Strings (placeholder pack + `l10n/context.json`): `cosmetic.slot.dye.mage` "Mage dye", `cosmetic.dye.mage.<c>.name`
  "Frost Robe" .. "Scarlet Robe", "Prismatic Robe"; and the unlock's `armory.item.character.mage` "The Mage",
  `armory.desc.character.mage` "Unlocks the Mage: seeking missiles and the Arcane Nova." (`ARMORY_ITEM_IDS` +
  `character.mage`). REQUIRED_STRING_KEYS 702 -> 714.
- **The Prismatic Robe has no game pass**: nothing in `COSMETIC_PASSES`, so it is **off sale** live (never sold for
  Silver: CSD13). New `COSMETIC_PASSES_TO_CREATE` = `["dye.mage.prismatic"]` (passes.ts) records it; passes.spec keeps
  every Robux-only item in exactly one of the two lists. **Owner:** create a "Prismatic Robe" pass in Creator Hub >
  Monetization > Passes, put its id in `COSMETIC_PASSES` under `ROBLOX_DUNGEONS_GAME_ID` and remove it from
  `COSMETIC_PASSES_TO_CREATE`. Studio's `KV_FakePasses` sells it like the others.
- Not done here: the upload of the seven `pyromancer-*-dye.png` (MG11 item 7; MG10's upload).

**Kept off the menus until MG7 (deviation, as MG1 did).** With her row and her dyes in the catalogue, the Armory would
list `The Mage` (buyable for 1,200) in Unlocks and a `Mage dye` group in Cosmetics before the character screen shows
her. New `armoryItemShown(it)` (view/menu/armory.ts): an item is listed unless it is the unlock or a dye of a character
outside SHOWN_CHARACTERS; `armoryRows`, `armoryCosmeticEntries` and `affordableKeys` (the main menu's badge) use it.
The client's `SilverShopController.topUpPricesWanted` loops SHOWN_CHARACTERS instead of CHARACTER_IDS (else a hidden
Mage card would make the character screen read the shop's prices). The server sells everything (a client that owns
her, e.g. through `KV_FakeWallet`, is accepted at a start and a Ready). **MG7, when it shows her:** these two readers
follow SHOWN_CHARACTERS automatically; the specs that say "not the Mage until MG7" (armory.spec, view/menu
cosmetics.spec, topUp.spec's `locks`) then need the Mage's rows. Left as is: the Silver recap's next goal
(`WalletStatus.goals[0]`) can name "The Mage" for a player who owns every cheaper item before MG7.

**DAILY.ruleset 26 -> 27** (MGD10; history comment in daily/config.ts; daily.spec pins 27). The ruleset is only the
daily boards' scope (`d<day>_r27`): it is in no seed and no hash, so **the replay lock's daily cases did not move**
(`daily.knight` / `daily.archer` build their setup from `LOCK_DAILY_SEED` directly) and nothing was re-recorded. The
all-time boards stay `_v1` (no board name changed). The decision log entry is MG13's.

**Specs added / changed**: `run/characterRuns` (endless / daily / dev solo as the Mage; endless and daily co-op Mage +
Knight + Archer + Mage with each player's loadout and traits; dev with a Mage and with Both weapons; the tutorial stays
the Knight's for a Mage pick; M1 worlds ignore a Mage pick; `withCharacters` / `partyCharacters`; a Mage run and a
Knight + Archer + Mage party replayed from fresh setups hash alike every tick, the Mage's differing from both others),
`run/runSessions` (a Mage session's setup = the client's; its run validates with telemetry `mage`; Archer- and
Knight-built runs offered to it and a Mage-built run offered to an Archer session are `hash_mismatch`; the Daily as the
Mage, the same seed as the Archer's; `Mage` / `MAGE` / `wizard` / `pyromancer` / `class.pyromancer` refused
`bad_request`, a party with one `bad_party`; a lobby party of Mage + Archer + Mage validates, the Mages built as Archers
rejected), `run/archerUnlock` (the Mage unlock: endless and Daily, the Archer not enough and vice versa, an unknown
wallet, party re-checks), `lobby/lobbies.unlock` (a locked Mage pick refused, an owned one readies, unknown ids
`badRequest`, a Mage who lost ownership cancels the countdown, a Mage + Archer party starts with its picks),
`wallet/catalog` (order lock, `character.mage:unlock:6`, 1,200, every non-Knight has an unlock, the `dye.mage` band,
three Robux items), `wallet/doc`, `wallet/book` (bought once for 1,200, `poor` at 1,199, `maxed` after),
`wallet/transforms` (goals), `wallet/passes`, `wallet/fake`, `wallet/analytics`, `wallet/purchaseAnalytics`,
`cosmetics/cosmetics`, `theme/cosmetics`, `view/cosmetics/cosmetics`, `view/menu/armory`, `view/menu/cosmetics`,
`view/menu/topUp`, `view/menu/topUpGuards`, `daily/daily`. `docs/FACTS.md` regenerated.

**Ran** (build of the final tree): `run/characterRuns`, `run/runSessions`, `shared/lobby`, `run/archerUnlock`,
`shared/wallet`, `shared/cosmetics`, `shared/daily`: 28 suites, 387 tests passed; `shared/theme`: 71 / 834;
`shared/onboarding`, `shared/codex`, `shared/settings`, `shared/leaderboard`, `shared/characters`, `run/recapAnalytics`,
`run/dailyAnalytics`, `run/looks`, `run/upgrades`, `run/characterOffers`: 29 / 440; `shared/view`: 231 / 2,992 (after
the last change; `view/menu` + `view/silver` 24 / 386 again); **`run/mageLock` 9 / 9, no hash moved**. The merge
sanity check before any change (`shared/theme`, `view/mageArt`, `shared/cosmetics`, `view/cosmetics`,
`theme/cosmetics`): 74 / 855 passed (the dyeMeans warning did not fire: MG1's guard kept the Mage out until her slot
joined COSMETIC_SLOTS). `tsc --noEmit`, eslint and prettier on every changed file, `check:docs`, `docs:check`,
`check:locals` (none at or above 185), `check:kvnames`, `check-asset-ids`, `npm run facts` (then `facts:check` clean),
`test:l10n` (36), `l10n:check` (0 errors): clean. **Not run**: the full suite / `npm run verify` (per the brief), the
sim suites (no sim or dungeon file changed), the AR13 census specs, Studio (a Mage start and Ready with a fake wallet
that owns her, the Armory unchanged).

## MG2 (as built)

**Built** (2026-11-30): the wand's FIRE, the shared steering helper, the missile phase and the burst. Gameplay for the
Mage only; every Knight / Archer replay and golden fixture steps exactly as before (the lock below).

- **Data** `sim/combat/weapons/defs/wandData.ts` (new): `WandData` / `WAND_DATA` with the plan's numbers (missileTicks
  = cooldownTicks 24, damage 2, missileSpeed 9, missileLife 1.4, missileTurn 0.25, missileSeekRange 7, splashRadius 0.6,
  splashDamage 1, novaRadius 2.4, novaDamage 3, novaCooldownTicks 240) plus **`novaPieceDamage`** (MG3: the toughest
  clutter piece's hp, so the Nova breaks every barrel and crate it reaches). Scratch `WAND_V_NOVA_CD` 0,
  `WAND_V_NOVA_TICK` 1 (MG3 fills them). `WAND_MISSILE` (1 @ 0, PLAYER, no pierce). `wandBulletSource()` (index + 1 =
  5), **`isWandMissile(payload, vx, vz)`**: kind PLAYER + the wand's source + the missile's squared speed within
  `ARROW_SPEED_TOLERANCE` (`bowArrowLife`'s test; orchestrator decision 3), and the view helpers `wandNovaCooldown(slot)`
  (1 at the cast, 0 ready) / `wandNovaReady(slot)`.
- **The def** `defs/wand.ts`: the stub's `WAND` filled; trigger `hold`, `fire` launches `WAND_MISSILE` from the muzzle
  (`PLAYER_MUZZLE_OFFSET`) along the facing. The generic trigger gives the first missile on the press tick, one per
  `attackTicks(24)` after (Swift Strikes / Frenzy), never while rolling. No `moveMultiplier`, no `spacing`.
- **Steering** `sim/combat/steer.ts` (new) `steerToward(ctx, i, pos, turn, range2, exclude)`: Soul Swarm's
  `steerVisit` body moved verbatim (nearestEnemy, then the same arithmetic in the same order). `builds/evolutions.ts`
  `steerVisit` now builds its exclusion and calls it with `SOUL_SWARM_TURN` / `SOUL_SWARM_RANGE2`.
- **The missile phase** `sim/combat/missiles.ts` (new), **6a of stepCombat**, right after both collision walks and
  before stepBuilds. combat.ts `playerBulletHit`'s plain actor loop calls `missileStruck` after the damage (one payload
  compare for every other bullet); a missile hit queues (struck actor, its centre, owner, kill generation).
  `stepMissiles`: the bursts in hit order, then (only when `wandCarried(state)`: some player has the wand in a set) every
  live missile steers (`steerToward`, missileTurn, missileSeekRange, nothing excluded). The queue is module scratch,
  tagged with its state and tick (a queue from a tick that threw is dropped). combat.ts imports the module as one
  namespace (`import * as Missiles`): the module was at exactly 150 top-level locals and is now 151 (`docs/FACTS.md`
  regenerated).
- **The burst**: every other live actor (slot order, never the struck one, never one spawned this tick) whose centre is
  within splashRadius of the **struck enemy's centre** takes `playerHitDamage(owner, splashDamage)`; the owner bound
  (co-op), `ctx.procGen` = the missile's kill generation (0), procCause NONE, so a burst kill procs as the missile's
  own (spec: Chain Spark's sparks identical). A guarding Shieldwall facing the burst blocks it like a swing: new
  `shield.ts` **`shieldBlocksBurst`** (block event, engage, no damage, never a guard break). No bullet, no erase, no
  breakables, not a heavy hit. A wall, a piece or a shield consumes a missile before any actor: no burst.
- Exports: `steerToward`, `wandCarried` (combat barrel); `WAND_DATA`, `WAND_MISSILE`, `WAND_V_NOVA_CD`,
  `WAND_V_NOVA_TICK`, `isWandMissile`, `wandBulletSource`, `wandNovaCooldown`, `wandNovaReady`, `WandData` (weapons
  barrel).

**Deviations.** (1) The burst is centred on the struck enemy's centre, not the bullet's position at the hit: Siege
Bolt's slam precedent, and the Verify line measures distances from the struck enemy (a missile overlaps a body
anywhere within radius + 0.15, which would make "0.5 from the struck one" depend on the approach). (2)
`missileSeekRange` is the table's 7; the table's "Compare" says Soul Swarm's range, which is 8 (`SOUL_SHARDS_RANGE`).
MG12 may revisit. (3) `novaPieceDamage` added (see MG3).

**For later tasks.** A Mirror Cloak reflection off the Nova carries the wand's source; it is told apart from a missile
only by speed, so an enemy bullet whose speed is within 1e-6 (relative) of 9 would, reflected, steer and burst.
(**Corrected by the review, "Review fixes (as built)" 1:** this note claimed no enemy bullet flies at 9; the sniper's
`shot(9)` does, unscaled on endless floor 1 and outside endless. The reflections now carry their own source,
`WAND_REFLECT_SOURCE`, and are never missiles.) Storm Blade's missile count (`WAND_V_HITS` in the plan) is not defined: MG4 picks it (or reuses `bigHits`).

Specs: **`sim/wand.spec.ts`** (12): the weapon ids `[bow, sword, test, test.melee, wand]` and the wand's 4 / source 5,
`wandCarried` (the wand loadout yes, `DEFAULT_LOADOUT` no); the cadence (missiles on ticks 0, 24, 48, 72, 96; along the
facing, the wand's source, damage 2, no pierce, speed 9); Swift Strikes (the interval equals `attackTicks`, shorter
than 24); with no enemy a missile flies straight, gone after 84 ticks within 12.6 tiles; one launched past an enemy
turns onto it (speed kept, never more than atan(0.25) a tick) and hits it; an enemy beyond 7 never steers it; the burst
(the struck one 98, one 0.5 beside it 99, one 0.7 behind 100); a wall consumes a missile with no hit; a burst kill's
Chain Spark generations equal a missile kill's; `isWandMissile` against the Ember Wake speed, other speeds, sources
and kinds; a wand-source bullet at another speed neither steers nor bursts; two 400-tick runs hash alike every tick.

**Ran** (build of the final tree): `run/mageLock` 9 / 9 (**no hash moved**); `sim/golden` (golden, goldenVault,
payouts), `sim/determinism`, `sim/combat.determinism`, `sim/hash`, `sim/constants`, `sim/runPlayer` /
`runPlayerDungeon` / `runBoss` / `runBullets` / `runFull`: 13 suites, 120 tests passed. `sim/builds` (Soul Swarm in
`evolutions.spec`), `sim/secrets`, `sim/bulwark`, `sim/jackal`, `sim/mender`, `sim/weapons`, `sim/oneWeapon`,
`lockstep/predictMotion`, `shared/characters`: 31 suites, 418 tests passed. `sim/wand` 12 / 12. After the last edit
(the namespace import and the queue tag): `sim/wand`, `run/mageLock`, `sim/builds/evolutions`, `sim/determinism`,
`sim/combat.determinism`, `sim/hash`: 6 suites, 93 tests passed. eslint / prettier on every changed file,
`check:docs`, `check:locals` (none at or above 185), `check:kvnames`, `check-asset-ids`, `facts` (regenerated).
**Not run**: the full suite / `npm run verify` (16 h here, per the brief).

## MG3 (as built)

**Built** (2026-11-30): the Arcane Nova (code `nova`; the plan's "Flame Nova", MGD14), the wand's ALT. Gameplay for the
Mage only; the replay lock and every golden fixture unchanged.

- **The cast** (`defs/wand.ts` `step`, before the generic trigger, so a Nova precedes a missile fired the same tick):
  `WAND_V_NOVA_CD` counts down first (only while the Mage is alive with the wand in hand: `step` runs then), then, not
  rolling, an ALT press edge with the cooldown at 0 casts: `WAND_V_NOVA_CD` = 240, `WAND_V_NOVA_TICK` = tick + 1. A
  press on the tick the countdown reaches 0 casts; a press on cooldown, while rolling or dead does nothing at all (no
  erase, feed, damage or flash tick).
- **The sweep**: ONE `sweepArc` around the Mage, full circle (`NOVA_HALF_ANGLE_COS`), reach `novaRadius` 2.4,
  `record` false (no swing fan, no `meleeSwings`), goo erased quietly, `reflectSource` = the wand's source with Mirror
  Cloak, breakables at `novaPieceDamage`, `finisher` true with the new `crackHow` = **`SecretHow.NOVA`**.
  - Actors (`hitNova`): `shieldStopsMelee(..., true)` first (a guarding Shieldwall facing the Mage: guard broken, no
    damage); then `jackalNovaStop` (new, `jackal.ts`: a living Jackal in `JACKAL_LUNGE` is staggered exactly as by a
    guard: `JACKAL_STAGGER`, staggerTicks, one guardX / guardZ / guardPlayer entry at the Jackal's rim toward the caster,
    no points; orchestrator decision 5); then `playerHitDamage(novaDamage)` to every one (the staggered Jackal too). A
    Mender's channel is cut by the hit (its `onHit`, as any hit; a missile's too).
  - Bullets: the guard's rules (goo quietly, STRIKE never, HOOK as any bullet), each erase through the guard's erase
    sink (ScoreEvents.guardX / guardZ, one `guardPlayer` each), **`scoreGuardCancels` (GUARD points)** and
    `tutorialOnGuardCancels` (orchestrator decision 1).
  - Builds, as a guard that starts and ends on the cast tick (MG0 finding 4): `buildsOnGuardCancels(..., starting =
    true)` (Bastion's room brace total, Citadel, Stone Heart), `buildsOnRiposteGuard(ctx, cancels, true, guardFrom,
    braced)` and at once `buildsOnGuardEnd` (the counter-wave). Calling the guard's three hooks is the Nova's guard
    semantics, so Riposte, Counterstrike, Thunder Guard, Stillwater, Rebuke and Mirror Cloak already work off the
    Nova; **MG4 specs them for the Mage** (only the brace and Mirror Cloak's source / direction are specced here).
  - Breakables: `novaPieceDamage` = the toughest clutter piece's hp (4, the crate's), so every barrel and crate in
    reach breaks as a player's MELEE break (points, Silver, loot, the Goldling's hiding piece releases it, Wrecker's
    owner credit); a chest is never hit.
- **Secrets** (orchestrator decision 2, no fallback needed): `SecretHow.NOVA = 4` appended. `SecretsState.byHow` was
  created with `SECRET_HOW_COUNT` (4) entries and hashed with its length, so a fifth entry for every run would move
  every Knight / Archer hash: instead `openCrack` grows `byHow` to the way's index on its first open (`while size <= how
  push 0`), and `SECRET_HOW_COUNT` stays 4 (documented: the entries a run starts with; read `byHow[how] ?? 0`).
  `meleeHitBreakables(..., finisher, how = FINISHER)` and `sweepArc(..., finisher, crackHow = FINISHER)` gained the
  opener's `how` (every existing caller unchanged). The only text keyed by `how` is the `KV_Debug` log line
  (`view/secrets/news.ts` HOW_NAMES + `"nova"`); no player-facing string needed one (the recap and toasts do not
  name the opener). The first-knock card's `bestiary.secret.crack.mage` stays MG9's.
- **For the view (MG8)**: `WAND_V_NOVA_TICK` (changes on a cast: flash, ring, sound), `wandNovaCooldown(slot)` (1 at the
  cast falling to 0) and `wandNovaReady(slot)` in `wandData.ts`. The parry sparks / PARRY! / contribution parries come
  from the existing guard feed with no view change; the guard's shield cue (`fx.guard.shield`, keyed off
  `SWORD_V_GUARD`) does not fire for a Nova: MG8 adds the Nova's own cue.

**What MG4 still has to do**: specs for the Riposte family and Mirror Cloak off the Nova (wired here through the
hooks); Flurry's missiles in threes; Storm Blade's missile count (`WAND_V_HITS` or `bigHits`); Full Heart's beam on the
cast (`fullHeartBeam(ctx, p.faceX, p.faceZ)` in `castNova`); Bastion's text and the `.mage` text overrides. Two notes:
Bastion's `braceCount` (the current guard's count, Rebuke's damage) restarts with every Nova; Mirror Cloak's
reflections carry the wand's source and are told from missiles only by speed (MG2's note; since the review, their own
source: "Review fixes (as built)" 1).

**Deviations.** `novaPieceDamage` (a data field the plan did not list) so the Nova "breaks" pieces as the rules table
says (`novaDamage` 3 would only crack a crate). The parry entry for a staggered Jackal sits on the Jackal's rim toward
the Mage (the guard's sits on the player's rim: the guard stop happens at contact, the Nova's at range).

Specs: **`sim/nova.spec.ts`** (13): the cast (cooldown 240, flash tick 1, a held ALT never recasts, the fraction 1 /
0.5, no swing recorded); a press at countdown 1 does nothing, the press as it reaches 0 casts (tick 240); a roll eats
the press, after it a press casts; dead, nothing; damage to bodies reaching into the ring in front, behind and to the
side, none beyond; the erase rules (3 counted of 6: two plain, the HOOK; goo gone quietly; the STRIKE and the one
beyond left; 3 guardX, guardPlayer [0, 0, 0], 3 GUARD awards); Bastion's brace from one Nova through 10 bullets; a
Shieldwall facing the Mage broken (staggered, full hp), one facing away hurt; a lunging Jackal staggered with one parry
entry and hurt, a non-lunging one only hurt; three pieces in reach broken (3 BREAKABLES awards), one beyond intact, the
Goldling's piece releasing it; a channelling Mender cut by a Nova and by a missile; co-op (a Nova erases only in its
caster's reach; a bullet two Novas reach counted once, by player 0); Mirror Cloak's reflections (the wand's source,
flying back, never missiles); two 600-tick runs hash alike. **`secrets/openers.spec.ts`** + 3: a Nova whose ring
reaches the crack opens it (`NOVA`, credited to the Mage, `byHow` [0, 0, 0, 0, 1], no breakable points, SECRET
points); one from beyond does nothing; missiles knock and never open.

**Ran** (build of the final tree): `run/mageLock` 9 / 9 (**no hash moved**); `sim/golden` (golden, goldenVault,
payouts), `sim/determinism`, `sim/combat.determinism`, `sim/hash`, `sim/constants`, `sim/runPlayer` /
`runPlayerDungeon` / `runBoss` / `runBullets` / `runFull`, `sim/wand`, `sim/nova`: 15 suites, 145 tests passed.
`sim/builds` (Soul Swarm, Riposte, Bastion), `sim/secrets` (openers 17 with the 3 new, secrets), `sim/bulwark`, `sim/jackal`,
`sim/mender`, `sim/weapons`, `sim/oneWeapon`, `lockstep/predictMotion`, `shared/characters`, `sim/breakables`,
`run/secrets`, `view/secrets`, `play/secretsView`, `silver/earn`: 39 suites, 499 tests passed. eslint / prettier on
every changed file, `typecheck`, `check:docs`, `docs:check`, `check:locals` (none at or above 185), `check:kvnames`,
`facts:check` (up to date). **Not run**: the full suite / `npm run verify` (16 h here, per the brief).

## MG4 (as built)

**Built** (2026-11-30): the builds for the Mage. Gameplay for the Mage only; the replay lock, every golden fixture and
the Knight's / Archer's own build specs unchanged.

- **The guard-side items off the Nova** (MG3 wired them; MG4 specs them, no code change): the Nova calls the guard's
  three hooks as a guard that starts and ends on its cast tick, so **Riposte** sends its wave on the cast tick (count =
  that Nova's erases, the cap 6 / 10, nothing for a Nova that erased nothing, each Nova its own count), **Counterstrike**
  its ring and returns at 5+ (4: the crescent), **Thunder Guard** one spark per erased bullet from where it was, **at
  most THUNDER_GUARD_MAX (8) a cast** (the guard's cap is per guard tick and the Nova is one tick: a Knight's 18-tick
  guard can spark more; kept, the same rule; MG12 measures), **Rebuke** the full ring instead of the forward wave when
  the Nova braced (and at once on a Mage's roll brace, weapon-free as before), **Mirror Cloak** one reflection per
  erased bullet at its own speed the opposite way with the wand's source, never a missile (the Knight's guard gives the
  same reflections with the sword's source). (Since the review: `WAND_REFLECT_SOURCE`, "Review fixes (as built)" 1.) `builds/riposte.ts`'s file comment now says so.
- **Stillwater (read)**: the window is measured from the recorded cut (`stillTick`), not from a guard's start or length,
  and the restore needs one guard tick with cancels >= 1 inside it: a one-tick guard satisfies it as designed, **no
  adaptation**. The one interaction: the Nova's 240-tick cooldown is longer than the 180-tick window, so a Nova cast in
  the 59 ticks before a hit cannot come back in time (a Nova cast 60+ ticks before is ready on the window's last tick at
  the latest; specced at 60 / 59). The Knight's guard (60-tick cooldown) never meets this. Recorded for MG12.
- **Flurry** (`wand.ts` `fire`): with builds, `buildsFlurryArrow(ctx)` counts every missile in the player's **existing
  `arrows` counter** (the bow's; no loadout carries both, and only the wand's `fire` adds to it for a Mage, so no Knight /
  Archer count or hash moves) and every FLURRY_ARROW_EVERY-th (6th) missile is **`WAND_FLURRY_MISSILES`** (new,
  `wandData.ts`: WAND_MISSILE as FLURRY_ARROW_COUNT @ FLURRY_ARROW_SPREAD, 3 @ 0.12). `arcTrig(3, 0.12)` resolves to
  the web table's `weapon.test` volley row: **no `arcTablePort.ts` row** (specced). The three are missiles (speed 9,
  the wand's source): they home and burst like any. The event: `buildsFlurryArrowsFired(ctx, x, z, n, kind)` gained a
  `kind` parameter (default ARROWS: the bow's call unchanged) and `FlurryKind.MISSILES` (2) is new (the view draws every
  kind alike).
- **Storm Blade** (`duos.ts` `buildsOnArrowHit`): a hit that is not a bow arrow but `isWandMissile` counts in the
  **existing `bigHits`** (every 5th sparks; the body moved into `stormBladeHit`, shared with the arrows). Reused, not a
  `WAND_V_HITS` scratch slot: `bigHits` is per player and already hashed, only a wand carrier's missiles reach the new
  branch (a Knight's or Archer's player bullets never carry the wand's source), so every existing count and hash is as
  before, and no weapon scratch slot is spent (the plan's `WAND_V_HITS` is not added). Conductor stays the bow's
  (missiles never pierce). A Mirror Cloak reflection off the Nova (wand source, its own speed) is not a missile and
  never counts (specced).
- **Full Heart** (`wand.ts` `castNova`): after the sweep and the guard hooks, `fullHeartBeam(ctx, p.faceX, p.faceZ)`:
  every cast at full hearts strikes the beam along the facing for the sword's finisherDamage x Sharpened (as the
  Knight's and the Archer's); none below full hearts, none for a press on cooldown (no cast).
- **Bastion**: the pick's +1 pip is weapon-free (specced for the Mage); Novas and rolls add up in the room's
  `braceTotal` (a Nova of 4, one of 3 and a roll through 3 brace). No full-ring guard: Bastion never widens the Nova.
  **`braceCount` restarting with every Nova matches the guard's semantics**: `buildsOnGuardCancels(..., starting =
  true)` restarts it on every guard's first tick, and a Nova is a whole guard; `braceCount` is read only by Rebuke's
  ROLL ring (the guard / Nova ring uses `riposteCount`) and a roll's start resets it again, so the restart has no
  effect beyond the hashed field. Documented in `hooks.ts`.
- **Citadel / Stone Heart** from a Nova's brace (specced): Citadel's no-once-per-room and its 300-tick cooldown (the
  Nova's 240 comes back first: a Nova's bullets during the cooldown count toward the next brace), Stone Heart's half
  heart at full armor.
- **Text overrides** `<key>.mage` (placeholder wording, "Arcane Nova" per MGD14) in the placeholder manifest (vale
  reads it) and `l10n/context.json` (a per-character note in the Archer's pattern, the base's note and `max` carried),
  appended to `CHARACTER_OVERRIDE_KEYS`:

  | Key | Text |
  |---|---|
  | `boon.swiftStrikes.evo.desc.mage` | 40% faster; missiles fly in threes |
  | `boon.bastion.desc.mage` | +1 armor pip; stop 10 bullets in a room with Arcane Novas or rolls: +1 pip |
  | `boon.riposte.desc.mage` | Bullets your Arcane Nova erases fire a counter-wave: 1 damage per bullet, up to 6 |
  | `boon.riposte.evo.desc.mage` | An Arcane Nova that erases 5+ fires projectiles back |
  | `duo.stormBlade.desc.mage` | Every 5th missile hit sparks |
  | `duo.fullHeart.desc.mage` | At full hearts, the Arcane Nova fires a beam |
  | `duo.citadel.desc.mage` | Every 10 bullets your Arcane Novas and rolls stop restore a pip |
  | `duo.thunderGuard.desc.mage` | Every bullet your Arcane Nova erases sparks to an enemy |
  | `duo.stillwater.desc.mage` | An Arcane Nova that erases a bullet within 3 s of a hit gives back the combo it cut |
  | `relic.mirrorCloak.desc.mage` | Bullets your Arcane Nova erases fly back at your foes |

  `duo.rebuke.desc` names no weapon: no override (specced undefined). `bestiary.secret.crack.mage` (the first-knock
  card naming the Nova) is left to MG9, as MG3 said.

**Deviations.** (1) Two override lines differ from the plan's table to keep the base line's facts:
`boon.riposte.desc.mage` keeps "1 damage per bullet, up to 6", and `boon.riposte.evo.desc.mage` says "erases 5+ fires
projectiles back" (the base's rule: Counterstrike needs 5 erased and adds the returns; the plan's "the counter-wave is
a full ring" dropped both). (2) No `WAND_V_HITS` (Storm Blade reuses `bigHits`, above). (3) `theme/secrets.spec.ts`
pinned the Archer's first-knock override as `CHARACTER_OVERRIDE_KEYS`' **last** entry, against CLAUDE.md's "never pin a
position from a list's end"; appending the Mage's overrides broke it, so it now asserts membership (and the comments in
`secrets.ts` / `variants.ts` that said "last" now say "in").

Specs: **`sim/builds/mage.spec.ts`** (26): Riposte off the Nova (the wave on the cast tick, 4 to an enemy 6 ahead and
none behind; nothing for 0 erased; the cap 6 / 10; each Nova its own count; none without the boon); Counterstrike (5:
ring + 5 returns, the enemy behind struck; 4: the crescent); Thunder Guard (8 sparks of 10 erased from the sink's
positions; none without the duo); Stillwater (within 3 s, once; not after; not from a Nova that erased nothing; the
cooldown against the window at 60 / 59); Rebuke (a braced Nova's ring instead of the crescent; a Mage's roll brace);
Mirror Cloak (6 reflections like the Knight's guard, the wand's source, flying back at speed 6, never missiles; none
without the relic); Flurry (the arc-table lookup; every 6th missile three with a MISSILES event, none at level II; a
triple homing onto two enemies off the facing, three hits and three bursts); Storm Blade (every 5th missile hit sparks
Chain Spark I's 2 at gen 0, `bigHits` the rest; none without the duo; a reflection's hit never counts); Full Heart (the
beam at full hearts along the facing for the finisher's damage x Sharpened, none below full, none on cooldown);
Bastion (the pip; Novas and a roll adding up; `braceCount` per Nova; the Nova's reach not widened); Citadel and Stone
Heart; a co-op Mage room with all of it hashing alike over 600 ticks. **`run/characterOffers.spec`**: the Knight and
the Mage ARE dealt Thunder Guard, Stillwater and Rebuke over the 2,000 runs (greedy and random); a new case, 2,000
first-pedestal draws (`unownedRelics` + the pedestal's `rngInt`) per character: Mirror Cloak drawn 511 times for the
Knight and the Mage, 0 for the Archer, every other relic for all three (Riposte was already "every other boon is
dealt"). **`theme/characters.spec`**: the ten Mage rows, 11 base keys, Rebuke's Mage override absent.

**Ran** (build of the final tree): `run/mageLock` 9 / 9 (**no hash moved**); `sim/golden` (golden, goldenVault,
payouts), `sim/determinism`, `sim/combat.determinism`, `sim/hash`, `sim/constants`, `sim/wand`, `sim/nova`,
`sim/oneWeapon`: 10 suites, 113 tests; `sim/builds` (every builds spec, the ttk censuses, `mage` 26), `sim/progression`,
`sim/runPlayer` / `runPlayerDungeon` / `runBoss` / `runBullets` / `runFull`: 28 suites, 373 tests; `run/characterOffers`
5, `run/buildsOffers`, `lockstep/predictMotion`, `shared/characters`, `view/fx/buildFxRules`: 8 suites, 90 tests;
`shared/theme`, `view/hud/archerHud`, `view/hud/characterText`: 72 suites, 847 tests. All passed (one first run of
`characterOffers` failed on the new relic case's harness, a state without run state: fixed with `createRunState`, as
`eligibility.spec` does; one of `theme/secrets.spec`, deviation 3). `typecheck`, eslint and prettier on every changed
file, `check:docs`, `docs:check`, `check:locals` (none at or above 185; `combat.luau` still 151, not touched),
`check:kvnames`, `check-asset-ids`, `facts:check`, `test:l10n` (36), `l10n:check` (0 errors, 0 warnings). **Not
run**: the full suite / `npm run verify` (16 h here, per the brief).

## MG5 (as built)

**Built** (2026-11-30): local prediction knows the wand. Client timing and specs only: no sim, hash or replay change.

- **Nothing to mirror.** `lockstep/predictMotion.ts` mirrors a weapon only as far as it moves the body (LPD1). The
  wand has no `moveMultiplier` (the walk is never slowed: `weaponMoveMultiplier` 1), no `spacing` (never braked), and
  neither its missiles nor the Nova move the body. Its slot's scratch (`WAND_V_NOVA_CD`, `WAND_V_NOVA_TICK`) and its
  missile cooldown are therefore not motion: the mirror keeps the slot as the merged base had it (every set's
  `cooldown` counts down, as for any weapon without a mirror), and nothing reads the scratch's weapons (the predictor
  exposes the head's body only, `predict.ts`). **No code branch was added**; the file comment and the weapon dispatch's
  comment now name the wand and why. (For comparison the sword and bow ARE mirrored because the guard / charge / combo
  counters change the walk and the finisher lunges.)
- **What the view must know (for MG8)**: the predicted body is the drawn Mage; the Nova's ring, flash and sound come
  from the merged state (`WAND_V_NOVA_TICK` changing on the merged wand slot, centred on the drawn body, as the guard's
  sector reads the merged `SWORD_V_GUARD` on `getDrawnPlayer`), so they show as late as the lead, like the guard's;
  the cooldown sweep (`wandNovaCooldown`) reads the merged slot too. Missiles are player bullets (merged, not predicted,
  like arrows).

Specs (`lockstep/predictMotion.spec.ts`, the Archer's pattern): **"the wand never slows or brakes the walk"**
(`weaponMoveMultiplier` 1 and `weaponSpacingActive` false over Nova cooldowns 0 / 1 / 120 / 240, missile cooldowns
0 / 5 / 24 and FIRE / ALT / both / ROLL); **"mirrors the Mage"**: random walks (`Walker`: FIRE / ALT / ROLL / FLASK taps
and holds, Quickstep / Frenzy, boons granted) on MAGE_SEEDS = 6 endless dev-world floors solo (start floors cycling
FLOORS) and MAGE_PARTY_SEEDS = 2 co-op parties (Mage + Knight, Archer + Mage), every tick and every 25th tick over a
10-tick horizon equal to the sim bit for bit: solo 3,000 ticks / 120 horizons, 0 excused, coverage missile 95, nova 10;
party 2,000 ticks / 80 horizons, missile 52, nova 3. `difference()` compares the bow's charge only for the bow's slot
now (it read `v[0]` of any non-sword slot, which is the wand's Nova cooldown) and leaves the wand's slot out; the
coverage gained `missile` and `nova` (and `charge` counts only a bow slot).

**Ran** (build of the final tree): `lockstep/predictMotion` 7 / 7 (120 s; the file was 119 s before), `lockstep/predict`;
`run/mageLock` 9 / 9 (no hash moved), `sim/golden` (3), `sim/determinism`, `sim/combat.determinism`, `sim/hash`,
`sim/constants`, `sim/wand`, `sim/nova`, `sim/oneWeapon`: 12 suites, 127 tests; `sim/builds/` (the builds directory;
the `builds.ttk.*` censuses ran in MG4 and no sim file changed since), `sim/progression`, `run/characterOffers`,
`run/buildsOffers`, `shared/characters`, `shared/theme`: 95 suites, 1,220 tests. All passed (the first run of the new
Mage case asked for `blocked` coverage, which 6 random Mage walks did not reach; dropped from her list: the resolver's
wall paths are weapon-independent and the Knight / Archer case covers them). eslint / prettier on the changed files,
`typecheck`, `check:docs`, `check:locals`, `facts:check`. **Not run**: the full suite / `npm run verify`.

## MG6 (as built)

**Built** (2026-11-30): the Mage end to end on the server side, her unlock in the wallet, the robe's dyes in the
catalogue (MG11's wiring), the analytics, `DAILY.ruleset` 27. No sim, dungeon, lockstep, hash or fixture change; the
character screen and the lobby UI are untouched (MG7).

**Runs, sessions, lobbies, telemetry, boards: no code change was needed.** MG0's list was right that every reader is
typed by `CharacterId` and checks ids with `isCharacterId`: `partyCharacters` / `withCharacters`, `sessionCharacters`,
`lockedCharacterReason`, `Lobbies.setReady` / `lockedPickReason`, `accessOwnsCharacter`, `RunTelemetry.character`,
`RunRecap` field03 / `RunDuration` field01 (derived from CHARACTER_IDS since MG1), the board entries' `classId`
(RunSessionService copies `s.characters[i]`), the remotes' Flamework guards (generated from the union at build). So the
work is the wallet row and the specs that prove the Mage goes through every path. The dev world is played on the
client only (SERVER_REFUSED_WORLDS) and solo only: a Mage there is a `characterRuns` case, not a server one.

**Wallet** (`shared/wallet`):
- `ARMORY_CATALOG` gains `character.mage` (`unlock`, tiers `[6]` = 1,200 Silver, `character: "mage"`, no sim lever)
  **at the very end, after the cosmetics' block** (append only: no existing row moves). Note for later features: the
  cosmetics' block is COSMETIC_ITEMS' spread, so a cosmetic appended later lands before `character.mage` in the order
  lock (catalog.ts says so); no stored value is an index (wallets and SKUs are ids).
- `ownsCharacter` / `characterUnlock` / `SilverAccess` need nothing: with the row, an empty wallet refuses her
  (`locked_character` at a start, `lockedCharacter` at a Ready, a cancelled countdown), her buyer plays her, owning the
  Archer does not give her (and her unlock does not give the Archer). `nextGoals` now lists her as the dearest goal
  (1,200) once everything cheaper is owned.
- The Silver top-up is generic (`characterLockState` / `topUpOfferNow` find a character by `characterUnlockId`): the
  Mage at 500 Silver gets a Chest (300 left over), at 0 the Hoard. Only comments named the Archer's card
  (`SILVER_TOPUP` in config.ts, `SilverShop` field02 in shopAnalytics.ts): reworded.
- Analytics: `ArmoryPurchase` (field01 `character.mage`, field02 `tier6`) and `Purchase` (`unlock` / `silver` /
  `character.mage`; her Prismatic Robe `cosmetic` / `robux`) come from the catalogue. The analytics catalogue's
  combinations **6,361 -> 6,761** of 8,000 (+320 ArmoryPurchase: 10 more items x 8 tiers x 4 levels; +80 Purchase:
  10 x 4 kinds x 2 currencies); economy SKUs 58 -> 68 of 100. RunRecap / RunDuration unchanged since MG1.
- `WALLET_FAKE_DRESSED` (the `dressed` fake) equips `dye.mage.prismatic` too; the `KV_FakeWallet` example names
  `character.mage:1`.

**The robe's dyes (MG11's note, items 1-6)**:
- `shared/cosmetics`: `COSMETIC_SLOTS` gains `dye.mage` after `dye.archer`; COSMETIC_ITEMS appends at its end
  `dye.mage.frost` 2, `.ivory` 2, `.teal` 3, `.verdant` 3, `.cobalt` 4, `.amethyst` 4, `.bronze` 5, `.scarlet` 6,
  `.prismatic` 8 (`prismatic: true`). (`DYE_SLOTS.mage` and `COSMETIC_DYE_SETS.mage` were MG1's.)
- `shared/theme/cosmetics.ts`: the eight hexes of MG11's table (Cobalt `#4068e8`, Bronze `#f0a050` brightened, the rest
  the Archer's), `PRISMATIC_STOPS["dye.mage.prismatic"]` = Bronze `#f0a050`, Verdant, Teal, Frost, Ivory.
  `theme/testing/cosmeticReport.ts` `dyeCharacter("dye.mage")` = mage. **cosmeticReport passes every rule on both
  bundled packs for all nine** (theme/cosmetics.spec; the undyed robe's floor contrast is under 3 : 1, so her bar is its
  own contrast like the Archer's; asserted).
- Strings (placeholder pack + `l10n/context.json`): `cosmetic.slot.dye.mage` "Mage dye", `cosmetic.dye.mage.<c>.name`
  "Frost Robe" .. "Scarlet Robe", "Prismatic Robe"; and the unlock's `armory.item.character.mage` "The Mage",
  `armory.desc.character.mage` "Unlocks the Mage: seeking missiles and the Arcane Nova." (`ARMORY_ITEM_IDS` +
  `character.mage`). REQUIRED_STRING_KEYS 702 -> 714.
- **The Prismatic Robe has no game pass**: nothing in `COSMETIC_PASSES`, so it is **off sale** live (never sold for
  Silver: CSD13). New `COSMETIC_PASSES_TO_CREATE` = `["dye.mage.prismatic"]` (passes.ts) records it; passes.spec keeps
  every Robux-only item in exactly one of the two lists. **Owner:** create a "Prismatic Robe" pass in Creator Hub >
  Monetization > Passes, put its id in `COSMETIC_PASSES` under `ROBLOX_DUNGEONS_GAME_ID` and remove it from
  `COSMETIC_PASSES_TO_CREATE`. Studio's `KV_FakePasses` sells it like the others.
- Not done here: the upload of the seven `pyromancer-*-dye.png` (MG11 item 7; MG10's upload).

**Kept off the menus until MG7 (deviation, as MG1 did).** With her row and her dyes in the catalogue, the Armory would
list `The Mage` (buyable for 1,200) in Unlocks and a `Mage dye` group in Cosmetics before the character screen shows
her. New `armoryItemShown(it)` (view/menu/armory.ts): an item is listed unless it is the unlock or a dye of a character
outside SHOWN_CHARACTERS; `armoryRows`, `armoryCosmeticEntries` and `affordableKeys` (the main menu's badge) use it.
The client's `SilverShopController.topUpPricesWanted` loops SHOWN_CHARACTERS instead of CHARACTER_IDS (else a hidden
Mage card would make the character screen read the shop's prices). The server sells everything (a client that owns
her, e.g. through `KV_FakeWallet`, is accepted at a start and a Ready). **MG7, when it shows her:** these two readers
follow SHOWN_CHARACTERS automatically; the specs that say "not the Mage until MG7" (armory.spec, view/menu
cosmetics.spec, topUp.spec's `locks`) then need the Mage's rows. Left as is: the Silver recap's next goal
(`WalletStatus.goals[0]`) can name "The Mage" for a player who owns every cheaper item before MG7.

**DAILY.ruleset 26 -> 27** (MGD10; history comment in daily/config.ts; daily.spec pins 27). The ruleset is only the
daily boards' scope (`d<day>_r27`): it is in no seed and no hash, so **the replay lock's daily cases did not move**
(`daily.knight` / `daily.archer` build their setup from `LOCK_DAILY_SEED` directly) and nothing was re-recorded. The
all-time boards stay `_v1` (no board name changed). The decision log entry is MG13's.

**Specs added / changed**: `run/characterRuns` (endless / daily / dev solo as the Mage; endless and daily co-op Mage +
Knight + Archer + Mage with each player's loadout and traits; dev with a Mage and with Both weapons; the tutorial stays
the Knight's for a Mage pick; M1 worlds ignore a Mage pick; `withCharacters` / `partyCharacters`; a Mage run and a
Knight + Archer + Mage party replayed from fresh setups hash alike every tick, the Mage's differing from both others),
`run/runSessions` (a Mage session's setup = the client's; its run validates with telemetry `mage`; Archer- and
Knight-built runs offered to it and a Mage-built run offered to an Archer session are `hash_mismatch`; the Daily as the
Mage, the same seed as the Archer's; `Mage` / `MAGE` / `wizard` / `pyromancer` / `class.pyromancer` refused
`bad_request`, a party with one `bad_party`; a lobby party of Mage + Archer + Mage validates, the Mages built as Archers
rejected), `run/archerUnlock` (the Mage unlock: endless and Daily, the Archer not enough and vice versa, an unknown
wallet, party re-checks), `lobby/lobbies.unlock` (a locked Mage pick refused, an owned one readies, unknown ids
`badRequest`, a Mage who lost ownership cancels the countdown, a Mage + Archer party starts with its picks),
`wallet/catalog` (order lock, `character.mage:unlock:6`, 1,200, every non-Knight has an unlock, the `dye.mage` band,
three Robux items), `wallet/doc`, `wallet/book` (bought once for 1,200, `poor` at 1,199, `maxed` after),
`wallet/transforms` (goals), `wallet/passes`, `wallet/fake`, `wallet/analytics`, `wallet/purchaseAnalytics`,
`cosmetics/cosmetics`, `theme/cosmetics`, `view/cosmetics/cosmetics`, `view/menu/armory`, `view/menu/cosmetics`,
`view/menu/topUp`, `view/menu/topUpGuards`, `daily/daily`. `docs/FACTS.md` regenerated.

**Ran** (build of the final tree): `run/characterRuns`, `run/runSessions`, `shared/lobby`, `run/archerUnlock`,
`shared/wallet`, `shared/cosmetics`, `shared/daily`: 28 suites, 387 tests passed; `shared/theme`: 71 / 834;
`shared/onboarding`, `shared/codex`, `shared/settings`, `shared/leaderboard`, `shared/characters`, `run/recapAnalytics`,
`run/dailyAnalytics`, `run/looks`, `run/upgrades`, `run/characterOffers`: 29 / 440; `shared/view`: 231 / 2,992 (after
the last change; `view/menu` + `view/silver` 24 / 386 again); **`run/mageLock` 9 / 9, no hash moved**. The merge
sanity check before any change (`shared/theme`, `view/mageArt`, `shared/cosmetics`, `view/cosmetics`,
`theme/cosmetics`): 74 / 855 passed (the dyeMeans warning did not fire: MG1's guard kept the Mage out until her slot
joined COSMETIC_SLOTS). `tsc --noEmit`, eslint and prettier on every changed file, `check:docs`, `docs:check`,
`check:locals` (none at or above 185), `check:kvnames`, `check-asset-ids`, `npm run facts` (then `facts:check` clean),
`test:l10n` (36), `l10n:check` (0 errors): clean. **Not run**: the full suite / `npm run verify` (per the brief), the
sim suites (no sim or dungeon file changed), the AR13 census specs, Studio (a Mage start and Ready with a fake wallet
that owns her, the Armory unchanged).


## MG7 (as built)

**Built** (2026-11-30): the Mage on every menu. Presentation and client only (no sim, dungeon, lockstep, hash, wallet,
server or string change).

- **The filter is gone.** `SHOWN_CHARACTERS` (MG1) and `armoryItemShown` (MG6) are deleted; every reader reads
  `CHARACTER_IDS`: the character screen's cards, focus order and layout count (`view/menu/character.ts`), the offered
  picks (`characterLock.ts offeredCharacters`), the Armory's Vigor lines, rows and badge (`armory.ts`), the Cosmetics
  tab (`cosmetics.ts`, the `Mage dye` group), the Codex tag (`view/codex/screen.ts`: Riposte and Mirror Cloak read
  `Knight and Mage only`) and the client's `SilverShopController.topUpPricesWanted`.
- **Three cards, focus Knight, Archer, Mage** (CHARACTER_IDS order). The row and the compact row (752 px panel) were
  already inside the fit (MG0); nothing changed there.
- **The portrait column** (MG0 (9): 0.591 against the 0.6 floor; 0.507 against 0.525 with the top-up's room):
  - `CHARACTER_VIEW.previewPx.column` and `topUpPreviewPx.column` **96 -> 84**: three plain cards stack 846 px, and the
    shortest portrait phone (375 x 667, 100 % / 125 %) fits at 0.613 / 0.615 effective scale (floor 0.6).
  - With the top-up's room (cards 336 px tall, a 1,032 px stack) the column **scrolls**: `CharacterLayout` gained
    `stackH` (every card, the gaps between) and `viewH` (drawn: the column shows at most the plain cards' stack, 846 px;
    the rows `cardH`), `characterContentHeight` measures `viewH`, so the panel with the room is exactly as tall as
    without it. `characterColumnScroll(canvasY, focusIndex, layout)` (menu focus `scrollToShow`, no margin) gives the
    canvas Y that shows the focused card whole, moving as little as possible; 0 for a row or a column that fits.
  - Client `CharacterScreen.tsx`: the cards sit in a new `CardsFrame`: the old auto-sized frame for a row or a column
    that fits; a `ScrollingFrame` (`cardW` x `viewH`, canvas `stackH`, Y only, `MENU_VIEW.scrollBarThickness`) when the
    column scrolls, whose effect sets `CanvasPosition` from `characterColumnScroll` on every focus change (keyboard,
    tap). The pad's selection is also followed by FocusController (GM5). `CanvasPosition` is written in reference px,
    FocusController's convention (Studio item 1 checks it at a UIScale other than 1).
  - Fit numbers (character.spec prints them, `[character MG7]`), effective scale (floor): 390 x 844 at 70 / 100 / 125 %
    0.525 (0.525) / 0.750 / 0.763; 375 x 667 0.525 (0.525) / 0.613 / 0.615; 430 x 932 0.525 (0.525) / 0.750 / 0.855;
    identical with the top-up's room (it scrolls instead of growing). 360 x 780 (the top-up spec's extra phone) passes.
- **Lobby rows**: already generic (`lobbyRoomModel` carries `LobbyView.characters` by index, `characterIcon` by id):
  a Mage pick on every row and a Knight + Archer + Mage party are specced; no code change.
- **Lock row and top-up**: generic since MG6; the Mage's card reads `Unlock 1200` / `Need N more` and offers the
  Silver top-up (a Chest at 500, the Hoard at 0) like the Archer's.

Specs changed: `view/menu/character.spec` (three cards with their visuals, names and line keys; focus Knight -> Archer
-> Mage held at the ends; the row / compact panel widths for three; a new "three cards in the portrait column" block:
no scroll without the room, the rows never scroll, with the room `viewH` = the plain stack < `stackH`, the focused card
whole from any start, the content height unchanged by the room; the fit numbers printed; the lobby's Mage picks; every
landscape / portrait / console / desktop fit case passes with three cards, with and without the room),
`view/menu/characterLock.spec` (all three offered; the Mage locked at 1,200 for every wallet that does not own her,
affordable at 1,200, open once bought, owning the Archer does not open her), `view/menu/armory.spec` (the Mage's
unlock row after the Archer's / before an owned Archer; Vigor's three lines; every cosmetic listed; the badge with her
tier-2 dyes), `view/menu/cosmetics.spec` (every cosmetic; the `Mage dye` group listed and badged),
`view/menu/topUp.spec` (the room over three cards: 500 keeps it for the Mage), `view/codex/screen.spec` (Riposte and
Mirror Cloak `Knight and Mage only`), `characters.spec` (the `SHOWN_CHARACTERS` pin removed).

**Studio (owner), items 1-2:** (1) Main menu > Play solo on a 1280 x 720 window, then the device emulator at iPhone SE
landscape (667 x 375), the 693 x 320 phone, iPhone 14 portrait (390 x 844) and iPhone SE portrait (375 x 667), and a
console 1080p: three cards, the Mage's last with `Unlock 1200` (or `Need N more`) and her capsule (her art once
uploaded); arrows / D-pad / taps move Knight -> Archer -> Mage and back, held at the ends. With `KV_FakeShop` on and a
`KV_FakeWallet` of `500`, the Mage's card shows `Get N Silver`; in portrait the column then scrolls: press Down twice
and the Mage's card scrolls fully into view (if it scrolls the wrong distance at a HUD scale other than 1, the
`CanvasPosition` units are the screen's px: multiply by the frame's `AbsoluteWindowSize.Y / viewH` in `CardsFrame`).
Drag-scroll by touch works. The Armory lists `The Mage` under Unlocks and the `Mage dye` group under Cosmetics; the
Codex's Riposte reads `Knight and Mage only`. (2) A three-player lobby: each member picks the Mage; every row shows her
icon (the pyromancer square until `ui.character.mage` art exists); a member without her is refused at Ready
(`Unlock that character first`).

**Ran** (build of the final tree): `shared/characters`, `view/menu`, `view/codex`, `view/cosmetics`: 35 suites, 491
tests (the 3 failures of the first run fixed: the specs still expected two characters); then `view/menu`,
`view/hud/archerHud`, `view/silver` 403 / 403 passed. `tsc --noEmit`, eslint and prettier on every changed file,
`check:docs`, `check:locals` (none at or above 185): clean.

## MG8 (as built)

**Built** (2026-11-30): the Mage in the run's view, her sounds and haptic. Presentation and client only: no sim,
dungeon, lockstep, hash or replay change (the wand's state is read, never written).

- **Visual per player**: nothing to change; `playerVisualIdOf` already reads `characterDef("mage").visualId`
  (`class.pyromancer`) and `characterOfWeapons` knows the wand loadout (MG1).
- **Sprite input** (`view/sprites/player.ts`, `MAGE_SPRITE` in `view/config.ts`): `WandTiming` / `WAND_TIMING` /
  `wandTimingOf` (the missile interval through `attackTicks`: Swift Strikes, Frenzy), `wandCast(tick, alpha, cooldown,
  novaTick)` / `wandCastOf` / `mageSpriteInput`, `PlayerSpriteInput.wand`. A missile plays one whole `attack.1` throw
  per interval phased to the release: the first (1 - `missileRelease`) of the interval plays `[missileRelease, end)`
  (kept index 4 [f7], the orb out in front, on the fire tick), the rest `[0, missileRelease)` (the next gather and
  swing; the clip loops). The Nova plays `attack.2`'s `[novaRelease, end)` from the cast tick (index 2 [f8], the white
  flash, on the frame after the cast) over `MAGE_SPRITE.novaTicks` 26 (six frames at 14 fps), keyed off
  `WAND_V_NOVA_TICK` like the bow's `V_HEAVY_TICK`; the Nova beats a missile cast the same tick. **Priority (decided):
  death > roll > Nova > hit > missile > run > idle**: the Nova is a defensive burst worth showing through a flinch; the
  throw is the stream's constant background, so a flinch and the run loop win over it (`missileYieldsToRun`, the
  Archer's `streamYieldsToRun`). `playerSpriteInputFor(visualId, state, i, alpha, swordIndex, bowIndex, wandIndex =
  NO_WEAPON, p)`: **signature change**, `wandIndex` inserted before the optional drawn body (its one caller,
  `PlayerViews`, passes its new `wand()` index; the Archer spec's six-argument calls are unchanged).
- **The Nova ring** (`view/mage.ts` `novaRing` / `novaRingOf`, `view/mageConfig.ts` `MAGE_VIEW`): drawn by
  `WeaponViewController.drawNovas` for **every living player** (a teammate's cover is theirs too), centred on the body
  as drawn (`getDrawnPlayer`: the predicted local Mage), from the merged wand slot (MG0 finding 7): a dashed ring
  expanding to `novaRadius` over `novaExpandTicks` 12 (0.2 s) with two inner rings (`novaFill` 0.45 / 0.75), then the
  reach held faint (`NovaHold` layer, transparency 0.5) for `novaHoldTicks` 10. Colour: `MAGE_SPELL_ROLE` =
  `class.pyromancer` (theme `mage.ts`; arcane blue after MG9). **No new art**: the weapon markings' dash layers (the
  guard's language), so nothing to upload; `fx.*` sprites are capped at `FX_SPRITE_MAX_TILES` 3, under the Nova's 4.8.
  The guard's `fx.guard.shield` stays the sword's; the Nova's cue is the ring, its sound and its haptic.
- **ALT cooldown** (`view/hud/altCooldown.ts`): `GameSnapshot.altCooldown` (new field: `altCooldownOf`, the wand in
  hand's `wandNovaCooldown`, 0 for any other weapon; in `snapshotsEqual`). The weapon panel's wand slot gains an ALT
  glyph (`altGlyphBox`: a square at the slot's right end, the ALT binding's name, uiAccent when ready) under a shade over
  its cooling share (`cooldownWipeKeys`: a UIGradient's transparency step, top first, draining as the Nova returns).
  Touch: the ALT button reads **`Nova`** (`touchAltLabelKey`: `touch.alt.nova` with the wand in hand, new string, l10n
  context) and carries the same shade as a child circle under its word (`makeShade` / `updateAlt` in
  `TouchControlsController`). **No box moves**: the slot and the touch layout are unchanged (the touch layout and HUD
  footprint specs pass untouched).
- **The missile's look** (docs/PROJECTILE_ART.md's pipeline): theme `bullet.player.missile` (`MAGE_MISSILE_BULLET_ID`,
  appended to `BULLET_IDS`; placeholder: a neon bolt in `MAGE_SPELL_ROLE`); `PlayerBulletLook.MISSILE` 6 for any
  **wand shot** (kind PLAYER + the wand's source: `isWandShot`; Mirror Cloak's returns off her Nova draw as hers too:
  the payload alone, no velocity in the look callback), trailed like the shard. Vale: atlas set `bullet.player.missile`
  (the yellow bolt `P1 Bullet_Yellow.png`, recoloured into an arcane ramp at the shard's luminance stops, mean
  `#5891f8`, 79.6 CIE76 from the nearest gate colour) in **its own sheet `bullets-3.png`** (8 x 57), so `bullets.png`
  and every uploaded cell stay put (`--only bullets`: `bulletLayout.ts` gained one layout and one own sheet, nothing
  else). Oriented along its velocity like every bullet sprite. **Upload: `art/upload/bullets-3.png`**, its id into
  `assetIds.ts`; until then the placeholder bolt.
- **The burst flash**: no sim event exists for a burst, so the view reads it from the player bullet impacts
  (`BulletImpacts`): a wand shot that vanished within `burstSlackTiles` 0.4 of a body (alive, or its corpse on the kill
  tick: `missileBurstAt`; tightened by the review, "Review fixes (as built)" 4) burst; one by a wall shows the plain
  impact. FxSpriteController calls `bulletHit(x, z,
  MAGE_VIEW.burstScale)` (new optional `scale` on the mapper: fx.bullet.hit at the splash's 1.2-tile diameter, 2.4 x).
  Needs the pack's `fx.bullet.hit` (vale has it).
- **Sounds** (theme `MAGE_AUDIO_IDS`, appended to `PORT_AUDIO_EVENTS`; `SFX.mageMissile` / `mageBurst` / `mageNova` /
  `mageReady`; priorities 52 / 45 / 56 / 51): the local wand shot plays `sfx.mage.missile` **instead of** the bow's
  twang (solo and co-op); any player's Nova `sfx.mage.nova` (StateWatch `novaEdge`, a teammate's quieter); the local
  Nova ready `sfx.mage.ready` (`localNovaReady`); the frame's bursts `sfx.mage.burst` (`MageCueSource.bursts`, the new
  last mapper argument, from AudioController's own `MissileBursts`). **No new upload**: silent in both packs, each
  falls back one step to an uploaded clip (`SFX_FALLBACK`): Soul Shards' volley (Magic2), Volatile's burst
  (Explosion2), the builds nova (Alert5), the bow's full-charge ping (Magic4). The owner picks real clips with
  `art/audio.json` + `audio:build` later (no entry added there).
- **Haptic** (docs/HAPTICS.md): `PlayHapticsFacts.nova` (HapticsController: the view player's `novaEdge`); a Nova that
  erased nothing thumps as a one-bullet `parry`; an erasing Nova already arrives as the guard feed's parry cue (its
  count, `parryBig` from 4).
- Watch (`view/watch.ts`): `novaEdge[i]`, `localWandShot`, `localNovaReady`.

**Deviations.** The burst is read view-side (no sim feed: MG8 is presentation only), so a missile that vanishes at a
wall within 0.4 tiles of a body flashes big, and a missile whose body moved more than that in one rendered frame
flashes small. Mirror Cloak's returns (wand source) draw as missiles. The Nova ring is the dashed marking, not sprite
art. `playerSpriteInputFor`'s parameter order (above).

Specs: **`view/mage.spec.ts`** (18): the throw's segments and frames (index 4 on the fire tick, index 3 just before the
next), the Nova's (index 2 on the cast frame, 7 at the end), the Nova over a missile, Swift Strikes' interval; the
priority table, the throw yielding to run, a set without the wand's animations; the built set's two attacks; a real
wand run (missile release on the press tick and every 24 ticks, the Nova on its cast tick; the Mage's visual reads the
wand, the Knight's and the Archer's never); the ring's timing and the merged slot; the cooldown 1 -> 0.5 -> 0 over
240 ticks, the snapshot's field; the sweep's keypoints (strictly increasing, shade on top, none when ready) and the
glyph box; the touch word; the missile look (a contract bullet, trailed) and the payload test; `missileBurstAt` at its
reach; `MissileBursts` counting only wand shots beside a body; the watch's edges on a real run; the sounds solo (a
wand shot is the cast, the Nova, ready, bursts) and their fallbacks; the haptic. Changed: `view/buildBullets.spec`
(seven looks, three trailed), `theme/builds.spec` and `theme/enemyVariants.spec` (the bullet ids checked with `runOf`
instead of from the list's end, DX4), `theme/packs/vale/valeBullets.spec` (the missile's own sheet).
`docs/FACTS.md` regenerated (PORT_AUDIO_EVENTS 119, REQUIRED_ASSET_IDS 224, REQUIRED_STRING_KEYS 715).

**Studio (owner), items 3-6** (with the art uploaded for item 3; the capsule and the placeholder bolt otherwise):
(3) Play solo as the Mage (`KV_FakeWallet` `0;character.mage:1`): idle, run, roll (Space), the hit flinch, death;
the rim on every biome (`KV_DevFloor` through the biomes); holding FIRE while standing plays the throw with the orb
leaving her hand as each missile appears, while walking the run loop; ALT plays the burst with its white flash on the
cast. (4) Missiles: an arcane-blue bolt with a trail (the placeholder neon until `bullets-3.png` is uploaded), curving
onto enemies; the impact on a body is a larger flash (about 1.2 tiles), on a wall the small one; in a Knight + Mage
party the missiles read as hers. (5) The Nova: a blue dashed ring growing to about 2.4 tiles in 0.2 s, then holding
faintly; `sfx.mage.nova` (the builds nova's clip until her own) plus PARRY! and the parry sound when it erases; a pad
thump (gamepad, Vibration on) and a phone buzz (touch, Vibration on) even with nothing erased; the weapon panel's
wand slot shows the ALT key's name shaded from the top after a cast, draining over 4 s, then lit with the ready ping;
on touch the ALT button reads `Nova` with the same shade (no button moved); a teammate's Nova ring shows too.
(6) A Shieldwall broken, a lunging Jackal stopped, a cracked wall opened by the Nova (MG3's rules, now visible);
Riposte's wave and Mirror Cloak's returns (drawn as her bolts) after a Nova.

**Ran** (build of the final tree): `view/mage` + `view/mageArt` 22 / 22; `shared/theme` 71 suites / 834 tests (3
failures first: the two end-pinned bullet specs and the vale own-sheet spec, fixed as above); `view/audio`,
`view/fx`, `view/sprites`, `view/archerSprite`, `view/mage`, `view/bullets`, `view/buildBullets`, `view/watch`,
`view/characters`: 63 suites / 943 tests (the look list spec fixed, then 5 / 5); `view/hud`, `view/menu`,
`shared/play`: 88 / 1,251. `tsc --noEmit`, eslint and prettier on every changed file, `check:docs`, `docs:check`,
`check:locals` (none at or above 185), `check:kvnames`, `check-asset-ids`, `check:autolocalize`, `test:l10n` (36),
`l10n:check` (0 errors), `npm run facts`. Art: `node scripts/art/build-atlases.js --only bullets` (gates printed:
the missile 79.6 from the enemy bullet). **Not run**: the full suite / `npm run verify` (per the brief); the client
code (CharacterScreen, WeaponPanel, TouchControlsController, WeaponViewController, PlayerViews, FxSpriteController,
AudioController, HapticsController) runs only in Studio.

## MG9 (as built)

**Built** (2026-11-30): the Mage's strings and colour per MGD14 (arcane blue). Theme and text only.

- **`class.pyromancer` is arcane blue `#4a8cff`** (the placeholder pack; vale spreads the placeholder's colours, so
  both bundled packs; theme/minimap.spec checks both). The same role is the Mage's spell colour (MG8's
  `MAGE_SPELL_ROLE`: the Nova ring, the placeholder missile) and her vale missile ramp's middle stop, so a switch to
  fire (open call 1) is this one hex plus the ramp and the strings.
- **Readability of the teammate dot** (the minimap colours teammates by player index, `class.vanguard / ranger /
  pyromancer / tinkerer` for a party of four, hexblade past four; the pyromancer is the third player's dot), measured
  and asserted in `theme/minimap.spec` ("the Mage's teammate dot"): on `minimap.floor` **3.84 : 1**, on `uiPanel`
  **5.23 : 1** (bar 3); CIE76 from `minimap.self` 77.9, `minimap.enemy` 91.3, `minimap.boss` 114.2, `minimap.stairs`
  52.5, `minimap.boost` 138.1, `class.vanguard` 95.8, `class.ranger` 103.9, `class.tinkerer` 53.6 (bar 40, the
  enemy-dot rule's); `class.hexblade` 31.9 (the fifth dot, not in a party of four). The old orange `#d9784a` was 37.9
  from the vanguard dot and 14.7 from the boss dot: the blue reads better. **MG0 (14)'s spec adapted honestly**: the
  enemy dot's nearest class colour is now `class.hexblade` at 61.9 (was `class.pyromancer` 42.5); the pyromancer's own
  distance (91.3) is pinned beside it. Known and accepted: the blue sits 15.4 from `enemy.sniper`'s placeholder
  periwinkle (capsule colours only: the sniper draws its Lords of Pain art and enemies' minimap dots are pink).
- **Strings** (placeholder pack; `l10n/context.json` notes rewritten without "placeholder wording"):
  `character.mage.line.1` "Wand: arcane missiles that seek and burst." and `.line.2` "Arcane Nova clears nearby
  bullets." (the Knight's "Sword: a three-hit combo." / "Guard blocks bullets." style; both shorter than before),
  `armory.desc.character.mage` "Unlocks the Mage: arcane missiles and the Arcane Nova.", new **`weapon.wand.name`
  "Wand"** (the weapon panel's slot read `weapon.wand` without it; context max 7), `class.pyromancer.name` "Mage"
  (MG1, checked). The touch word `touch.alt.nova` "Nova" landed with MG8. `THEME_CHARACTER_IDS` has the Mage since MG1.
- **Not done here (MG4 owns every `<key>.mage` override)**: `bestiary.secret.crack.mage` (the first-knock card naming
  the Nova, MG0 (1) / (10)) is such an override (`characterOverrideKey(SECRET_BESTIARY_KEY, "mage")`), so it is left
  to MG4 with the others.

Specs changed: `theme/minimap.spec` (the nearest class colour, the pyromancer's distance, a new block: the blue in
every pack, its contrast on the floor and the panel, its distance from every mark and the other teammate dots, the
numbers printed), `theme/characters.spec` (the two lines). `docs/FACTS.md`: unchanged by MG9 (`facts:check` clean).

**Ran** (build of the final tree, after MG7-MG9): `shared/view` 232 suites / 3,014 tests; `shared/theme` 71 / 836;
`shared/characters`, `shared/cosmetics`, `shared/wallet`, `shared/codex`, `shared/play`, `shared/lobby`,
`shared/onboarding` 61 / 747; `run/mageLock`, `sim/wand`, `sim/nova` 3 / 34 (**no hash moved**: MG7-MG9 touch no sim
code). `tsc --noEmit`, eslint and prettier on every changed file, `check:docs`, `docs:check`, `check:locals` (none at
or above 185, `contract.luau` and `validate.luau` included), `check:kvnames`, `check-asset-ids`, `check:autolocalize`,
`test:l10n` (36), `l10n:check` (0 errors, 0 warnings), `facts:check`. **Not run**: the full suite / `npm run verify`
(per the brief).

## MG12 (as built): tuning

Branch `mage-tuning` (from `mage` after the MG7-MG9 merge). **Measurements only: no gameplay number or rule changed**;
the recommendations at the end are owner calls (copied into "Open owner calls", 2-12). Test support and specs only.
Mirrors docs/ARCHER.md AR13 and reuses its harnesses; the Knight / Archer / Both numbers below are re-measured on this
tree (the kind rooms, bosses and pack reproduce AR13's tables exactly; the census rooms and the survival census do not:
the game moved on since AR13, see the readings).

**Harness changes** (paths under `src/shared/run/testing/`):
- `characterTune.ts`: **the Mage's fighter**, mode `mage` (`fighterModeOf("mage")` no longer throws): kites at
  `MAGE_KITE_DISTANCE` 5.5 in line of sight with the bow's kiting move (strafing; the ring is now a parameter of
  `bowMove`, default the bow's 5), FIRE held, aimed straight at its target (missiles home: no lead); casts the Nova (an
  ALT press edge, FIRE held too) when it is ready (`wandNovaReady`) and `MAGE_NOVA_BULLETS` 2+ enemy bullets (goo not
  counted) are within `novaRadius` or an enemy body is within `MAGE_NOVA_BODY` 1.5 (edge distance); else the volley roll
  every mode shares. No panic roll (the plan's rule). Out of sight it walks the path and holds fire, like every mode.
  `FighterMemory.novas` (new tally). `characterFight` takes an optional `observe` (sees the state after every step) and
  grants a `CharacterBuildCase`'s new optional `relics` after its cards. **The Knight / Archer / Both branches are
  untouched**: `run/mageLock` 9 / 9 and the kind-room table reproduces AR13's Knight / Archer / Both columns digit for
  digit.
- `mageTune.ts` (new): `MAGE_BUILD_CASES` (no build, Storm Blade, Soul Swarm, Executioner, Counterstrike for Knight /
  Mage / Both, Flurry = Swift Strikes III, Mirror Cloak as a relic for Knight / Mage / Both; AR13's Archer-only Fire
  Arrows and Siege Bolt left out), `MAGE_NOVA_CASES` (none, Bastion, Citadel, Mirror Cloak, Thunder Guard,
  Stillwater), and **`MageProbe`**: a read-only observer after every step that tracks every player bullet from the tick
  it appears to the tick it is gone (a missile by `isWandMissile`, else "other": Mirror Cloak's reflections) and tells
  how it ended (hit: its next position inside an actor's body, the walk's own test; expired: no life left; blocked:
  anything else, split into a wall tile (fired into a wall at hand: <= 10 ticks old and <= 1.5 from the Mage; no enemy
  left in seek range; steering at an enemy out of its sight / in sight), a piece (`hitSlots` in its cell), a
  Shieldwall's shield (`events.shieldBlocks` that tick)); kills by source (missile, other bullet, a Nova cast that tick
  in reach, the splash of a missile-struck neighbour, else); the Nova (a change of `WAND_V_NOVA_TICK`: erases =
  `events.bulletsDeleted`, Thunder Guard's sparks by its rule `min(erased, THUNDER_GUARD_MAX)`); the Knight's guard
  (guard ticks' `guardPlayer` entries); parries (`guardPlayer` entries); braces (`braceTotal` falling, `braceReady`
  1 -> 0); Stillwater (a cut = `stillTick` set; a restore = cleared within the window; a cut while the Nova's cooldown
  was over 180 ticks). Checked against the sim: in the arena every enemy is counted dead once (24 kills for 8 swarmers x
  3 seeds) and a blocked missile never appears where nothing blocks (0 % in the open).
- The survival census adds the Mage beside the others and reads her runs with the probe (each floor's walls through
  `simWorldConfig(...).isBulletBlocked`; the setup passed is survivalRun's own default, so the runs are unchanged).

**Specs and runtimes** (2 cores, the box to itself; headless; each prints its tables with a `[mage tune]` /
`[mage survival]` prefix and asserts loose bounds only): `sim/mage.ttk.rooms` (93 s), `sim/mage.ttk.builds` (101 s),
`sim/mage.ttk.boss.mayhem` (32 s), `sim/mage.ttk.boss.demonlord` (18 s), `sim/mage.nova` (33 s), `sim/mage.missiles`
(15 s), `run/mage.offers` (61 s), `run/mage.survival` (23 s smoke; **270 s** with `--census`: 12 seeds x 4 characters
to floor 20; Knight 55 s, Archer 65 s, Mage 90 s, Both 59 s). The full census was not shrunk.

**Method.** AR13's: arena fights solo, the floor's hp and Depth, god mode (hearts refilled after every step; hits that
landed counted: "hits / min"), the build granted before tick 0, the target the nearest living actor; ratios are
character / Both (the old two-weapon player) unless named. The survival census is an honest descent (no god mode), the
same 12 run seeds for every character, greedy drafts.

### 1. Rooms by kind (no build; seeds 1-3, mean seconds to clear; f2 / f6 / f11 / f20 spawn hp)

Knight, Archer and Both equal AR13's table (section 1 there). Mage x Archer from the rounded means.

| room | Mage s | Archer s | Knight s | Both s | Mage x Archer | Mage x Both | hits / min at f20 K / A / M / B |
|---|---|---|---|---|---|---|---|
| 8 swarmer (pack) | 3.1 / 6.4 / 8.0 / 14.3 | 3.2 / 4.5 / 5.1 / 10.2 | 1.4 / 1.4 / 1.8 / 3.5 | 1.4 / 1.4 / 1.8 / 3.5 | 0.97 / 1.42 / 1.57 / 1.40 | 2.24 / 4.57 / 4.51 / 4.04 | 68 / 0 / 0 / 68 |
| 3 sniper | 3.9 / 6.5 / 11.5 / 22.8 | 2.5 / 7.3 / 12.6 / 26.1 | 4.2 / 5.2 / 8.6 / 15.3 | 3.1 / 4.9 / 7.4 / 13.5 | 1.56 / 0.89 / 0.91 / 0.87 | 1.26 / 1.33 / 1.55 / 1.69 | 9 / 1 / 4 / 6 |
| 2 bruiser | 4.8 / 8.7 / 16.8 / 32.1 | 4.0 / 6.8 / 11.9 / 21.5 | 2.3 / 3.7 / 7.6 / 12.5 | 2.3 / 3.7 / 7.0 / 12.1 | 1.20 / 1.28 / 1.41 / 1.49 | 2.06 / 2.35 / 2.42 / 2.65 | 69 / 4 / 1 / 69 |
| 3 imp | 2.9 / 4.9 / 9.0 / 17.4 | 5.0 / 9.3 / 15.7 / 25.8 | 3.9 / 4.9 / 6.8 / 10.3 | 2.5 / 4.1 / 5.0 / 8.8 | 0.58 / 0.53 / 0.57 / 0.67 | 1.15 / 1.21 / 1.80 / 1.97 | 2 / 3 / 2 / 2 |
| 2 slime (+4 small) | 7.1 / 11.2 / 22.0 / 44.8 | 5.0 / 10.1 / 14.8 / 24.5 | 2.8 / 6.4 / 10.0 / 16.0 | 2.8 / 5.3 / 10.0 / 16.0 | 1.42 / 1.11 / 1.49 / 1.83 | 2.58 / 2.12 / 2.20 / 2.80 | 79 / 0 / 0 / 79 |
| 1 summoner (+summons) | 1.7 / 4.6 / 8.8 / 22.5 | 1.4 / 2.0 / 4.4 / 9.7 | 1.5 / 1.9 / 3.0 / 5.4 | 0.8 / 1.5 / 2.6 / 4.7 | 1.21 / 2.30 / 2.00 / 2.32 | 2.12 / 3.17 / 3.37 / 4.76 | 15 / 0 / 0 / 13 |
| 4 bomber | 3.1 / 4.7 / 6.6 / 10.2 | 2.0 / 2.0 / 4.9 / 9.5 | 1.1 / 1.5 / 1.5 / 1.5 | 1.1 / 1.5 / 1.5 / 1.5 | 1.55 / 2.35 / 1.35 / 1.07 | 2.92 / 3.18 / 4.43 / 6.75 | 40 / 0 / 0 / 40 |
| 2 charger | 5.6 / 10.4 / 19.6 / 40.9 | 3.9 / 8.2 / 14.2 / 28.1 | 4.7 / 6.8 / 10.0 / 20.5 | 3.3 / 5.9 / 9.3 / 19.6 | 1.44 / 1.27 / 1.38 / 1.46 | 1.70 / 1.76 / 2.10 / 2.08 | 9 / 0 / 0 / 9 |
| 2 stormcaller | 3.2 / 5.5 / 9.3 / 18.2 | 3.6 / 4.7 / 6.6 / 12.8 | 3.1 / 4.1 / 6.0 / 10.3 | 2.5 / 3.4 / 5.1 / 8.8 | 0.89 / 1.17 / 1.41 / 1.42 | 1.28 / 1.60 / 1.85 / 2.07 | 12 / 6 / 3 / 0 |
| 2 reaper | 3.3 / 6.4 / 11.9 / 25.3 | 2.6 / 4.9 / 7.7 / 14.8 | 3.9 / 4.2 / 7.6 / 13.8 | 1.6 / 4.5 / 7.2 / 13.6 | 1.27 / 1.31 / 1.55 / 1.71 | 2.09 / 1.42 / 1.66 / 1.87 | 23 / 4 / 4 / 24 |
| warbanner + 2 sniper + 2 swarmer | 5.1 / 9.0 / 14.8 / 29.6 | 5.9 / 9.0 / 15.0 / 30.7 | 3.0 / 4.1 / 8.3 / 17.6 | 2.6 / 3.8 / 7.8 / 16.0 | 0.86 / 1.00 / 0.99 / 0.96 | 1.96 / 2.39 / 1.90 / 1.84 | 10 / 1 / 4 / 10 |
| 2 turret.sprayer | 6.1 / 11.6 / 34.2 / t/o | 7.0 / 27.3 / t/o / 86.6 | 4.0 / 13.8 / 66.8 / 44.9 | 3.7 / 5.2 / 18.5 / 37.6 | 0.87 / 0.42 / - / - | 1.64 / 2.23 / 1.85 / - | 32 / 12 / - / 30 |
| 2 turret.caster | 6.4 / 15.1 / t/o / 53.5 | 7.0 / 15.7 / 69.4 / t/o | 16.6 / 25.2 / t/o / t/o | 9.0 / 48.8 / t/o / t/o | 0.91 / 0.96 / - / - | 0.72 / 0.31 / - / - | - / - / 44 / - |

### 2. Builds per character (pack seeds 1-3, census rooms seeds 1-2; f1 / f6 / f11 / f20)

The census rooms are this tree's (`tuneCensusRoom` over solo runs 1-10): f1 run 2 room 0 (4 swarmer, 1 mortar); f6
run 2 room 11 (1 bomber, 3 swarmer, 1 stormcaller, 1 mender, 1 snatcher); f11 run 5 room 12 (11 enemies with a
bulwark, a mortar and three affixed); f20 run 3 room 11 (16 enemies, two affixed bulwarks, a chainhook, a pyrekeeper).

| fight | build | Knight s | Archer s | Mage s | Both s | Mage x Both | hits / min at f20 K / A / M / B |
|---|---|---|---|---|---|---|---|
| pack | no build | 1.4 / 1.4 / 1.8 / 3.5 | 1.6 / 4.5 / 5.1 / 10.2 | 3.1 / 6.4 / 8.0 / 14.3 | 1.4 / 1.4 / 1.8 / 3.5 | 2.24 / 4.57 / 4.51 / 4.04 | 68 / 0 / 0 / 68 |
| pack | Storm Blade | 0.3 / 0.5 / 1.2 / 2.5 | 0.5 / 2.6 / 3.4 / 8.1 | 0.7 / 2.6 / 4.8 / 8.6 | 0.4 / 0.5 / 1.0 / 2.5 | 1.77 / 5.06 / 4.80 / 3.47 | 65 / 0 / 0 / 65 |
| pack | Soul Swarm | 0.4 / 0.4 / 0.7 / 1.1 | 0.3 / 0.9 / 0.9 / 4.8 | 0.4 / 1.2 / 2.1 / 3.5 | 0.3 / 0.4 / 0.7 / 1.1 | 1.39 / 2.81 / 2.93 / 3.31 | 56 / 0 / 0 / 56 |
| pack | Executioner (Sharpened III) | 1.4 / 1.4 / 1.4 / 1.8 | 1.6 / 3.4 / 4.1 / 5.5 | 3.1 / 3.1 / 3.1 / 6.4 | 1.4 / 1.4 / 1.4 / 1.8 | 2.24 / 2.24 / 2.24 / 3.60 | 68 / 0 / 0 / 68 |
| pack | Counterstrike (Riposte III) | 1.4 / 1.4 / 1.8 / 3.5 | n/a | 3.1 / 6.4 / 8.0 / 14.3 | 1.4 / 1.4 / 1.8 / 3.5 | 2.24 / 4.57 / 4.51 / 4.04 | 68 / - / 0 / 68 |
| pack | Flurry (Swift Strikes III) | 0.8 / 0.8 / 1.3 / 2.2 | 0.9 / 4.0 / 4.3 / 9.1 | 1.8 / 3.0 / 4.2 / 7.0 | 0.8 / 0.8 / 1.3 / 2.2 | 2.31 / 3.79 / 3.30 / 3.26 | 65 / 0 / 0 / 65 |
| pack | Mirror Cloak (relic) | 1.4 / 1.4 / 1.8 / 3.5 | n/a | 3.1 / 6.4 / 8.0 / 14.3 | 1.4 / 1.4 / 1.8 / 3.5 | 2.24 / 4.57 / 4.51 / 4.04 | 68 / - / 0 / 68 |
| census room | no build | 2.1 / 9.3 / 35.3 / t/o | 1.6 / 10.6 / 75.0 / t/o | 2.7 / 9.8 / 98.0 / t/o | 1.4 / 7.4 / 34.1 / t/o | 1.98 / 1.33 / 2.87 / - | - |
| census room | Storm Blade | 1.8 / 8.8 / 27.3 / 142.2 | 1.1 / 10.2 / 52.8 / t/o | 1.4 / 7.2 / 71.1 / t/o | 1.2 / 7.2 / 25.1 / 139.7 | 1.13 / 0.99 / 2.83 / - | 28 / - / - / 27 |
| census room | Soul Swarm | 2.0 / 6.2 / 23.7 / 143.7 | 1.1 / 7.7 / 26.1 / t/o | 1.5 / 9.4 / 56.7 / t/o | 1.2 / 4.8 / 21.0 / 133.2 | 1.24 / 1.94 / 2.71 / - | 30 / - / - / 31 |
| census room | Executioner | 1.9 / 7.5 / 23.6 / 86.4 | 1.6 / 4.4 / 33.5 / 156.4 | 2.5 / 6.0 / 50.7 / 153.6 | 1.1 / 4.6 / 20.8 / 81.9 | 2.30 / 1.29 / 2.43 / 1.88 | 31 / 13 / 8 / 32 |
| census room | Counterstrike | 2.1 / 9.3 / 27.4 / 101.1 | n/a | 2.7 / 9.8 / 60.1 / t/o | 1.4 / 7.4 / 26.0 / 100.6 | 1.98 / 1.33 / 2.32 / - | 29 / - / - / 30 |
| census room | Flurry | 1.9 / 8.5 / 24.6 / 86.0 | 1.8 / 10.1 / 64.8 / t/o | 1.9 / 6.6 / 54.3 / 167.2 | 1.1 / 4.8 / 23.1 / 84.0 | 1.69 / 1.39 / 2.35 / 1.99 | 29 / - / 12 / 30 |
| census room | Mirror Cloak | 2.1 / 9.3 / 32.7 / 141.8 | n/a | 2.7 / 9.8 / 92.6 / t/o | 1.4 / 7.4 / 31.9 / 147.7 | 1.98 / 1.33 / 2.90 / - | 32 / - / - / 30 |

Every character times out on the f20 census room with no build (180 s cap); the spec allows a floor-20 time-out and
asserts every other fight is won. The Mage clears it only with Executioner and Flurry.

### 3. Bosses (floors 5 / 10 / 15 = Depth 1 / 2 / 3; seeds 1-2; the cap's floor 45.0 / 67.5 / 101.2 s)

| boss | build | Knight | Archer | Mage | Both | Mage x Both | Mage x Archer | hits / min f15 K / A / M / B |
|---|---|---|---|---|---|---|---|---|
| Mother Mayhem | no build | 58.9 / 91.4 / 136.1 | 75.9 / 112.9 / 162.2 | 62.1 / 99.9 / 159.3 | 57.7 / 90.2 / 137.3 | 1.08 / 1.11 / 1.16 | 0.82 / 0.88 / 0.98 | 66 / 9 / 7 / 68 |
| Mother Mayhem | Soul Swarm | 56.8 / 89.7 / 134.7 | 69.4 / 101.9 / 150.4 | 59.4 / 88.7 / 138.3 | 57.6 / 87.9 / 133.2 | 1.03 / 1.01 / 1.04 | 0.86 / 0.87 / 0.92 | 66 / 9 / 7 / 68 |
| Demon Lord | no build | 51.8 / 76.3 / 113.3 | 66.0 / 97.0 / 142.2 | 63.1 / 95.2 / 155.7 | 50.8 / 77.2 / 114.3 | 1.24 / 1.23 / 1.36 | 0.96 / 0.98 / 1.09 | 74 / 7 / 2 / 73 |
| Demon Lord | Soul Swarm | 51.7 / 77.2 / 113.9 | 63.5 / 94.7 / 139.6 | 59.2 / 86.2 / 133.0 | 50.6 / 77.1 / 112.9 | 1.17 / 1.12 / 1.18 | 0.93 / 0.91 / 0.95 | 73 / 8 / 3 / 74 |

### 4. Endless survival census (`run/mage.survival --census`: run seeds 1-12, to floor 20; 270 s)

| character | floor reached mean / median | alive entering f2 / f5 / f6 / f10 | deaths in room / boss / walk | hits per room f1-4 / f5-9 (rooms) | s per room f1-4 / f5-9 | rooms cleared f1-4 / f5-9 | boss fights killed / fought, s per fight | rolls / guards / Novas / heavy arrows |
|---|---|---|---|---|---|---|---|---|
| Knight | 4.5 / 5.0 | 11 / 9 / 0 / 0 | 3 / 8 / 1 | 0.41 (328) / 0.73 (52) | 6.6 / 6.6 | 320 / 52 | 0 / 8, 17.7 s | 23 / 174 / 0 / 0 |
| Archer | 4.7 / 5.0 | 12 / 10 / 0 / 0 | 5 / 6 / 1 | 0.05 (337) / 0.06 (47) | 6.5 / 9.4 | 335 / 44 | 0 / 6, 8.2 s | 169 / 0 / 0 / 1679 |
| Mage | 4.6 / 5.0 | 12 / 7 / 1 / 0 | 8 / 3 / 1 | 0.05 (329) / 0.19 (62) | 11.3 / 16.6 | 314 / 56 | 1 / 4, 29.8 s | 59 / 0 / 158 / 0 |
| Both | 5.0 / 5.0 | 12 / 12 / 0 / 0 | 0 / 11 / 1 | 0.23 (362) / 0.51 (68) | 4.1 / 5.4 | 362 / 68 | 0 / 11, 16.5 s | 58 / 107 / 0 / 0 |

**Read with care: the census measures the bots, and the floor-5 boss ends nearly every run.** AR13's census (Archer
mean floor 8.5, 9 of 17 bosses killed) no longer holds on this tree: every character's runs end at the first boss or
before it (the game changed since: Silver's base hearts one lower, docs/SILVER.md; the band 4-7 enemies and the
Shieldwall in early rosters). The Mage is the only one to kill a boss (seed 2, dying on floor 8). The room columns are
the useful comparison: the Mage takes the Archer's hits per room on floors 1-4 (0.05) and more on 5-9 (0.19 vs 0.06),
and spends **11.3 / 16.6 s per room against 6.5 / 9.4 (Archer), 6.6 (Knight), 4.1 / 5.4 (Both)**; 15 of her 329 rooms on
floors 1-4 were not cleared (a death or the 120 s cap), and 8 of her 12 deaths were in rooms (1 1/2 hearts).

### 5. The Arcane Nova (`sim/mage.nova`: floor 6, seeds 1-3)

Per room, no build (Mage / Knight):

| room | Mage s / room | casts / room | erased / cast (max) | empty / over 8 | parries / min | hits / min | Knight s / room | guards / room | erased / guard | parries / min | hits / min |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 3 sniper | 6.5 | 1.0 | 2.00 (2) | 0% / 0% | 18.3 | 0.0 | 5.2 | 2.0 | 3.50 | 81.5 | 0.0 |
| 2 reaper | 6.4 | 1.0 | 2.00 (2) | 0% / 0% | 18.8 | 9.4 | 4.2 | 2.0 | 6.00 | 172.1 | 14.3 |
| warbanner + 2 sniper + 2 swarmer | 9.0 | 2.0 | 2.00 (2) | 0% / 0% | 26.7 | 0.0 | 4.1 | 1.0 | 16.00 | 232.3 | 4.8 |
| 2 stormcaller | 5.5 | 0.0 | - | - | 0.0 | 10.9 | 4.1 | 0.0 | - | 0.0 | 0.0 |
| 2 turret.sprayer | 11.6 | 3.0 | 4.33 (7) | 0% / 0% | 67.5 | 0.0 | 13.8 | 12.0 | 6.08 | 318.2 | 26.2 |
| 2 turret.caster | 15.1 | 3.0 | 8.67 (15) | 0% / 33% | 103.1 | 35.7 | 25.2 | 22.0 | 9.77 | 511.2 | 42.8 |
| census room f6 | 9.8 | 1.0 | 0.00 (0) | 100% / 0% | 0.0 | 0.0 | 9.3 | 0.0 | - | 0.0 | 0.0 |

Per build, the 7 rooms summed (a "cast" is a Nova for the Mage, a guard for the Knight; max: one Nova / one guard tick):

| build | who | casts / room | erased / cast (max) | sparks / cast (cap 8) | Novas / guard ticks over 8 | parries / min | braces / room (room braces spent) | reflections / cast, hit, damage / cast | Stillwater cuts / restores / cuts with the Nova > 180 ticks away | hits / min | s / room |
|---|---|---|---|---|---|---|---|---|---|---|---|
| no build | Mage | 1.57 | 4.27 (15) | 3.64 | 3 | 44.1 | - | - | - | 10.3 | 9.1 |
| no build | Knight | 5.57 | 8.28 (18) | 6.90 | 27 | 294.2 | - | - | - | 23.1 | 9.4 |
| Bastion | Mage | 1.57 | 4.27 (15) | 3.64 | 3 | 44.1 | 0.33 (7 of 21) | - | - | 10.3 | 9.1 |
| Bastion | Knight | 11.57 | 21.88 (19) | 18.19 | 165 | 852.3 | 0.57 (13 of 21) | - | - | 27.7 | 17.8 |
| Citadel | Mage | 1.57 | 4.27 (15) | 3.64 | 3 | 44.1 | 0.48 | - | - | 10.3 | 9.1 |
| Citadel | Knight | 11.57 | 21.88 (19) | 18.19 | 165 | 852.3 | 3.57 | - | - | 27.7 | 17.8 |
| Mirror Cloak | Mage | 1.57 | 4.09 (13) | 3.64 | 3 | 45.3 | - | 4.09, 15 %, 1.21 | - | 9.1 | 8.5 |
| Mirror Cloak | Knight | 2.00 | 7.12 (16) | 5.33 | 12 | 175.5 | - | 3.98, 43 %, 3.43 | - | 12.9 | 4.9 |
| Thunder Guard | Mage | 1.52 | 2.94 (8) | 2.94 | 0 | 36.5 | - | - | - | 9.7 | 7.4 |
| Thunder Guard | Knight | 1.62 | 8.56 (18) | 6.32 | 11 | 192.8 | - | - | - | 10.6 | 4.3 |
| Stillwater | Mage | 1.57 | 3.00 (8) | 3.00 | 0 | 35.0 | - | - | 12 / 3 / 0 | 9.5 | 8.1 |
| Stillwater | Knight | 2.24 | 10.66 (18) | 8.36 | 18 | 273.2 | - | - | 19 / 16 / 0 | 12.0 | 5.2 |

(The Knight's Bastion guard is the 27-tick full ring: the guard bot holds it on every near bullet, which slows its
clears; AR13 / LG7's reading.) On real floors (the survival census) the Mage cast 169 Novas: 0.99 erased per cast (max
6), 94 erased nothing (a body set them off), none over the cap; parries 1.5 a minute.

### 6. Missiles (`sim/mage.missiles`: KIND_ROOMS at f6 / f20, seeds 1-3; and the survival census)

Open arena, no build:

| room | floor | s to clear | missiles fired | hit / blocked / expired | s to hit | kills: missile / splash / Nova / other |
|---|---|---|---|---|---|---|
| 8 swarmer (pack) | f6 / f20 | 6.4 / 14.3 | 48 / 109 | 100 / 0 / 0 %; 96 / 0 / 4 % | 0.28 / 0.34 | 24: 100 / 0 / 0 / 0 %; 24: 100 / 0 / 0 / 0 % |
| 3 sniper | f6 / f20 | 6.5 / 22.8 | 48 / 163 | 100 / 0 / 0 %; 99 / 0 / 1 % | 0.56 / 0.52 | 9: all missile; 9: all missile |
| 2 bruiser | f6 / f20 | 8.7 / 32.1 | 66 / 242 | 100 %; 100 % | 0.38 / 0.35 | all missile |
| 3 imp | f6 / f20 | 4.9 / 17.4 | 39 / 129 | 100 / 0 / 0 %; 94 / 0 / 6 % | 0.56 / 0.59 | all missile |
| 2 slime (+4 small) | f6 / f20 | 11.2 / 44.8 | 87 / 336 | 100 %; 100 % | 0.33 / 0.29 | 18: 67 / 17 / 17 / 0 %; 18: all missile |
| 1 summoner (+summons) | f6 / f20 | 4.6 / 22.5 | 36 / 170 | 100 %; 100 % | 0.52 / 0.47 | 9: all missile; 21: 95 / 0 / 5 / 0 % |
| 4 bomber | f6 / f20 | 4.7 / 10.2 | 36 / 78 | 100 %; 100 % | 0.29 / 0.23 | 12: all missile; 12: 75 / 0 / 0 / 25 % (their own blasts) |
| 2 charger | f6 / f20 | 10.4 / 40.9 | 80 / 309 | 100 %; 99 / 0 / 1 % | 0.48 / 0.46 | all missile |
| 2 stormcaller | f6 / f20 | 5.5 / 18.2 | 42 / 138 | 92 / 0 / 8 %; 98 / 0 / 2 % | 0.69 / 0.65 | all missile |
| 2 reaper | f6 / f20 | 6.4 / 25.3 | 48 / 182 | 100 %; 98 / 0 / 2 % | 0.41 / 0.36 | all missile |
| warbanner + 2 sniper + 2 swarmer | f6 / f20 | 9.0 / 29.6 | 65 / 218 | 100 %; 99 / 0 / 1 % | 0.50 / 0.51 | all missile |
| 2 turret.sprayer | f6 / f20 | 11.6 / t/o | 81 / 588 | 100 %; 100 % | 0.45 / 0.42 | all missile |
| 2 turret.caster | f6 / f20 | 15.1 / 53.5 | 84 / 258 | 100 %; 100 % | 0.60 / 0.31 | all missile |
| **every room** | | | **3,680** | **99 / 0 / 1 %** | **0.42** | **279: 96 / 1 / 1 / 1 %** |

**On real floors** (the survival census, 12 runs): **12,317 missiles, 41 % hit, 52 % blocked, 7 % expired**, 0.50 s to
a hit; 2,332 kills: 90 % missile, 0 % splash, 3 % Nova, 6 % other. The 6,451 blocked: **4,878 on a Shieldwall's
shield** (76 % of the blocked, 40 % of every missile fired), 1,456 on wall tiles (568 fired into a wall at hand, 614
with no enemy left in range: overkill missiles flying on, 267 steering at an enemy out of their sight, 7 at one in
sight), 104 on pieces, 13 none of these. (A one-off diagnostic, not kept: per seed the shield share is 0-1,776
missiles, all with a bulwark within 1.5 of the missile, floors 2-5.)

Speeds for the homing question: missile 9 world units / s turning up to atan(0.25) = 14 degrees a tick (a turning
radius of 0.61 tiles); the player walks 6; enemies walk 2 (bruiser) to 5 (Snatcher; imp 3.2, bomber 4, swarmer 4.2,
jackal 4.6, Goldling 5.1); only dashes reach 11 (the charger's charge, the swarmer's lunge), for a few ticks; the imp
blinks 4.25-5 from the player and the missile retargets.

### 7. Offers per pool (`run/mage.offers`: 1,000 simulated runs per policy and pool, by floor 6 / 11)

**The Mage's mask is the Knight's** (asserted: `eligibleBoonMask` equal; 18 boons / 16 duos), so every offer number of
hers is the Knight's to the digit: greedy by floor 11 duos 54.2 % (Knight 54.2, Archer 50.8, both weapons 51.6),
evolutions 3.34 (3.34 / 3.37 / 3.38), legendaries 0.41 (0.41 / 0.43 / 0.42); random 58.7 % / 2.21 / 0.49;
duo-seeking 98.3 % / 2.71 / 0.45; Greed's pool empty 0.1 % (mean size 4.05); boss-draft duo available f5 / f10 10.6 /
20.1 % (greedy). **Relics**: the Mage's pool is 4 (Mirror Cloak, Hourglass, Vampire Fang, Second Wind), the Knight's;
relic sources by the end of floor 1 / 2 / 3 / 5 / 10: 1.65 / 3.45 / 5.25 / 8.70 / 17.55 (solo runs 1-20), so a
relic-taker empties a 4-relic pool by floor 3 in 95 % of runs (median floor 2), a 3-relic pool in 100 %.

### Readings

- **Homing makes aim irrelevant in the open.** 99 % of missiles hit in the arena, 0.42 s after launch; no enemy kind
  escapes them (imps 94-100 %, chargers 99-100 %, bombers 100 %): nothing on foot is faster than 9 and the turning
  radius is 0.6 tiles; the dashes last a few ticks and a blinking imp is simply retargeted. The plan's risk ("must be
  outrun by imps and chargers") is borne out: they are not outrun.
- **On real floors half the missiles never reach an enemy, and it is the Shieldwall, not the walls.** 41 % hit; the
  Shieldwall's front takes 40 % of every missile fired (homing steers at the nearest enemy, often the Shieldwall, and
  a guarding front covers the allies behind it); walls take 12 % (fired into a wall at hand, overkill missiles flying
  on, a few steering at an enemy behind a wall); pieces 1 %. The bot never closes in to break the guard with the Nova
  (the only Mage tool that does), so Shieldwall rooms stall: this is most of her 11.3 s per room.
- **She is slow, not fragile, in the arena.** Rooms by kind 1.15-6.8x the old player (mostly 1.3-2.6x) and mostly
  0.9-1.6x the Archer (faster on imps 0.53-0.67x, snipers and the Warbanner room; slowest against the summoner 2.0-2.3x
  and Oozes); census rooms 1.3-2.9x Both; bosses 1.03-1.36x Both and 0.82-1.09x the Archer (faster on Mother Mayhem). The
  kit is the bow stream's 5 dps with perfect aim and no charge; builds narrow the gap (Executioner, Flurry and Soul
  Swarm halve her f11 census room). God-mode hits / min are the Archer's (0-7 in most rooms).
- **The splash is invisible.** 1 % of arena kills, 0 % on real floors: 0.6 world units from the struck enemy's centre
  reaches only a body touching it (two swarmers touching are 0.6 apart).
- **The Nova is not too strong.** 1.6 casts per arena room, 4.3 bullets each (the Knight's guard: 5.6 a room, 8.3
  each, parries 294 / min against her 44); on real floors 1 bullet a cast and 56 % of casts erased nothing. The 240-tick
  cooldown binds only in the caster-turret room (3 casts in 15 s). Hits / min in the bullet rooms 10.3 against the
  Knight's 23.1 (she is rarely where the bullets are).
- **Mirror Cloak is weak off the Nova**: as many reflections as the Knight's guard (4.1 a cast) but 15 % hit against
  43 %, 1.2 damage a cast against 3.4 (cast from 5.5 tiles, the reflections live 0.75 s); census f11 92.6 s against
  98.0 s without it. The risk's "a Nova into a dense volley returns every bullet" is not borne out.
- **Thunder Guard's cap does not bind the Nova harder** (MG4's question): 3 of 33 Novas erased more than 8 (all in the
  caster room, max 15), so the cap cost 15 % of her would-be sparks (3.64 of 4.27) against 17 % of the Knight's per
  guard (6.90 of 8.28); with Thunder Guard owned, no Nova passed 8.
- **Stillwater's 180-tick window against the 240-tick cooldown never decided a case** (0 of 12 cuts with the Nova more
  than 180 ticks away); she restored 3 of 12 cuts against the Knight's 16 of 19 because the bot casts only on a volley
  and a cut is not always followed by one.
- **Bastion braces less for her**: 0.33 a room (7 of 21 rooms reach 10 stopped bullets) against 0.57; Citadel 0.48
  against 3.57.
- **Counterstrike is her best guard-side build** (f11 census room 60.1 s against 98.0 without; the Knight's 27.4
  against 35.3). Flurry gives her the only f20 census clear besides Executioner.
- **Pools: no change** (the Knight's pool exactly).

### Recommendations (owner calls; nothing changed here)

Numbered as in "Open owner calls" (call 1 is the spells' colour).

2. **Missiles and the Shieldwall** (40 % of her missiles on real floors end on a Shieldwall's front). Options: (a)
   accept: the Shieldwall is her counter, broken by walking in and casting the Nova (a codex / first-meeting line could
   say so; a player will do it, the bot does not); (b) missiles never steer at a guarding Shieldwall's front: steer at
   the nearest enemy it does not cover (a rule in `missiles.ts`, Mage replays only); (c) a missile blocked by a shield
   still bursts (the splash behind the shield; the splash is near zero today, see 5). Suggested: (a) with the codex
   line, then measure a bot that closes for the Nova; (b) if the playtest shows Mages stalled at Shieldwalls.
3. **Homing in the open ("plays herself").** 99 % hits, nothing outruns them. Options: (a) accept: her price is clear
   speed (4) and 1 1/2 hearts; (b) `missileTurn` 0.25 -> 0.12 (a turning radius near 1.3 tiles: missiles fired off
   target swing wide, a dashing charger or a blinking imp escapes more often); (c) `missileSeekRange` 7 -> 4 (they fly
   straight until close: the facing matters at launch); (d) `missileSpeed` 9 -> 7. Suggested: (a) for the playtest,
   (c) first if aim must matter.
4. **Clear speed** (rooms mostly 1.3-2.6x the old player and 0.9-1.6x the Archer; survival 11.3 s a room against 6.5).
   Options: (a) accept; (b) `damage` 2 -> 3 (7.5 dps: a third faster everywhere); (c) `missileTicks` 24 -> 18 (6.7
   dps; more Flurry triples and Storm Blade counts too); (d) decide 2 first (most of the survival gap is the Shieldwall)
   and re-measure. Suggested: (d), then (c) if she is still past 1.5x the Archer per room.
5. **The splash** (1 % of kills; owner answer 4 asked for a small splash that does something). Options: (a) accept;
   (b) `splashRadius` 0.6 -> 1.0; (c) measure it from the struck body's edge (its radius + 0.6). Suggested: (c) (it
   reaches a neighbour in a pack whatever the body size).
6. **Nova cooldown** (240). Options: (a) keep; (b) 180 (= Stillwater's window, more Novas in turret rooms); (c) 300.
   Suggested: (a): not too strong, rarely bound.
7. **Mirror Cloak off the Nova** (weak: 15 % of reflections hit, 1.2 damage a cast against the Knight's 3.4). Options:
   (a) accept (a mild relic for her); (b) the Nova's reflections home like missiles; (c) a longer life for them (1.5 s).
   Suggested: (a); (b) if players skip it.
8. **Thunder Guard's cap per Nova** (MG4). Options: (a) keep `THUNDER_GUARD_MAX` 8 per guard tick, so per Nova; (b) 16
   per Nova. Suggested: (a): it costs her the same share as the Knight.
9. **Stillwater and the Nova** (3 of 12 cuts restored, against 16 of 19). Options: (a) accept; (b) a Nova cast within
   the window restores even if it erased nothing. Suggested: (a); (b) if a playtest finds the duo dead for her.
10. **Bastion / Citadel off the Nova** (0.33 / 0.48 braces a room against 0.57 / 3.57). Suggested: no change.
11. **Hearts** (`MAGE_HEARTS_MAX_DELTA` -3, 1 1/2 hearts): survival mean floor 4.6 (Knight 4.5, Archer 4.7, Both 5.0),
   8 of 12 deaths in rooms, hits per room the Archer's on floors 1-4. Options: (a) keep; (b) -2 (2 hearts, the Knight's).
   Suggested: (a); re-measure after 2 / 4 (her room deaths follow her long room times).
12. **Pools and offers: no change** (the Knight's pool to the digit; relics 4).

**Not measured.** Party play and a Mage beside a teammate (her Nova covers them), the Daily, human aiming (the bot
aims perfectly; homing makes that close to a human anyway), a bot that closes in on a Shieldwall to Nova its guard, the
missile's Jackal / Mender / Mortar interactions per room, relics other than Mirror Cloak, curses and boosts, Rebuke,
Full Heart and Storm Blade's spark counts off missiles (built and specced in MG4, not tabled here), the floors past 5
(the census's runs end at the first boss).

**Ran** (the final tree): `run/mageLock` 9 / 9 (no hash moved); the new specs `sim/mage.ttk.rooms`, `sim/mage.ttk.builds`
(2), `sim/mage.ttk.boss.mayhem`, `sim/mage.ttk.boss.demonlord`, `sim/mage.nova` (2), `sim/mage.missiles`,
`run/mage.offers` (3), `run/mage.survival` (4, smoke; and `--census`, 4, 270 s); the AR13 specs on the harnesses this
task touched: `sim/archer.ttk.boss.demonlord`, `run/archer.survival` (smoke). `typecheck`, eslint and prettier on every
changed file, `check:docs`, `check:locals` (none at or above 185). **Not run**: the full suite / `npm run verify` (16 h
here), the other AR13 specs (their harness paths are unchanged: the Knight / Archer / Both rows above reproduce them),
`npm run facts` / `tasks:open` (MG13).

## MG13 (as built): docs and verification

**Built** (2026-11-30): the leftover override and the docs. No sim, dungeon, lockstep, hash, replay or fixture change.

- **`bestiary.secret.crack.mage`**: the first-knock card for the Mage, "A hollow wall. An Arcane Nova, a Charger's
  charge or a Wrecker roll could break through." (the Archer's line with her opener; her missiles only knock). Theme
  `SECRET_BESTIARY_MAGE_KEY` (secrets.ts), the placeholder line (vale reads it), appended to `CHARACTER_OVERRIDE_KEYS`
  (eleven `.mage` overrides), an `l10n/context.json` note in the Archer's pattern (`max` 100). Read through the generic
  `characterStringKey`, so no client change. Specs: `theme/secrets.spec` (the key, membership, not required, the text,
  every bundled pack has it), `theme/characters.spec` (its row), `view/sighting/sighting.spec` (the Mage's card key).
- **Docs**: this doc's Status (built MG0-MG13; open: owner calls 1-12, MG14, the Prismatic Robe pass, the
  `combat.luau` split); CLAUDE.md's row after the Archer's; `docs/README.md` (Features); the decision-log entry "The Mage
  (2026-11-30, docs/MAGE.md)" in `docs/DECISIONS.md`; the Studio checklist 1-7 plus the playtest as
  **`docs/STUDIO_PASS.md` session 7** (lines 7-1 to 7-8: the pass was built on 2026-11-21 and no later feature had lines
  there, so the Mage's are one session of their own); `docs/OPEN_TASKS_TRIAGE.md` a row for the Mage's log entry, the
  Mage in issue T2's body and a new issue F11 (the Prismatic Robe pass, the `combat.luau` split); statements the Mage
  made false, minimally, with a pointer here: `docs/SILVER.md` (the unlocks line, tier 6's "next character"),
  `docs/COSMETICS.md` (the dye regions), `docs/CODEX.md` (`Knight only` / `Archer only` -> `Knight and Mage only` on
  Riposte and Mirror Cloak, three places), `docs/SECRET_ROOMS.md` (the openers, the first-knock card, "last" in
  `CHARACTER_OVERRIDE_KEYS`), `docs/SILVER_TOPUP.md` (any locked character's card). A duplicated copy of MG6's "Ran"
  paragraph at the head of MG8's section (a merge leftover) was removed. `npm run tasks:open`: 185 open tasks, 70 log
  entries with pending notes (the Mage's among them). `npm run facts`: `facts:check` up to date (the override is not a
  required string, so no fact moved).
- Not changed: CLAUDE.md's `docs/SILVER_TOPUP.md` row still says "the character screen's locked Archer card" (the doc
  itself now says any locked character's card); the Continue (2026-11-22) and Silver top-up (2026-11-27) features have
  no lines in STUDIO_PASS / OPEN_TASKS_TRIAGE either (both docs predate them).

**Verification** (this worktree, Linux, 2 cores, shared with a review agent):

- `npm run verify:static` (all of it: typecheck, lint, format:check, check:docs, docs:check, check:assets,
  check:autolocalize, check:kvnames, test:art, test:checks, test:l10n): **passed**, 4 min 48 s. `check:docs` 1,168 files,
  no undocumented export; `check:assets` clean; `check:autolocalize` 1,852 files; `check:kvnames` 175 names; `test:art`
  368 tests, 363 pass, 5 skipped (packs not on this box), 0 fail; `test:checks` 70 / 70; `test:l10n` 36 / 36.
- `npm run verify:build` (build, check:locals, facts:check): **passed**, 1 min 35 s. `check:locals` 1,205 modules, none
  over 200, **0 at or above 185** (`combat.luau` 151, the fullest sim module: open item in Status). `npm run l10n:check`
  (after the build): 0 errors, 0 warnings.
- The changed files' specs: `theme/secrets`, `theme/characters`, `view/sighting`, `theme/enemyVariants`: 4 suites, 54
  tests passed (2 s).
- **The broad spec sweep was stopped at the owner's request** (17:03) after about 18 minutes of spec runtime. What ran,
  every spec passed, **no failure**:
  - (a) `shared/sim` without the tuning censuses (`*.ttk.*`, `*census*`, `sim/archer.*`, `sim/mage.*`;
    `sim/builds/mage.spec` included): **113 files, 1,588 tests, all passed**, about 603 s of suite time (106 files /
    510 s, then the box restarted mid-run and the 7 files left were run again: 111 tests, 93 s). The slowest:
    `legendaries.bastion.roll` 56 s, `legendaries.bastion.guard` 47 s, `bossAct1` 32 s.
  - (b) `shared/run` without the censuses (`*census*` / `*Census*`, `newEnemies*Pool.*`, `*.tuning`, `poolHighWater.*`,
    `replay.bench`, `run/archer.*`, `run/mage.*`; `run/mageLock` included): **32 of 39 files, 300 tests, all passed**,
    491 s of suite time, then stopped. `run/mageLock` was among them (no hash moved).
- **Not run**: the rest of group (b) (`run/stageInput`, `run/swordSpacing.smoke`, `run/swordSpacing`,
  `run/telemetry`, `run/tutorial`, `run/upgrades`, `run/validate`); (c) `shared/lockstep` (10 files); (d) `shared/view`,
  `shared/theme`, `shared/play` (323 files; only the four above); (e) everything else under `shared/` (98 files:
  dungeon without its censuses, wallet, cosmetics, codex, lobby, settings, daily, onboarding, leaderboard, characters,
  l10n, tutorial, records, silver, invite, spikes, jsmath, crypto); every census and tuning spec (sim `*.ttk.*`, the
  run / dungeon censuses, `newEnemies*Pool.*`, `poolHighWater.*`, `swordSpacing.census.*`, `snagCensus.*`, the view's
  endless census shards); `npm run verify:specs` / `npm test` / `npm run verify` as a whole (16 h here); Studio (MG14).
  The known platform failure `dungeon/forge/forge.spec.ts` "EncounterRng is the sim's new Rng(seed)" (the NaN sign bit,
  docs/CI.md CI1) was not reached.

## Review fixes (as built)

Branch `mage-range` (from `mage` @ `448f4910` plus `f374b8ab`, MGD15). An independent review of the branch found six
issues; all are on Mage-only paths. No Knight, Archer, M1, tutorial or golden hash moved (`run/mageLock` 9 / 9,
`sim/golden`, `sim/determinism`, `sim/hash`).

1. **A Nova reflection at 9 was a missile** (important). `isWandMissile` told a missile from a Mirror Cloak reflection
   off the Nova only by kind PLAYER + the wand's source + speed 9. The sniper fires `shot(9)` (`sniper.ts`), unscaled
   on endless floor 1 and outside endless, so a reflected sniper shot homed (`stepMissiles`), burst (`missileStruck`)
   and counted for Storm Blade. MG2's note that no enemy bullet flies at 9 was wrong (corrected there). **Fix:** the
   Nova's reflections carry their own payload source, **`WAND_REFLECT_SOURCE`** = `BUILD_SOURCE_BASE - 1` = 127
   (`wandData.ts`, exported by the weapons barrel; `castNova` passes it as `sweepArc`'s `reflectSource`). That is the
   smallest sound fix: no new payload field, no change to the Knight's sword reflections (they keep the sword's
   source), and the value is neither a weapon source nor a build source, so a reflection's kill procs at generation 0
   as before (`killGenOfSource`, `sourceEffect` -1). `isWandMissile` is unchanged in code; its comment and
   `payload.ts`'s field table say so. The view's `isWandShot` accepts both sources, so the returns still draw as the
   missile (MG8). Mage hashes with Mirror Cloak move (a reflection's payload); no other.
2. **Thunder Guard sparked from a Jackal's parry entry** (important-low). `castNova` took `guardFrom` before
   `sweepArc`, whose actor walk pushes a staggered Jackal's parry entry (`jackalNovaStop` -> `stagger`) before the
   bullet walk's erases, so `buildsOnRiposteGuard` sparked from the Jackal's entry and dropped the last bullet's.
   **Fix:** `guardFrom = guardX.size() - cancels` after the sweep (the bullet walk is the sweep's last pass; its
   entries are the last `cancels`). Mage + Jackal + Thunder Guard hashes move; no other.
3. **`MissileBursts.reset()` was never called** (nit). AudioController now resets it beside the treasure and secret
   trackers on run start, floor change and run exit.
4. **The view's burst detector was loose** (nit, view only). `missileBurstAt` counted any non-free slot (old corpses
   too) within the radius + 0.4. Now: only missiles (`isWandMissileShot`: the wand's own source; the impacts feed has
   no velocity, so not the speed test) feed `MissileBursts` and FxSpriteController's flash; an actor counts while
   alive or within `MAGE_VIEW.burstCorpseTicks` 3 of its death (the killing missile bursts); the reach is the sim's hit
   test (`radius + PLAYER_BULLET_RADIUS`) plus `burstSlackTiles` **0.1** (was 0.4 past the radius); and no burst where
   a guarding Shieldwall's shield covers the point (new pure `shieldCoversPoint(a, x, z)` in `sim/combat/shield.ts`:
   `shieldStopsBullet`'s geometry without the heading, the guard list or a pin; not called by the sim). Exposing the
   sim's burst queue was not done: it is module scratch emptied every tick, and the view diffs frames that can span
   several ticks, so it would need a new per-state feed and its clone / clear plumbing.
5. **Magic numbers** (nit). The ALT shade's gradient rotation is `ALT_COOLDOWN_VIEW.shadeRotation` (90), read by
   WeaponPanel's `AltGlyph` and TouchControlsController (its local `SHADE_ROTATION` removed). `MAGE_VIEW.burstScale`
   divides by `BULLET_HIT_TILES`, read from where it is defined: vale's `VALE_FX["fx.bullet.hit"].sizeTiles` (0.5; the
   value is unchanged, 2.4).
6. **"Flame Nova" in the design** (nit, docs). The design sections (intro, player experience, the reuse table, the
   wand's ALT, the rules heading, now **"Arcane Nova's rules"**, the builds table, MG3's task) say "Arcane Nova"; the
   code comments that cite the heading follow. MGD5, open call 1 and MG3's as-built keep "Flame Nova" as history
   (MGD14 explains the switch).

Also: the survival census at the new range (MGD15's note).

**Specs** (each fails before its fix, checked by building the tree with the old `wand.ts`):
- `sim/builds/mage.spec.ts`: "a reflected bullet at the missile's own speed (the sniper's 9) never steers, bursts or
  counts for Storm Blade" (a SNIPER bullet at 9 into a Nova with Mirror Cloak + Storm Blade: the return's source 127,
  not a missile, flies straight past an enemy in seek range, strikes one without a splash on its neighbour, `bigHits`
  0, no spark; before: source 5, a missile); "a Nova that staggers a lunging Jackal sparks from the erased bullets
  only, never the Jackal's parry entry" (3 and 10 bullets: the sparks start at `guardX[1]`, min(n, 8) of them;
  before: the first spark at the Jackal's rim). The Mirror Cloak spec here and in `sim/nova.spec.ts` now expect
  `WAND_REFLECT_SOURCE`.
- `view/mage.spec.ts`: returns draw as the missile but never burst; the hit reach (the old 0.4 slack fails); a corpse
  only within `burstCorpseTicks`; a guarding Shieldwall's front (and an ally it covers) no burst, its back a burst,
  its shield down a burst; `MissileBursts` ignores a return at a body; the burst scale against `VALE_FX`.

**Ran:** `npx tsc --noEmit -p .`; `npm run build`; `sim/builds/mage` + `sim/nova` + `sim/wand` + `view/mage` +
`sim/jackal` + `sim/hash` + `sim/constants` (108 passed); `sim/builds/` (all 15 files, Riposte / Thunder Guard / duos
included) + `run/mageLock` (9 / 9) + `sim/golden` + `sim/determinism` + `sim/combat.determinism` (352 passed);
`shared/play` + `view/hud` (890 passed); `run/mage.survival --census` (4 passed, 314 s); `check:docs` (no gap),
`check:locals` (none at or above 185); eslint and prettier on every changed source file. **Not run:** the full suite /
`npm run verify` (16 h here), Studio (the burst flash, the HUD shade).
