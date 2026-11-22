/**
 * The hash, labelled and split into the fixtures' subsystems (fixtures/hashed-fields.md). Built from the SAME writers
 * as writeHashFields (replay.ts), group by group, so `values` is exactly writeHashFields(state) (a spec checks it).
 * Use it to bisect a parity failure: per-subsystem hashes every tick, then the first differing named field.
 *
 * @module
 */

import { PLAYER_HASH_FIELDS, writePlayerHash } from "./player";
import {
	COMBAT_HEADER_NAMES,
	actorsHashNames,
	bulletsHashNames,
	weaponsHashNames,
	writeActorsHash,
	writeBulletsHash,
	writeCombatHeader,
	writeWeaponsHash,
} from "./combat/combat";
import { scoreHashNames, writeScoreHash } from "./score/score";
import type { SimState } from "./state";
import { endlessHashNames, writeEndlessHash } from "./endless";
import { runHashNames, writeRunHash } from "./progression/progression";
import { partyHashNames, writePartyHash } from "./party";
import { tutorialHashNames, writeTutorialHash } from "./tutorial/tutorial";
import { breakablesHashNames, writeBreakablesHash } from "./breakables/breakables";
import { dropsHashNames, writeDropsHash } from "./drops/drops";
import { affixesHashNames, writeAffixesHash } from "./affixes/affixes";
import { devHashNames, writeDevHash } from "./dev/dev";
import { buildsHashNames, writeBuildsHash } from "./builds/builds";
import { pelletsHashNames, writePelletsHash } from "./pellets/pellets";
import { treasureHashNames, writeTreasureHash } from "./treasure/treasure";
import { pactsHashNames, writePactsHash } from "./pacts/pacts";
import { goldenHashNames, writeGoldenHash } from "./golden/golden";
import { secretsHashNames, writeSecretsHash } from "./secrets/secrets";
import { silverHashNames, writeSilverHash } from "./silver/silver";
import { continuesHashNames, writeContinuesHash } from "./continues/continues";

/** The fixtures' subsystem groups, in hash order. */
export const HASH_SUBSYSTEMS = ["core", "combatHeader", "actors", "weapons", "enemyBullets", "playerBullets"] as const;
/** Name of one of the six fixture groups in HASH_SUBSYSTEMS. */
export type HashSubsystem = (typeof HASH_SUBSYSTEMS)[number];
/**
 * The Roblox port's extra groups, appended after playerBullets in this order and only when present, so every fixture
 * run keeps exactly the six groups above (the parity tools compare HASH_SUBSYSTEMS only):
 *   endless  endless mode (floor, Depth, stairwell, rooms entered), when state.endless exists
 *   score    M2 scoring, when state.score exists
 *   run      M2 in-run progression (boons, relics, curses, the draft, pedestals, shrine), when state.run exists
 *   party    M4 co-op (players 1..n-1, their weapons, who left), when state.party exists
 *   tutorial first-run tutorial (harmless flag, harmless hits), when state.tutorial exists
 *   breakables  breakable barrels and crates (docs/DECOR.md D4: per piece kind, cell, hp, broken tick), when
 *            state.breakables exists
 *   drops    boost drops (docs/BOOSTS.md: the drop stream, pity, ground slots, guards, boost timers, Aegis pips), when
 *            state.drops exists
 *   affixes  elite affixes (docs/ENEMY_VARIANTS.md EV7: per actor slot affix, actorId, shield, Vengeful timer), when
 *            state.affixes exists
 *   dev      developer mode (docs/DEV_MODE.md: god mode, blocked hits, toggles), when state.dev exists (local dev runs
 *            only)
 *   builds   builds (docs/BUILDS.md BU1: per player boon levels, duos, counters, deals left; the proc queue), when
 *            state.builds exists
 *   pellets  pellets (docs/PELLETS.md PL2: the pellet count, taken per pellet, the power pellet, per score record left /
 *            phase / swept), when state.pellets exists
 *   treasure treasure rooms (docs/TREASURE.md TR2: the treasure stream, the floor's vault and its lock, bonus deals, the
 *            run's chest counters), when state.treasure exists
 *   pacts    pacts (docs/FORTUNE.md PS2: the floor's altars, per player takes and draft kind, the Horde and its second
 *            wave, the run counters), when state.pacts exists
 *   golden   the Goldling (docs/FORTUNE.md GE2: its stream, status, room / record, engage / appear ticks, actor slot / id,
 *            coins, hits, the run counters, the flee field's source tick and cells), when state.golden exists (after
 *            pacts)
 *   secrets  secret rooms (docs/SECRET_ROOMS.md SR4: its stream, this floor's secret (status, room, crack / chest slots,
 *            chest centre, facing, tier, the open's tick / credit / kind, who took the chest), the run counters), when
 *            state.secrets exists (after golden)
 *   silver   Silver in crates (docs/SILVER.md SC2: the run's total, the floor's Silver per breakables slot), when
 *            state.silver exists (after secrets)
 *   continues continues (docs/CONTINUE.md CN1: used, the last continue's tick), when state.continues exists; the LAST
 *            group (after silver)
 */
export const ENDLESS_HASH_SUBSYSTEM = "endless";
/** Name of the port's hash group for M2 scoring; present when `state.score` exists. */
export const SCORE_SUBSYSTEM = "score";
/**
 * Name of the port's hash group for in-run progression (boons, relics, curses, the draft); present when `state.run`
 * exists.
 */
export const RUN_SUBSYSTEM = "run";
/** Name of the port's hash group for co-op players 1 .. n-1; present when `state.party` exists. */
export const PARTY_SUBSYSTEM = "party";
/** Name of the port's hash group for the first-run tutorial; present when `state.tutorial` exists. */
export const TUTORIAL_SUBSYSTEM = "tutorial";
/** Name of the port's hash group for breakable barrels and crates; present when `state.breakables` exists. */
export const BREAKABLES_SUBSYSTEM = "breakables";
/** Name of the port's hash group for boost drops; present when `state.drops` exists. */
export const DROPS_SUBSYSTEM = "drops";
/** Name of the port's hash group for elite affixes; present when `state.affixes` exists. */
export const AFFIXES_SUBSYSTEM = "affixes";
/** Name of the port's hash group for developer mode; present when `state.dev` exists. */
export const DEV_SUBSYSTEM = "dev";
/** Name of the port's hash group for builds; present when `state.builds` exists. */
export const BUILDS_SUBSYSTEM = "builds";
/** Name of the port's hash group for pellets; present when `state.pellets` exists. */
export const PELLETS_SUBSYSTEM = "pellets";
/** Name of the port's hash group for treasure rooms; present when `state.treasure` exists. */
export const TREASURE_SUBSYSTEM = "treasure";
/** Name of the port's hash group for pacts; present when `state.pacts` exists. */
export const PACTS_SUBSYSTEM = "pacts";
/** Name of the port's hash group for the Goldling; present when `state.golden` exists. */
export const GOLDEN_SUBSYSTEM = "golden";
/** Name of the port's hash group for secret rooms; present when `state.secrets` exists. */
export const SECRETS_SUBSYSTEM = "secrets";
/** Name of the port's hash group for Silver in crates; present when `state.silver` exists. */
export const SILVER_SUBSYSTEM = "silver";
/** Name of the port's hash group for continues; present when `state.continues` exists. The last group. */
export const CONTINUES_SUBSYSTEM = "continues";
/** Every group name a layout can have. */
export type HashGroupName =
	| HashSubsystem
	| typeof ENDLESS_HASH_SUBSYSTEM
	| typeof SCORE_SUBSYSTEM
	| typeof RUN_SUBSYSTEM
	| typeof PARTY_SUBSYSTEM
	| typeof TUTORIAL_SUBSYSTEM
	| typeof BREAKABLES_SUBSYSTEM
	| typeof DROPS_SUBSYSTEM
	| typeof AFFIXES_SUBSYSTEM
	| typeof DEV_SUBSYSTEM
	| typeof BUILDS_SUBSYSTEM
	| typeof PELLETS_SUBSYSTEM
	| typeof TREASURE_SUBSYSTEM
	| typeof PACTS_SUBSYSTEM
	| typeof GOLDEN_SUBSYSTEM
	| typeof SECRETS_SUBSYSTEM
	| typeof SILVER_SUBSYSTEM
	| typeof CONTINUES_SUBSYSTEM;

/** One subsystem's slice of a layout: the half-open index range [start, finish) of its values. */
export interface HashGroup {
	/** Which subsystem the slice belongs to. */
	readonly name: HashGroupName;
	/** First index in `values` (0-based). */
	readonly start: number;
	/** One past the last index. */
	readonly finish: number;
}

/**
 * What `hashLayout` returns: the hashed values of one state, their dump names, and where each group starts and ends.
 */
export interface HashLayout {
	/** Every hashed number, in hash order (= writeHashFields(state)). */
	readonly values: number[];
	/** Dump name of each value (only when requested), e.g. `player.x`, `weapons.sets[0].v[3]`. */
	readonly names: string[];
	/** The groups present in this state, in hash order; their ranges tile `values` with no gaps. */
	readonly groups: HashGroup[];
}

/** Values (and optionally names) of every hashed number, with subsystem boundaries. */
export function hashLayout(state: Readonly<SimState>, withNames = false): HashLayout {
	const values: number[] = [];
	const names: string[] = [];
	const groups: HashGroup[] = [];
	const c = state.combat;
	let start = 0;
	const close = (name: HashGroupName) => {
		groups.push({ name, start, finish: values.size() });
		start = values.size();
	};

	values.push(state.tick, state.rngState);
	writePlayerHash(state, values);
	if (withNames) {
		names.push("tick", "rngState");
		for (const f of PLAYER_HASH_FIELDS) names.push(`player.${f}`);
	}
	close("core");

	writeCombatHeader(c, values);
	if (withNames) for (const n of COMBAT_HEADER_NAMES) names.push(n);
	close("combatHeader");

	writeActorsHash(c, values);
	if (withNames) actorsHashNames(c, names);
	close("actors");

	writeWeaponsHash(c.weapons, values);
	if (withNames) weaponsHashNames(c.weapons, names);
	close("weapons");

	const enemyStart = values.size();
	writeBulletsHash(c.enemyBullets, values);
	if (withNames) {
		bulletsHashNames("enemyBullets", values, enemyStart, names);
	}
	close("enemyBullets");

	const playerStart = values.size();
	writeBulletsHash(c.playerBullets, values);
	if (withNames) {
		bulletsHashNames("playerBullets", values, playerStart, names);
	}
	close("playerBullets");

	const e = state.endless;
	if (e !== undefined) {
		writeEndlessHash(e, values);
		if (withNames) endlessHashNames(e, names);
		close(ENDLESS_HASH_SUBSYSTEM);
	}

	const score = state.score;
	if (score !== undefined) {
		writeScoreHash(score, values);
		if (withNames) scoreHashNames(score, names);
		close(SCORE_SUBSYSTEM);
	}

	const run = state.run;
	if (run !== undefined) {
		writeRunHash(run, values);
		if (withNames) runHashNames(run, names);
		close(RUN_SUBSYSTEM);
	}

	const party = state.party;
	if (party !== undefined) {
		writePartyHash(party, values);
		if (withNames) partyHashNames(party, names);
		close(PARTY_SUBSYSTEM);
	}

	const tutorial = state.tutorial;
	if (tutorial !== undefined) {
		writeTutorialHash(tutorial, values);
		if (withNames) tutorialHashNames(names);
		close(TUTORIAL_SUBSYSTEM);
	}

	const breakables = state.breakables;
	if (breakables !== undefined) {
		writeBreakablesHash(breakables, values);
		if (withNames) breakablesHashNames(breakables, names);
		close(BREAKABLES_SUBSYSTEM);
	}

	const drops = state.drops;
	if (drops !== undefined) {
		writeDropsHash(drops, values);
		if (withNames) dropsHashNames(drops, names);
		close(DROPS_SUBSYSTEM);
	}

	const affixes = state.affixes;
	if (affixes !== undefined) {
		writeAffixesHash(affixes, values);
		if (withNames) affixesHashNames(affixes, names);
		close(AFFIXES_SUBSYSTEM);
	}

	const dev = state.dev;
	if (dev !== undefined) {
		writeDevHash(dev, values);
		if (withNames) devHashNames(names);
		close(DEV_SUBSYSTEM);
	}

	const builds = state.builds;
	if (builds !== undefined) {
		writeBuildsHash(builds, values);
		if (withNames) buildsHashNames(builds, names);
		close(BUILDS_SUBSYSTEM);
	}

	const pellets = state.pellets;
	if (pellets !== undefined) {
		writePelletsHash(pellets, values);
		if (withNames) pelletsHashNames(pellets, names);
		close(PELLETS_SUBSYSTEM);
	}

	const treasure = state.treasure;
	if (treasure !== undefined) {
		writeTreasureHash(treasure, values);
		if (withNames) treasureHashNames(treasure, names);
		close(TREASURE_SUBSYSTEM);
	}

	const pacts = state.pacts;
	if (pacts !== undefined) {
		writePactsHash(pacts, values);
		if (withNames) pactsHashNames(pacts, names);
		close(PACTS_SUBSYSTEM);
	}

	const golden = state.golden;
	if (golden !== undefined) {
		writeGoldenHash(golden, values);
		if (withNames) goldenHashNames(golden, names);
		close(GOLDEN_SUBSYSTEM);
	}

	const secrets = state.secrets;
	if (secrets !== undefined) {
		writeSecretsHash(secrets, values);
		if (withNames) secretsHashNames(secrets, names);
		close(SECRETS_SUBSYSTEM);
	}

	const silver = state.silver;
	if (silver !== undefined) {
		writeSilverHash(silver, values);
		if (withNames) silverHashNames(silver, names);
		close(SILVER_SUBSYSTEM);
	}

	const continues = state.continues;
	if (continues !== undefined) {
		writeContinuesHash(continues, values);
		if (withNames) continuesHashNames(continues, names);
		close(CONTINUES_SUBSYSTEM);
	}

	return { values, names, groups };
}

/** The numbers of one subsystem group. */
export function groupValues(layout: HashLayout, group: HashGroup): number[] {
	const out: number[] = [];
	for (let i = group.start; i < group.finish; i++) out.push(layout.values[i]);
	return out;
}
