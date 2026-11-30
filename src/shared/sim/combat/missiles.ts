/**
 * The wand's missiles in stepCombat (docs/MAGE.md "The wand", MG2; a Roblox-port feature, no web source). The missile
 * itself is an ordinary player bullet (kind PLAYER, the wand's source, `WAND_DATA.missileSpeed`: wandData.ts
 * isWandMissile); two things happen to it that happen to no other bullet:
 *
 *   The burst   combat.ts playerBulletHit's plain actor walk calls missileStruck after a missile damaged actor `a`
 *               (the first live actor it touches; a missile never pierces). The hit is queued: the struck actor, its
 *               centre, the bullet's owner and its kill generation. A wall, a piece or a guarding Shieldwall's shield
 *               consumes a missile before any actor: no hit, no burst.
 *   stepMissiles  phase 6a of stepCombat, right after both collision walks, before builds' stepBuilds:
 *               1. the bursts, in hit order (the player bullet walk's order: slot order): every OTHER live actor
 *                  (slot order; never the struck one, never one spawned this tick) whose centre is within
 *                  WAND_DATA.splashRadius of the struck actor's centre takes playerHitDamage(owner, splashDamage),
 *                  unless a guarding Shieldwall facing the burst blocks it (shield.ts shieldBlocksBurst). Siege Bolt's
 *                  shockwave loop is the precedent (sim/builds siege.ts slam). The owner is bound as the acting
 *                  player (co-op: Bounty, Vampire Fang, the score's killer) and the kill is credited like the
 *                  missile's (ctx.procGen = the missile's kill generation, 0 for a weapon shot; procCause NONE), so
 *                  on-kill builds proc as for the missile's own kill. The burst has no bullet, erases nothing, hits no
 *                  breakable and is not a heavy hit.
 *               2. the steering, only when some player carries the wand: every live wand missile turns toward the
 *                  nearest living enemy within missileSeekRange of it by missileTurn (combat/steer.ts steerToward,
 *                  Soul Swarm's rule; nothing excluded). The new velocity takes effect at next tick's move.
 * A run where nobody carries the wand never queues a burst and never walks the bullets here, so every existing replay
 * steps exactly as before. The queue is module scratch (never hashed), emptied by stepMissiles every tick; a queue
 * from another state or tick (a tick that threw before 6a) is dropped, never burst.
 *
 * @module
 */

import type { SimCtx } from "./ctx";
import type { Vec3 } from "./bullets";
import { BulletPayload } from "./patterns";
import { NO_KIND, type ActorState } from "./actors/types";
import { shieldBlocksBurst } from "./shield";
import { steerToward } from "./steer";
import { NO_WEAPON } from "./weapons/types";
import { WAND_DATA, isWandMissile, wandBulletSource } from "./weapons/defs/wandData";
import { partySize, weaponsAt } from "../party";
import { playerHitDamage } from "../progression/runMods";
import { killGenOfSource } from "../builds/buildsData";
import { KillCause } from "../builds/effectsData";
import type { SimState } from "../state";

const SPLASH_RADIUS2 = WAND_DATA.splashRadius * WAND_DATA.splashRadius;
const SEEK_RANGE2 = WAND_DATA.missileSeekRange * WAND_DATA.missileSeekRange;
/** Nothing excluded from a missile's target. */
const NO_EXCLUDE: ReadonlyArray<number> = [];

// This tick's missile hits (module scratch: emptied by stepMissiles; a queue from another state or tick is dropped).
/** The state and tick the queue was filled on. */
let queuedState: SimState | undefined;
let queuedTick = -1;
const burstActor: ActorState[] = [];
const burstX: number[] = [];
const burstZ: number[] = [];
const burstOwner: number[] = [];
const burstGen: number[] = [];

/** Empties the burst queue (never keeps a state alive). */
function clearQueue(): void {
	burstActor.clear();
	burstX.clear();
	burstZ.clear();
	burstOwner.clear();
	burstGen.clear();
	queuedState = undefined;
	queuedTick = -1;
}

/**
 * combat.ts playerBulletHit, after player bullet `i` (payload `payload`, owner `owner`) damaged actor `a`: queues a
 * burst when it is a wand missile (file comment). Any other bullet: nothing (one payload compare).
 */
export function missileStruck(ctx: SimCtx, i: number, payload: number, a: Readonly<ActorState>, owner: number): void {
	const source = BulletPayload.get(payload, "source");
	if (source !== wandBulletSource()) return;
	const v = ctx.combat.playerBullets.velocityAt(i);
	if (!isWandMissile(payload, v.x, v.z)) return;
	// A queue left by a tick that never reached stepMissiles (a throw mid-tick) is dropped, never burst.
	if (queuedState !== ctx.state || queuedTick !== ctx.tick) {
		clearQueue();
		queuedState = ctx.state;
		queuedTick = ctx.tick;
	}
	burstActor.push(a as ActorState);
	burstX.push(a.x);
	burstZ.push(a.z);
	burstOwner.push(owner);
	burstGen.push(killGenOfSource(source));
}

/** True when some player of the run carries the wand in a weapon set (in hand or not). */
export function wandCarried(state: Readonly<SimState>): boolean {
	const wand = wandBulletSource() - 1;
	for (let i = 0; i < partySize(state); i++) {
		for (const s of weaponsAt(state, i).sets) if (s.weapon !== NO_WEAPON && s.weapon === wand) return true;
	}
	return false;
}

/** One burst: every other live actor within the splash of (x, z) (file comment, 1). */
function burst(ctx: SimCtx, struck: Readonly<ActorState>, x: number, z: number, owner: number): void {
	const damage = playerHitDamage(ctx.state, owner, WAND_DATA.splashDamage);
	const actors = ctx.actors;
	for (let k = 0; k < actors.size(); k++) {
		const b = actors[k];
		if (b === struck || b.kind === NO_KIND || b.alive === 0 || b.spawnTick === ctx.tick) continue;
		const dx = b.x - x;
		const dz = b.z - z;
		if (dx * dx + dz * dz > SPLASH_RADIUS2) continue;
		if (shieldBlocksBurst(ctx, b, x, z)) continue;
		ctx.damageActor(b, damage);
	}
}

/** The ctx while the steering walk runs (synchronous, never re-entered). */
let steerCtx: SimCtx | undefined;

function steerVisit(i: number, pos: Readonly<Vec3>, payload: number): boolean {
	const ctx = steerCtx!;
	const v = ctx.combat.playerBullets.velocityAt(i);
	if (!isWandMissile(payload, v.x, v.z)) return false;
	steerToward(ctx, i, pos, WAND_DATA.missileTurn, SEEK_RANGE2, NO_EXCLUDE);
	return false;
}

/**
 * Phase 6a of stepCombat (file comment): this tick's bursts, then the missiles' steering. Leaves ctx bound to player
 * 0 with procGen 0 and procCause NONE after a burst (stepCombat's state after the walks).
 */
export function stepMissiles(ctx: SimCtx): void {
	const n = queuedState === ctx.state && queuedTick === ctx.tick ? burstActor.size() : 0;
	if (n > 0) {
		const party = ctx.state.party !== undefined;
		for (let k = 0; k < n; k++) {
			const owner = burstOwner[k];
			if (party) ctx.actingPlayer(owner);
			ctx.procGen = burstGen[k];
			ctx.procCause = KillCause.NONE;
			burst(ctx, burstActor[k], burstX[k], burstZ[k], owner);
		}
		if (party) ctx.actingPlayer(0);
		ctx.procGen = 0;
		ctx.procCause = KillCause.NONE;
	}
	clearQueue();
	if (!wandCarried(ctx.state)) return;
	steerCtx = ctx;
	ctx.combat.playerBullets.forEachActive(steerVisit);
	steerCtx = undefined;
}
