/**
 * Continues in the sim (docs/CONTINUE.md CN1, decisions CND3 / CND10; a Roblox-port feature, no web source). OPT-IN:
 * only a SimConfig with `continues` (ENDLESS_CONTINUES_CONFIG: a ranked solo run of the endless world; shared/run
 * buildEndlessRunConfig) creates `SimState.continues`, and only then does anything here run or the hash grow the
 * appended `continues` group (after `silver`, LAST). Without it nothing changes (M1, every golden fixture, the
 * tutorial, the Daily, co-op, every replay that does not set it).
 *
 * A continue is an INPUT: a solo tick whose frame carries CONTINUE_BUTTON (partyData.ts) while the player is dead and
 * the run has continues left brings the player back (continueSoloRun, called by step() right after the forfeit line):
 *
 *   player   alive where they fell, facing kept, full hearts / armor / flask / Embers (player.ts respawnPlayer), and
 *            `invulnTicks` of post-hit invulnerability (hurtTicks: damagePlayer ignores hits, the render blinks)
 *   bullets  every enemy bullet in flight is erased, except goo puddles and strikes (no sweep erases those: the
 *            power pellet's rule, pellets/stepPellets.ts); no score, not counted in events.bulletsDeleted
 *   count    `used` += 1, `lastTick` = the tick it happened on; events.continued = 1 for that tick (not hashed)
 *
 * In every other case the bit does nothing and writes nothing: no `continues` state, a living player, or `used` at
 * `max`. It never scores, skips a floor or draws rng. Whether a continue was PAID for is not the sim's business: the
 * server hands them out and its replay compares `used` with what it handed out (shared/run segments.ts
 * `continue_unpaid`).
 *
 * @module
 */
import type { SimState } from "../state";
import type { Vec3 } from "../combat/bullets";
import { BulletKind, BulletPayload } from "../combat/patterns";
import { respawnPlayer } from "../player";

/** SimConfig.continues: presence turns continues on. */
export interface ContinuesConfig {
	/** Continues the run may use (a non-negative integer). */
	readonly max: number;
	/** Ticks of post-hit invulnerability the player comes back with. */
	readonly invulnTicks: number;
}

/** The game's continue config (the solo endless world): one a run, 2 s of invulnerability (docs/CONTINUE.md CND4, CND10). */
export const ENDLESS_CONTINUES_CONFIG: ContinuesConfig = table.freeze({ max: 1, invulnTicks: 120 });

/** Per-tick continue events for presentation. Cleared every tick; NOT hashed. */
export interface ContinuesEvents {
	/** 1 on the tick the player came back. */
	continued: number;
	/** Enemy bullets erased by that continue. */
	erased: number;
}

/** SimState.continues: plain numbers, every field but `config` and `events` hashed. */
export interface ContinuesState {
	/** The run's continue config. Constant for the run: not hashed, shared by clones. */
	readonly config: Readonly<ContinuesConfig>;
	/** Continues used so far (0 .. config.max). */
	used: number;
	/** The tick of the last continue (0: none yet). */
	lastTick: number;
	/** Not hashed. */
	events: ContinuesEvents;
}

/** Continue state at run start: none used. Throws on a `max` that is not a non-negative integer. No rng. */
export function createContinuesState(config: Readonly<ContinuesConfig>): ContinuesState {
	if (!(config.max >= 0) || config.max % 1 !== 0)
		error(`continues: max must be a non-negative integer, got ${tostring(config.max)}`, 0);
	return { config, used: 0, lastTick: 0, events: { continued: 0, erased: 0 } };
}

/** Start of every tick (step.ts, after clearEvents). */
export function clearContinuesEvents(c: ContinuesState): void {
	c.events.continued = 0;
	c.events.erased = 0;
}

/** A deep copy for a state clone; `config` is shared (constant for the run). */
export function cloneContinuesState(c: Readonly<ContinuesState>): ContinuesState {
	return { config: c.config, used: c.used, lastTick: c.lastTick, events: { ...c.events } };
}

/** Continues the run used so far (0 without SimConfig.continues). The seam the server's replay check reads. */
export function continuesUsedOf(state: Readonly<SimState>): number {
	return state.continues?.used ?? 0;
}

/** Continues the run may still use (0 without SimConfig.continues). */
export function continuesLeftOf(state: Readonly<SimState>): number {
	const c = state.continues;
	return c !== undefined && c.used < c.config.max ? c.config.max - c.used : 0;
}

/** The erase's counter while its pool walk runs. */
let erased = 0;

function eraseVisit(_i: number, _pos: Readonly<Vec3>, payload: number): boolean {
	const kind = BulletPayload.get(payload, "kind");
	if (kind === BulletKind.GOO || kind === BulletKind.STRIKE) return false;
	erased++;
	return true; // consume
}

/**
 * A continue in a solo run (CONTINUE_BUTTON in the tick's input; see the file comment). Returns true when the player
 * came back; false (nothing written) without `state.continues`, for a living player or with no continue left.
 */
export function continueSoloRun(state: SimState): boolean {
	const c = state.continues;
	if (c === undefined) return false;
	const p = state.player;
	if (p.dead === 0 || c.used >= c.config.max) return false;
	const faceX = p.faceX;
	const faceZ = p.faceZ;
	respawnPlayer(state, p.x, p.z);
	p.faceX = faceX;
	p.faceZ = faceZ;
	p.hurtTicks = c.config.invulnTicks;
	erased = 0;
	state.combat.enemyBullets.forEachActive(eraseVisit);
	c.used += 1;
	c.lastTick = state.tick;
	c.events.continued = 1;
	c.events.erased = erased;
	return true;
}

// ---------------------------------------------------------------------------------------------
// Hash: the `continues` group, appended after `silver` (last) only when state.continues exists.
//   used, lastTick

/** Appends the `continues` hash group to `out`: used, lastTick. Must stay in step with continuesHashNames. */
export function writeContinuesHash(c: Readonly<ContinuesState>, out: number[]): void {
	out.push(c.used);
	out.push(c.lastTick);
}

/** Dump names for writeContinuesHash, same order. */
export function continuesHashNames(_c: Readonly<ContinuesState>, out: string[]): void {
	out.push("continues.used");
	out.push("continues.lastTick");
}
