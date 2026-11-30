/**
 * Test support for specs (never imported by the game): docs/MAGE.md MG0's **Knight / Archer replay lock**. A handful
 * of short, honest bot runs whose state hashes were recorded on the Mage branch's base (before any Mage code) and
 * pinned in `run/mageLock.spec.ts`; every later task (MGD12) runs that spec and no hash may move.
 *
 * The runs (LOCK_CASES):
 *   solo endless  3 seeds x Knight / Archer, the survival bot (./survivalBot.ts: rooms fought with the AR13 fighter,
 *                 greedy drafts, the first boss) until death or past LOCK_SOLO_MAX_FLOOR; builds and relics granted
 *                 before tick 0 (grantCard / grantRelic, as AR13's harnesses do): the Knight's guard family (Riposte /
 *                 Counterstrike, Thunder Guard, Stillwater, Rebuke, Mirror Cloak, Bastion), Flurry, Storm Blade, Full
 *                 Heart and Soul Swarm (the steering MG2 moves) among them
 *   co-op         one Knight + Archer party (./partyBot.ts recordPartyRun: floor 1 walked, the floor 5 boss), the
 *                 Knight granted Counterstrike, Mirror Cloak and Rebuke, the Archer Soul Swarm
 *   the Daily     the `daily` world's setup on LOCK_DAILY_SEED, Knight and Archer, floors 1-LOCK_DAILY_MAX_FLOOR, the
 *                 survival bot with hearts topped up every tick (the Driver's `immortal`: deterministic state surgery) so
 *                 both runs reach the cap
 *
 * Each run yields the hash at every LOCK_CHECKPOINT_TICKS tick it reaches and the final tick / floor / hash. The lock
 * also depends on the bots: a task must not change what the survival, party or endless bots do for a Knight or an
 * Archer.
 *
 * @module
 */
import { Boon, Duo, Relic, boonCard, duoCard, grantCard, grantRelic, hashState, type SimState } from "shared/sim";
import type { CharacterId } from "shared/characters";
import { DAILY_WORLD_KIND } from "shared/daily";
import type { EndlessRunSetup } from "../endless";
import { buildWorldSetup } from "../worlds";
import { boonLevels } from "./buildTune";
import { recordPartyRun } from "./partyBot";
import type { TuneCharacter } from "./characterTune";
import { survivalRun } from "./survivalBot";

/** Ticks at which a lock run records its state hash (those it reaches). */
export const LOCK_CHECKPOINT_TICKS: ReadonlyArray<number> = [600, 3000, 6000, 12000, 24000, 48000];
/** A solo endless lock run ends past this floor (the first boss floor is 5). */
export const LOCK_SOLO_MAX_FLOOR = 5;
/** The Daily lock runs end past this floor (docs/MAGE.md MG0: the Daily seed's first 3 floors). */
export const LOCK_DAILY_MAX_FLOOR = 3;
/** The fixed seed the Daily lock runs are built on (any valid run seed: the server's daily seed is a secret). */
export const LOCK_DAILY_SEED = 20261130;

/** What one player is granted before tick 0: cards in order (grantCard; each must take), then relics. */
export interface LockGrant {
	readonly cards: ReadonlyArray<number>;
	readonly relics: ReadonlyArray<number>;
}

/** One lock run. */
export interface LockCase {
	/** The pinned table's key. */
	readonly label: string;
	readonly kind: "solo" | "daily" | "party";
	readonly seed: number;
	/** One character per player (index order). */
	readonly characters: ReadonlyArray<CharacterId>;
	/** Per player (index order; missing: nothing granted). */
	readonly grants: ReadonlyArray<LockGrant>;
}

/** One lock run's outcome: what the spec pins. */
export interface LockResult {
	/** `tick:hash` at every LOCK_CHECKPOINT_TICKS tick reached. */
	readonly checkpoints: ReadonlyArray<string>;
	readonly finalTick: number;
	readonly finalFloor: number;
	readonly finalHash: string;
	/** What happened, for the spec's printout (the party bot's log; a solo run's floor and death). Not pinned. */
	readonly notes: ReadonlyArray<string>;
}

const NONE: LockGrant = { cards: [], relics: [] };

/** The Knight's guard family: Counterstrike (Riposte III) and Mirror Cloak. */
const KNIGHT_COUNTERSTRIKE: LockGrant = { cards: boonLevels(Boon.RIPOSTE, 3), relics: [Relic.MIRROR_CLOAK] };
/** Riposte's duos Thunder Guard and Stillwater, with Mirror Cloak. */
const KNIGHT_RIPOSTE_DUOS: LockGrant = {
	cards: [
		boonCard(Boon.RIPOSTE),
		boonCard(Boon.CHAIN_SPARK),
		boonCard(Boon.COMPOSURE),
		duoCard(Duo.THUNDER_GUARD),
		duoCard(Duo.STILLWATER),
	],
	relics: [Relic.MIRROR_CLOAK],
};
/** Rebuke (Bastion + Riposte), Flurry (Swift Strikes III), Storm Blade, Full Heart and Soul Swarm. */
const KNIGHT_REBUKE_FLURRY: LockGrant = {
	cards: [
		boonCard(Boon.BASTION),
		boonCard(Boon.RIPOSTE),
		duoCard(Duo.REBUKE),
		...boonLevels(Boon.SWIFT_STRIKES, 3),
		boonCard(Boon.CHAIN_SPARK),
		duoCard(Duo.STORM_BLADE),
		boonCard(Boon.HEARTY),
		boonCard(Boon.SHARPENED),
		duoCard(Duo.FULL_HEART),
		...boonLevels(Boon.SOUL_SHARDS, 3),
	],
	relics: [],
};
/** The Archer's Flurry arrows, Storm Blade and Full Heart's beam. */
const ARCHER_FLURRY: LockGrant = {
	cards: [
		...boonLevels(Boon.SWIFT_STRIKES, 3),
		boonCard(Boon.CHAIN_SPARK),
		duoCard(Duo.STORM_BLADE),
		boonCard(Boon.HEARTY),
		boonCard(Boon.SHARPENED),
		duoCard(Duo.FULL_HEART),
	],
	relics: [],
};
/** Soul Swarm (Soul Shards III), Volatile, Citadel (Bastion + Warding). */
const ARCHER_SWARM_CITADEL: LockGrant = {
	cards: [
		...boonLevels(Boon.SOUL_SHARDS, 3),
		boonCard(Boon.VOLATILE),
		boonCard(Boon.BASTION),
		boonCard(Boon.WARDING),
		duoCard(Duo.CITADEL),
	],
	relics: [],
};
/** The party's Knight: Counterstrike, Mirror Cloak and Rebuke. */
const PARTY_KNIGHT: LockGrant = {
	cards: [...boonLevels(Boon.RIPOSTE, 3), boonCard(Boon.BASTION), duoCard(Duo.REBUKE)],
	relics: [Relic.MIRROR_CLOAK],
};
/** The party's Archer: Soul Swarm. */
const PARTY_ARCHER: LockGrant = { cards: boonLevels(Boon.SOUL_SHARDS, 3), relics: [] };

/** Every lock run (file comment). The labels are the pinned table's keys: never rename one. */
export const LOCK_CASES: ReadonlyArray<LockCase> = [
	{ label: "knight.101", kind: "solo", seed: 101, characters: ["knight"], grants: [KNIGHT_COUNTERSTRIKE] },
	{ label: "knight.202", kind: "solo", seed: 202, characters: ["knight"], grants: [KNIGHT_RIPOSTE_DUOS] },
	{ label: "knight.303", kind: "solo", seed: 303, characters: ["knight"], grants: [KNIGHT_REBUKE_FLURRY] },
	{ label: "archer.101", kind: "solo", seed: 101, characters: ["archer"], grants: [NONE] },
	{ label: "archer.202", kind: "solo", seed: 202, characters: ["archer"], grants: [ARCHER_FLURRY] },
	{ label: "archer.303", kind: "solo", seed: 303, characters: ["archer"], grants: [ARCHER_SWARM_CITADEL] },
	{
		label: "party.404",
		kind: "party",
		seed: 404,
		characters: ["knight", "archer"],
		grants: [PARTY_KNIGHT, PARTY_ARCHER],
	},
	{ label: "daily.knight", kind: "daily", seed: LOCK_DAILY_SEED, characters: ["knight"], grants: [NONE] },
	{ label: "daily.archer", kind: "daily", seed: LOCK_DAILY_SEED, characters: ["archer"], grants: [NONE] },
];

/** Grants `c`'s builds and relics on the fresh state (throws on a card that does nothing: the case is stale). */
function grantAll(c: LockCase, s: SimState): void {
	for (let i = 0; i < c.grants.size(); i++) {
		const g = c.grants[i];
		for (const card of g.cards) {
			if (grantCard(s, i, card) === -1)
				error(`replayLock ${c.label}: card ${card} did nothing for player ${i}`, 0);
		}
		for (const r of g.relics) grantRelic(s, i, r);
	}
}

/** Plays lock run `c` and returns its checkpoints and final hash. */
export function playLockCase(c: LockCase): LockResult {
	const checkpoints: string[] = [];
	// Coverage tallies for the printout: guard erases (the parry feed), Riposte waves, braces, Flurry, beams, sparks,
	// shards (Soul Swarm's among them).
	const tally = [0, 0, 0, 0, 0, 0, 0];
	const onStep = (s: SimState) => {
		if (LOCK_CHECKPOINT_TICKS.includes(s.tick)) checkpoints.push(`${s.tick}:${hashState(s)}`);
		const e = s.builds?.events;
		tally[0] += s.score?.events.guardPlayer.size() ?? 0;
		if (e === undefined) return;
		tally[1] += e.waveOwner.size();
		tally[2] += e.bracePlayer.size();
		tally[3] += e.flurryOwner.size();
		tally[4] += e.beamOwner.size();
		tally[5] += e.sparkOwner.size();
		tally[6] += e.shardOwner.size();
	};
	const seen = () =>
		`guard erases ${tally[0]}, waves ${tally[1]}, braces ${tally[2]}, flurries ${tally[3]}, beams ${tally[4]}, sparks ${tally[5]}, shards ${tally[6]}`;
	const prepare = (s: SimState) => grantAll(c, s);
	if (c.kind === "party") {
		const r = recordPartyRun(c.seed, c.characters.size(), { characters: c.characters, prepare, onStep });
		const s = r.drv.state;
		return {
			checkpoints,
			finalTick: s.tick,
			finalFloor: s.endless!.floor,
			finalHash: r.finalHash,
			notes: [...r.log, seen()],
		};
	}
	let setup: EndlessRunSetup | undefined;
	if (c.kind === "daily") {
		const daily = buildWorldSetup(DAILY_WORLD_KIND, c.seed, { atBossDoor: false, characters: c.characters });
		if (daily.endlessFloor === undefined) error("replayLock: the daily world is not an endless setup", 0);
		setup = daily as EndlessRunSetup;
	}
	let state: SimState | undefined;
	const run = survivalRun(c.seed, c.characters[0] as TuneCharacter, {
		maxFloor: c.kind === "daily" ? LOCK_DAILY_MAX_FLOOR : LOCK_SOLO_MAX_FLOOR,
		setup,
		prepare: (s) => {
			state = s;
			prepare(s);
		},
		onStep,
		immortal: c.kind === "daily",
	});
	const s = state!;
	const finalTick = s.tick;
	const finalFloor = s.endless!.floor;
	const finalHash = hashState(s);
	const notes = [
		`floor ${run.floorReached}${
			run.died ? ` (died in ${run.deathIn})` : ""
		}, rooms ${run.rooms.size()}, bosses ${run.bosses.size()}, boons ${run.boons}, duos ${run.duos}, guards ${
			run.mem.guards
		}, rolls ${run.mem.rolls}, heavies ${run.mem.heavies}`,
		seen(),
	];
	return { checkpoints, finalTick, finalFloor, finalHash, notes };
}
