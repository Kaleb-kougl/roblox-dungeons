/**
 * One deterministic tick of the simulation (source: `src/sim/step.ts`).
 *
 * Rules for everything called from step():
 *  - no math.random, clocks, or other non-deterministic sources (use rng.ts),
 *  - no trig (sin/cos/atan2 can differ between engines); + - * / and math.sqrt are IEEE-exact,
 *  - no reading render state, frame delta, or device state: the InputFrame is the only input,
 *  - iterate in a fixed order (arrays, not Map/Set of objects keyed by identity).
 *
 * @module
 */

import { EMPTY_INPUT, type InputFrame } from "./input";
import { clearEvents, type SimState } from "./state";
import { killPlayerState, playerTraits, stepPlayer } from "./player";
import { stepCombat } from "./combat/combat";
import { clearGuardEvents } from "./combat/shield";
import { clearHookEvents } from "./combat/hookEvents";
import { clearHealEvents } from "./combat/healEvents";
import { simWorldConfig, stepEndless, type EndlessConfig } from "./endless";
import type { EncounterConfig } from "./combat/actors/encounter";
import { clearScoreEvents, stepScore, type ScoringConfig } from "./score/score";
import { clearRunEvents, closeDraft, stepDraft, stepRun } from "./progression/progression";
import { SOLO_PLAYER, isDraftOpen } from "./progression/runMods";
import { hasLeftBit, markPlayerLeft, partySize, playerAt, weaponsAt, type PartyConfig } from "./party";
import { CONTINUE_BUTTON, FORFEIT_BUTTON } from "./partyData";
import type { TutorialSimConfig } from "./tutorial/tutorial";
import { clearBreakableEvents, type BreakablesConfig } from "./breakables/breakables";
import { clearDropsEvents, stepDrops, type DropsConfig } from "./drops/drops";
import { boostsOnPlayerDied } from "./drops/boostMods";
import { clearAffixEvents, type AffixesConfig } from "./affixes/affixes";
import { stepDevToggle, type DevSimConfig } from "./dev/dev";
import { clearBuildEvents, type BuildsConfig } from "./builds/builds";
import { clearPelletsEvents, type PelletsConfig } from "./pellets/pellets";
import { stepPellets } from "./pellets/stepPellets";
import { clearTreasureEvents } from "./treasure/treasure";
import type { TreasureConfig } from "./treasure/treasureData";
import { stepTreasure } from "./treasure/stepTreasure";
import { clearPactsEvents, type PactsConfig } from "./pacts/pacts";
import { stepPacts, stepPactsWave } from "./pacts/stepPacts";
import { holdAbsoluteTimers } from "./pacts/holdTimers";
import { clearGoldenEvents, type GoldenConfig } from "./golden/golden";
import { stepGolden } from "./golden/stepGolden";
import { clearSecretsEvents } from "./secrets/secrets";
import { stepSecrets } from "./secrets/stepSecrets";
import type { SecretsConfig } from "./secrets/secretsData";
import { clearSilverEvents, type SilverConfig } from "./silver/silver";
import { clearContinuesEvents, continueSoloRun, type ContinuesConfig } from "./continues/continues";
import type { SolidCells } from "shared/dungeon";
import type { PlayerTraits } from "./playerData";
import { tickSpacing } from "./combat/spacing";
import type { SpacingConfig } from "./combat/spacingData";

export { PLAYER_RADIUS, PLAYER_SPEED } from "./playerData";

/**
 * An axis-aligned rectangle on the ground plane, world units, that a mover's center is clamped into when the config has
 * no world collision. The edges are inclusive.
 */
export interface SimBounds {
	/** Least world x a center may have. */
	minX: number;
	/** Greatest world x a center may have. */
	maxX: number;
	/** Least world z a center may have. */
	minZ: number;
	/** Greatest world z a center may have. */
	maxZ: number;
}

/**
 * Resolves one tick of movement against the world: from (x, z), try to move by (dx, dz), return where the mover ends
 * up. MUST be pure and deterministic; it is part of the sim, so live play and replays must be given the same resolver.
 * The sim calls it with moves of length <= MAX_MOVE_STEP (0.1 world units): once per walking tick, and in equal
 * sub-steps when the player moves faster (the dodge roll covers ~0.18 per tick, so two calls).
 * Example: `(x, z, dx, dz) => moveCircle(dungeon, x, z, dx, dz, PLAYER_RADIUS)` (shared/dungeon, `circleMover`).
 * `solid` (docs/DECOR.md D4): the sim passes the intact breakables' cells (breakables/breakables.ts `solidCells`) when
 * the run has any, and they block like wall tiles; undefined otherwise (every fixture, M1, the tutorial), so the
 * resolver takes exactly its grid-only path. Same for ActorMover and BulletBlocker.
 */
export type MoveResolver = (
	x: number,
	z: number,
	dx: number,
	dz: number,
	solid?: SolidCells,
) => { x: number; z: number };

/**
 * Bullet vs world (E1.6): true when a bullet whose center is at world (x, z) has hit something solid and must be
 * consumed. Same purity rules as MoveResolver. Example: `bulletBlocker(dungeon)` (WALL or VOID tile).
 */
export type BulletBlocker = (x: number, z: number, solid?: SolidCells) => boolean;

/**
 * Moves a circle of `radius` (an actor's body) from (x, z) by (dx, dz) through the world (E1.8). Same purity rules and
 * call contract as MoveResolver, but radius-aware. Example: `actorMover(dungeon)`.
 */
export type ActorMover = (
	x: number,
	z: number,
	dx: number,
	dz: number,
	radius: number,
	solid?: SolidCells,
) => { x: number; z: number };

/** Stress mode (E1.6, `?stress=N`): keep about `bullets` enemy bullets alive, in rings from (x, z). */
export interface StressConfig {
	/** How many enemy bullets to keep alive (floored to an integer). 0 or less turns stress mode off. */
	bullets: number;
	/** World x the rings are fired from. */
	x: number;
	/** World z the rings are fired from. */
	z: number;
}

/**
 * Everything that shapes a run besides the seed, the spawn and the input. Read once at run start (createSimState
 * builds combat state from it) and passed to every step(); live play and replays must use the same config.
 * Function members are callback PROPERTIES (called with `.`), so plain arrow functions plug in.
 */
export interface SimConfig {
	/** Rectangular arena clamp (the greybox fallback). Ignored when `moveResolver` is set. */
	bounds?: SimBounds;
	/** World collision (e.g. a dungeon floor). Replaces the `bounds` clamp when set. */
	moveResolver?: MoveResolver;
	/**
	 * Bullet vs world collision (E1.6). When set, bullets are consumed where it returns true and the bullet
	 * simulations' bounds culling is off; when absent, a +/-FALLBACK_BULLET_BOUNDS cube around the origin culls them.
	 */
	isBulletBlocked?: BulletBlocker;
	/**
	 * Body vs world, one cell (Roblox port): true where a body cannot stand (a wall, void or pool tile; `bodyBlocker`).
	 * Read by the imp's blink rule. Endless floors set it; absent (M1, every fixture): isBulletBlocked stands in.
	 */
	isBodyBlocked?: BulletBlocker;
	/**
	 * The room id of the FLOOR cell under world (x, z), or -1 (a corridor or doorway cell, a wall, outside the grid):
	 * shared/dungeon `roomIdAt` on the floor's Forge dungeon, the exact cell rule room entry and the room edges' dashed
	 * line use (docs/NEW_ENEMIES_3.md NT0 finding 10). Read only by the Mortar (NTD3: it fires only while its target
	 * stands in its own room) through SimCtx.roomIdAt. Endless floors set it (run/endless.ts endlessFloorWorld);
	 * absent (M1, every fixture, hand-built arenas): SimCtx.roomIdAt is -1 and the Mortar uses the encounter rectangle.
	 * A pure callback: unhashed config like isBodyBlocked.
	 */
	roomIdAt?: (x: number, z: number) => number;
	/** Actor movement through the world (E1.8). Without it actors use the `bounds` clamp, else move freely. */
	actorMover?: ActorMover;
	/**
	 * Steering movement (Roblox port): when set, the room enemies' steered walks (`walkToward(..., STEER)`: chasing,
	 * walking home, a sniper looking for a line) move with this instead of `actorMover`. Every other actor move keeps
	 * actorMover: lunges, strafes, separation, and the boss's charge and reposition (unsteered walkToward). Endless
	 * floors set it to `actorSteerMover(dungeon)` (rounds solid pillars, and wall ends the move already clips). Absent
	 * (M1, every golden fixture): actorMover everywhere, exactly as in the web build.
	 */
	actorSteerMover?: ActorMover;
	/** What stands where at run start, plus room geometry for AI (E1.8). Absent: no actors. */
	encounter?: EncounterConfig;
	/**
	 * Weapon id per weapon set (E1.8; undefined / "" = empty set). Absent: DEFAULT_LOADOUT. With `endless`, the run
	 * config's own loadout wins over floor 1's world's (docs/ARCHER.md AR0 / AR3: createSimState reads
	 * `config.loadout ?? world.loadout`; for every other config the two are the same object).
	 */
	loadout?: ReadonlyArray<string | undefined>;
	/**
	 * Player 0's roll traits (docs/ARCHER.md AR3: the Archer's longer roll; player.ts playerTraits). Absent:
	 * NEUTRAL_TRAITS, today's roll exactly. Read from the run config (never a floor's world config, like `scoring`); co-op
	 * players read `party.traits[i]` first. Config, not hashed.
	 */
	traits?: PlayerTraits;
	/** Stress mode: keeps about `stress.bullets` enemy bullets alive (harmless to the player). */
	stress?: StressConfig;
	/**
	 * Endless mode (Roblox port, endless.ts): the world changes per floor. When set, every tick runs with
	 * `endless.worldForFloor(state.endless.floor).config` instead of this config's own world fields, createSimState
	 * starts on floor 1, and stepEndless runs after stepCombat. Absent: everything as in the web build.
	 *
	 * State: {@link SimState.endless}. Stepped by {@link stepEndless}.
	 */
	endless?: EndlessConfig;
	/**
	 * Scoring (M2, score/score.ts). Absent: no score state, nothing extra hashed (every M1 golden run). Present:
	 * state.score is created, updated each tick and hashed as the "score" subsystem.
	 *
	 * State: {@link SimState.score}. Stepped by {@link stepScore}.
	 */
	scoring?: ScoringConfig;
	/**
	 * Co-op (M4, party.ts): `party.size` players (2..8) share the run; every tick then takes one InputFrame per player
	 * (stepParty). Absent or size 1: a solo run, exactly as before (no party state, nothing extra hashed).
	 *
	 * State: {@link SimState.party}. Stepped by {@link stepParty}.
	 */
	party?: PartyConfig;
	/**
	 * First-run tutorial (docs/TUTORIAL.md, tutorial/tutorial.ts): `harmless` hits land (events, post-hit
	 * invulnerability, combo cut, on-hit hooks) but never take armor or hearts or kill; `startHalfHearts` sets every
	 * player's start hearts. Absent: no tutorial state, nothing extra hashed (every fixture and run unchanged). Present:
	 * state.tutorial is created and hashed as the "tutorial" subsystem, after "party".
	 *
	 * State: {@link SimState.tutorial}.
	 */
	tutorial?: TutorialSimConfig;
	/**
	 * Breakable barrels and crates (docs/DECOR.md D4, breakables/breakables.ts): the tunables (toughness, damage, the
	 * slam radius); the pieces come from each endless floor's world (EndlessFloorWorld.breakables), or from
	 * `breakables.pieces` without endless mode. Absent: no breakables state, nothing extra hashed, every mover and
	 * blocker takes its grid-only path (every fixture, M1, the tutorial). Present: state.breakables is created and
	 * hashed as the "breakables" subsystem, appended after every other group but "drops".
	 *
	 * State: {@link SimState.breakables}.
	 */
	breakables?: BreakablesConfig;
	/**
	 * Boost drops (docs/BOOSTS.md, drops/drops.ts): kills sometimes drop a boost pickup (Fury, Quickstep, Frenzy,
	 * Aegis) from their own rng stream; walking over one boosts that player for a few seconds. Absent: no drops state,
	 * every boost read neutral, nothing extra hashed (every fixture, M1). Present: state.drops is created, stepped
	 * (stepDrops) and hashed as the "drops" subsystem, appended after every other group.
	 *
	 * State: {@link SimState.drops}. Stepped by {@link stepDrops}.
	 */
	drops?: DropsConfig;
	/**
	 * Elite affixes (docs/ENEMY_VARIANTS.md EV7, affixes/affixes.ts): the rules (AFFIXES_CONFIG is the game's); which
	 * planned room spawn carries which affix comes from each endless floor's world (EndlessFloorWorld.roomAffixes).
	 * Absent: no affixes state, every affix read neutral, nothing extra hashed (every fixture, M1, the tutorial).
	 * Present: state.affixes is created, stepped (stepAffixes, inside stepCombat) and hashed as the "affixes"
	 * subsystem, appended after every other group (after "drops").
	 *
	 * State: {@link SimState.affixes}.
	 */
	affixes?: AffixesConfig;
	/**
	 * Developer mode (docs/DEV_MODE.md, dev/dev.ts): god mode (no hit lands while `state.dev.invulnerable` is 1;
	 * DEV_GOD_BUTTON toggles it). Only the client's local `dev` world sets it (shared/run, refused by the server).
	 * Absent: no dev state, nothing extra hashed (every fixture and every other run unchanged). Present: state.dev is
	 * created and hashed as the "dev" subsystem, appended after "affixes".
	 *
	 * State: {@link SimState.dev}. Stepped by {@link stepDevToggle}.
	 */
	dev?: DevSimConfig;
	/**
	 * Builds (docs/BUILDS.md BU1 / BU2, builds/builds.ts): the rules (BUILDS_CONFIG is the game's). Absent: no builds
	 * state, today's boon draft (drawBoonOffers, every boon level I), nothing extra hashed (every fixture, M1, the
	 * tutorial). Present: state.builds is created and hashed as the "builds" subsystem, appended after every other group
	 * (after "dev"); the draft deals cards (levels, evolutions, duos) and a boss floor's draft is dealt twice.
	 *
	 * State: {@link SimState.builds}.
	 */
	builds?: BuildsConfig;
	/**
	 * Pellets (docs/PELLETS.md PL2, pellets/pellets.ts): the rules (PELLETS_CONFIG is the game's: pickup radius, points);
	 * where the pellets lie comes from each endless floor's world (EndlessFloorWorld.pellets), or from `pellets.floor`
	 * without endless mode. Absent: no pellets state, nothing extra hashed, no pellet score sources (every fixture, M1,
	 * the tutorial, every world today). Present: state.pellets is created and hashed as the "pellets" subsystem,
	 * appended after every other group (after "builds"), and a scored run's points / counts gain PELLETS / SWEEP.
	 *
	 * State: {@link SimState.pellets}. Stepped by {@link stepPellets}.
	 */
	pellets?: PelletsConfig;
	/**
	 * Treasure rooms (docs/TREASURE.md TR2, treasure/treasure.ts): the rules (ENDLESS_TREASURE_CONFIG is the game's:
	 * SWIFT par percent, open reach, Respite tables, points and boosts by tier); where the vault is, its lock and tier
	 * come from each endless floor's world (EndlessFloorWorld.vault, its chest a breakables piece). Absent: no treasure
	 * state, nothing extra hashed, no treasure score source (every fixture, M1, the tutorial, every world until TR5).
	 * Present: state.treasure is created, stepped (stepTreasure, after stepScore) and hashed as the "treasure"
	 * subsystem, after "pellets" ("pacts" and "golden" after it), and a scored run's points / counts gain TREASURE.
	 *
	 * State: {@link SimState.treasure}. Stepped by {@link stepTreasure}.
	 */
	treasure?: TreasureConfig;
	/**
	 * Pacts (docs/FORTUNE.md PS2, pacts/pacts.ts): the rules (ENDLESS_PACTS_CONFIG is the game's); where the altars stand
	 * comes from each endless floor's world (EndlessFloorWorld.pactAltars), or from `pacts.floor` without endless mode.
	 * Absent: no pacts state, the classic shrine everywhere, nothing extra hashed, no pact score source (every fixture,
	 * M1, the tutorial). Present: state.pacts is created and hashed as the "pacts" subsystem, after "treasure" (only
	 * "golden" after it); on a floor whose altars stand the classic shrine zone is off and the altars take its place
	 * (stepPacts, right after stepRun), and the Horde's second wave runs in stepPactsWave (before stepScore).
	 *
	 * State: {@link SimState.pacts}. Stepped by {@link stepPacts}.
	 */
	pacts?: PactsConfig;
	/**
	 * The Goldling (docs/FORTUNE.md GE2, golden/golden.ts): the rules (ENDLESS_GOLDEN_CONFIG is the game's); which room of
	 * a floor holds one comes from each endless floor's world (EndlessFloorWorld.golden). Absent: no golden state,
	 * nothing extra hashed, no Goldling ever spawns (every fixture, M1, the tutorial). Present: state.golden is created,
	 * stepped (stepGolden, after stepScore) and hashed as the "golden" subsystem, appended after every other group
	 * (after "pacts").
	 *
	 * State: {@link SimState.golden}. Stepped by {@link stepGolden}.
	 */
	golden?: GoldenConfig;
	/**
	 * Secret rooms (docs/SECRET_ROOMS.md SR4, secrets/secrets.ts): the rules (SECRETS_CONFIG is the game's: the chest's
	 * reach, the open's points, the chest's points and boosts by tier); where a floor's crack, chamber and chest are comes
	 * from each endless floor's world (EndlessFloorWorld.secret, its crack and chest breakables pieces, its movers built
	 * on the carved dungeon). Absent: no secrets state, nothing extra hashed, no SECRET score source, a crack never opens
	 * (every fixture, M1, the tutorial). Present: state.secrets is created, its crack opens through the openers
	 * (secrets/open.ts: the sword's finisher, a Wrecker roll, a heavy arrow or Siege Bolt's slam, a Charger's charge), its
	 * chest is stepped (stepSecrets, after stepGolden) and it is hashed as the "secrets" subsystem, appended after every
	 * other group (after "golden"), and a scored run's points / counts gain SECRET last.
	 *
	 * State: {@link SimState.secrets}. Stepped by {@link stepSecrets}.
	 */
	secrets?: SecretsConfig;
	/**
	 * Silver in crates (docs/SILVER.md SC2, silver/silver.ts): presence turns it on (ENDLESS_SILVER_CONFIG is the game's);
	 * which pieces hold how much comes from each endless floor's world (EndlessFloorWorld.breakableSilver). Absent: no
	 * silver state, nothing extra hashed (every fixture, M1, the tutorial). Present: state.silver is created, a Silver
	 * piece pays its stack into state.silver.total when it breaks (any source; silverOnBreak on damageBreakable's break
	 * line), and it is hashed as the "silver" subsystem, appended after every other group (after "secrets"). No score
	 * source, no rng.
	 *
	 * State: {@link SimState.silver}.
	 */
	silver?: SilverConfig;
	/**
	 * Continues (docs/CONTINUE.md CN1, continues/continues.ts): presence turns them on (ENDLESS_CONTINUES_CONFIG is the
	 * game's, on the solo endless world only). Absent: no continues state, nothing extra hashed, CONTINUE_BUTTON does
	 * nothing (every fixture, M1, the tutorial, the Daily, co-op). Present: state.continues is created, a solo tick whose
	 * input carries CONTINUE_BUTTON while the player is dead and a continue is left brings the player back, and it is
	 * hashed as the "continues" subsystem, appended after every other group (after "silver"). No score source, no rng.
	 *
	 * State: {@link SimState.continues}.
	 */
	continues?: ContinuesConfig;
	/**
	 * Sword spacing (docs/SWORD_SPACING.md Design 1-4, SP2 / SP3; a Roblox-port retune): the Knight's walk while attacking
	 * (the weapon's `spacing` hook) and the finisher's lunge stop at a contact enemy's keep distance. Read from the RUN
	 * config (step() / stepParty, never a floor's world, like `traits`); shared/run `swordSpacing()` sets it in every live
	 * world. Absent: no spacing list is built and nothing is braked (every golden fixture, the web build exactly).
	 * Present: one list per tick from the tick-start state (combat/spacing.ts tickSpacing), never hashed.
	 */
	spacing?: SpacingConfig;
}

/** Matches the 16x16 greybox room: inner wall faces at +/-7.75, minus the 0.4 player half-width (rounded). */
export const DEFAULT_BOUNDS: Readonly<SimBounds> = table.freeze({
	minX: -7.25,
	maxX: 7.25,
	minZ: -7.25,
	maxZ: 7.25,
});

/** Greybox arena: bounds clamp, no move resolver. */
export const DEFAULT_SIM_CONFIG: Readonly<SimConfig & { bounds: Readonly<SimBounds> }> = table.freeze({
	bounds: DEFAULT_BOUNDS,
});

/** Scratch for the endless phase's per-player arguments (no allocation per tick). */
const soloInputs: Array<Readonly<InputFrame>> = [EMPTY_INPUT];
const soloPrev: number[] = [0];
const partyPrev: number[] = [];

/**
 * Advances `state` by exactly one tick of SIM_DT, in place. Solo runs only (a party state needs stepParty).
 *
 * Tick order (fixed; part of the determinism contract):
 *   1. clear per-tick events (and the score's, the breakables', the drops', the affixes', the builds', the pellets',
 *      the treasure's, the pacts', the Goldling's, the secrets', the Silver's, the continues'); then FORFEIT_BUTTON ("Leave run") -> forfeitSoloRun:
 *      the player dies at this tick; else CONTINUE_BUTTON -> continueSoloRun (only with config.continues: a dead
 *      player with a continue left comes back, docs/CONTINUE.md); then (dev runs only) a DEV_GOD_BUTTON edge toggles god mode (stepDevToggle)
 *   2. stepPlayer  (movement, facing, roll, hearts, flask, Ember); with config.spacing the tick's brake list is built
 *                  first, from the tick-start state (docs/SWORD_SPACING.md), and read by the walk and the lunge
 *   3. stepCombat   (Ember clear, actors act, the player's weapons, bullets step, hits, contact damage)
 *   4. stepEndless  (endless mode only: Depth, floor clear points + stairwell / next floor, deferred room spawns)
 *   5. stepRun      (endless mode only: a new floor opens the boon draft; Warding, relic pedestals, the curse shrine)
 *   5b. stepPacts   (only with config.pacts: the altars, stepRun's slot 5 where they stand: Greed's curse and Legendary
 *                    deal, Horde's take)
 *   6. stepDrops    (only with config.drops: floor clear, debug drops, boost timers, ground life, pickups; kills
 *                    drop inside 3)
 *   7. stepPellets  (only with config.pellets: living players in index order take the live rooms' pellets in reach;
 *                    the power pellet erases enemy bullets; before 8 so a pickup on a room's clear tick counts for its
 *                    Sweep)
 *   7b. stepPactsWave (only with config.pacts: the horde room's second wave, its trigger and spawn; before 8 so the
 *                    record it holds never clears between the waves)
 *   8. stepScore    (only with config.scoring: hit cuts, combo timer, rooms; kills / grazes / guard score inside 3;
 *                    pellet runs: an engaged room's pellets go live, a clear takes them and pays the Sweep first)
 *   8b. stepTreasure (only with config.treasure: the vault arms on its room's engagement, cracks on a hit past the
 *                    allowance or the SWIFT countdown's end, unlocks on the clear; after 8, so this tick's engagement,
 *                    hits and clear are known)
 *   9. stepGolden   (only with config.golden: the Goldling comes out of its piece the tick a player broke it, or
 *                    escapes when its time is up; its hits and catch score inside 3)
 *   9b. stepSecrets (only with config.secrets: an open crack's chest opens on reach for every living present player;
 *                    the crack itself opens inside 3, in its openers)
 *  10. tick += 1
 * While a boon draft is open (endless mode, progression/progression.ts) the world is frozen: after the event clears
 * only stepDraft runs (the stick selects, a FIRE press confirms), then (only with config.pacts: Greed's deal opens
 * mid-floor) holdAbsoluteTimers (pacts/holdTimers.ts) moves the live absolute-tick timers 1 tick later (engaged room
 * records' engageTick for FAST, the Horde's waveDueTick, a running Goldling's
 * fieldTick, a Vengeful corpse's vengeArmTick), then tick += 1 (a forfeit on such a tick closes the draft without a
 * pick and the tick stays frozen, like a co-op leaver's).
 * In endless mode steps 2-3 run with the current floor's SimConfig (simWorldConfig). Scoring is read from the top-level
 * config (createSimState). Kills score inside 3, so a boss kill's points use the Depth from BEFORE stepEndless raises it.
 */
export function step(
	state: SimState,
	input: Readonly<InputFrame>,
	config: Readonly<SimConfig> = DEFAULT_SIM_CONFIG,
): void {
	if (state.party !== undefined) error(`step: a party of ${state.party.size} needs stepParty (one input each)`, 0);
	const world = simWorldConfig(state, config);
	soloPrev[0] = state.player.prevButtons;
	soloInputs[0] = input;
	clearEvents(state.events);
	clearGuardEvents(state.combat.guardEvents);
	clearHookEvents(state.combat.hookEvents);
	clearHealEvents(state.combat.healEvents);
	const score = state.score;
	if (score !== undefined) clearScoreEvents(score);
	if (state.breakables !== undefined) clearBreakableEvents(state.breakables);
	const drops = state.drops;
	if (drops !== undefined) clearDropsEvents(drops);
	if (state.affixes !== undefined) clearAffixEvents(state.affixes);
	if (state.builds !== undefined) clearBuildEvents(state.builds);
	if (state.pellets !== undefined) clearPelletsEvents(state.pellets);
	if (state.treasure !== undefined) clearTreasureEvents(state.treasure);
	if (state.pacts !== undefined) clearPactsEvents(state.pacts);
	if (state.golden !== undefined) clearGoldenEvents(state.golden);
	if (state.secrets !== undefined) clearSecretsEvents(state.secrets);
	if (state.silver !== undefined) clearSilverEvents(state.silver);
	if (state.continues !== undefined) clearContinuesEvents(state.continues);
	const run = state.run;
	// Read before the forfeit, which closes an open draft: that tick stays a frozen draft tick.
	const frozen = run !== undefined && isDraftOpen(state);
	if (bit32.band(input.buttons, FORFEIT_BUTTON) !== 0) forfeitSoloRun(state);
	// docs/CONTINUE.md CN1: a forfeit on the same tick wins (the player ends dead).
	else if (bit32.band(input.buttons, CONTINUE_BUTTON) !== 0) continueSoloRun(state);
	if (state.dev !== undefined) stepDevToggle(state, soloInputs, soloPrev);
	if (run !== undefined) {
		clearRunEvents(run);
		if (frozen) {
			stepDraft(state, soloInputs);
			if (state.pacts !== undefined) holdAbsoluteTimers(state);
			state.tick += 1;
			return;
		}
	}
	// docs/SWORD_SPACING.md Design 1: one brake list per tick, from the tick-start state, for the walk and the lunge.
	const spacing = tickSpacing(state, config.spacing);
	stepPlayer(
		state,
		input,
		world,
		state.player,
		state.combat.weapons,
		SOLO_PLAYER,
		playerTraits(config, SOLO_PLAYER),
		spacing,
	);
	stepCombat(state, input, world, undefined, spacing);
	if (state.endless !== undefined) stepEndless(state, soloInputs, config, soloPrev);
	if (run !== undefined) stepRun(state, soloInputs, config, soloPrev);
	if (state.pacts !== undefined) stepPacts(state, soloInputs, config, soloPrev);
	if (drops !== undefined) stepDrops(state, soloInputs, soloPrev);
	if (state.pellets !== undefined) stepPellets(state);
	if (state.pacts !== undefined) stepPactsWave(state, soloInputs, config);
	if (score !== undefined) stepScore(state);
	if (state.treasure !== undefined) stepTreasure(state);
	if (state.golden !== undefined) stepGolden(state, config);
	if (state.secrets !== undefined) stepSecrets(state);
	state.tick += 1;
}

/**
 * "Leave run" in a solo run (L6a; FORFEIT_BUTTON in the tick's input; step() calls it right after the event clears):
 * the player dies at this tick with exactly the bookkeeping of a lethal hit (killPlayerState, events.playerDied = 1),
 * so the run ends as a death everywhere a death is read (isPartyWiped, stepEndless / stepRun stop, LiveRun outcome,
 * telemetry, the server's summary `died`). It is not a hit: no playerHits, no armor, no Second Wind, no Hourglass. An
 * open boon draft is closed without a pick (the dead take nothing). Idempotent: a dead player stays dead and nothing
 * happens (no second event). Returns true when it killed the player. Never revives, scores or skips anything. No new
 * state: every field it writes is already hashed.
 */
export function forfeitSoloRun(state: SimState): boolean {
	const p = state.player;
	if (p.dead !== 0) return false;
	killPlayerState(p);
	state.events.playerDied = 1;
	boostsOnPlayerDied(state, SOLO_PLAYER);
	const me = state.run?.players[SOLO_PLAYER];
	if (me !== undefined && me.draftOpen !== 0) closeDraft(me);
	return true;
}

/**
 * One co-op tick (M4): `inputs[i]` is player i's frame (exactly partySize(state) of them; the lockstep relay's
 * merged frame). Same order as step(), with every per-player phase looping players in index order:
 *   1. clear events (and score events, run events)
 *   2. per player: PARTY_LEFT_BUTTON -> marked left (dead, never revived)
 *   -  a boon draft is open for ANY player (endless): only stepDraft (each player picks with their own input; a player
 *      who left has theirs closed), then (pacts only) holdAbsoluteTimers as in step(), then tick += 1: the world stays
 *      frozen until every player has confirmed
 *   3. per player: stepPlayer with its own state, weapons and player index
 *   4. stepCombat (actors target the nearest living player; each player's weapons; hits on any player)
 *   5. stepEndless (every living player in the stairwell; any player's debug skip; revive the dead on a new floor)
 *   6. stepRun (endless: a new floor opens every present player's draft; Warding, pedestals, the shrine per player)
 *   7. stepDrops (drops: per slot the first living player in reach takes it; timers per player)
 *   6b. stepPacts (pacts: the altars, per player in index order)
 *   8. stepPellets (pellets: per player in index order, the live pellets in reach)
 *   8b. stepPactsWave (pacts: the horde room's second wave)
 *   9. stepScore
 *   9b. stepTreasure (treasure: the vault's lock, after 9)
 *  10. stepGolden
 *  10b. stepSecrets (secrets: the chest's open)
 *  11. tick += 1
 * A solo state (no party) is stepped exactly as step(state, inputs[0], config) would.
 */
export function stepParty(
	state: SimState,
	inputs: ReadonlyArray<Readonly<InputFrame>>,
	config: Readonly<SimConfig> = DEFAULT_SIM_CONFIG,
): void {
	const n = partySize(state);
	if (inputs.size() !== n) error(`stepParty: ${inputs.size()} inputs for a party of ${n}`, 0);
	if (state.party === undefined) {
		step(state, inputs[0], config);
		return;
	}
	const world = simWorldConfig(state, config);
	for (let i = 0; i < n; i++) partyPrev[i] = playerAt(state, i).prevButtons;
	clearEvents(state.events);
	clearGuardEvents(state.combat.guardEvents);
	clearHookEvents(state.combat.hookEvents);
	clearHealEvents(state.combat.healEvents);
	const score = state.score;
	if (score !== undefined) clearScoreEvents(score);
	if (state.breakables !== undefined) clearBreakableEvents(state.breakables);
	const drops = state.drops;
	if (drops !== undefined) clearDropsEvents(drops);
	if (state.affixes !== undefined) clearAffixEvents(state.affixes);
	if (state.builds !== undefined) clearBuildEvents(state.builds);
	if (state.pellets !== undefined) clearPelletsEvents(state.pellets);
	if (state.treasure !== undefined) clearTreasureEvents(state.treasure);
	if (state.pacts !== undefined) clearPactsEvents(state.pacts);
	if (state.golden !== undefined) clearGoldenEvents(state.golden);
	if (state.secrets !== undefined) clearSecretsEvents(state.secrets);
	if (state.silver !== undefined) clearSilverEvents(state.silver);
	if (state.continues !== undefined) clearContinuesEvents(state.continues);
	for (let i = 0; i < n; i++) if (hasLeftBit(inputs[i].buttons)) markPlayerLeft(state, i);
	if (state.dev !== undefined) stepDevToggle(state, inputs, partyPrev);
	const run = state.run;
	if (run !== undefined) {
		clearRunEvents(run);
		if (isDraftOpen(state)) {
			stepDraft(state, inputs);
			if (state.pacts !== undefined) holdAbsoluteTimers(state);
			state.tick += 1;
			return;
		}
	}
	// docs/SWORD_SPACING.md Design 1: one brake list per tick, every player braked against it in index order.
	const spacing = tickSpacing(state, config.spacing);
	for (let i = 0; i < n; i++)
		stepPlayer(
			state,
			inputs[i],
			world,
			playerAt(state, i),
			weaponsAt(state, i),
			i,
			playerTraits(config, i),
			spacing,
		);
	stepCombat(state, inputs[0], world, inputs, spacing);
	if (state.endless !== undefined) stepEndless(state, inputs, config, partyPrev);
	if (run !== undefined) stepRun(state, inputs, config, partyPrev);
	if (state.pacts !== undefined) stepPacts(state, inputs, config, partyPrev);
	if (drops !== undefined) stepDrops(state, inputs, partyPrev);
	if (state.pellets !== undefined) stepPellets(state);
	if (state.pacts !== undefined) stepPactsWave(state, inputs, config);
	if (score !== undefined) stepScore(state);
	if (state.treasure !== undefined) stepTreasure(state);
	if (state.golden !== undefined) stepGolden(state, config);
	if (state.secrets !== undefined) stepSecrets(state);
	state.tick += 1;
}
