/**
 * The Mage's in-run view (docs/MAGE.md MG8; presentation only, read-only on the sim): the Arcane Nova's ring (drawn by
 * the client's WeaponViewController on the drawn Mage from the merged weapon state, as the guard is: MG0 finding 7),
 * the ALT cooldown the weapon panel and the touch button sweep, and the missile burst read from the player bullet
 * impacts (BulletImpacts: a vanished wand-source bullet next to a body burst on it; the sim keeps no burst event).
 *
 * @module
 */
import {
	BulletKind,
	BulletPayload,
	NO_KIND,
	NO_WEAPON,
	WAND_DATA,
	WAND_V_NOVA_TICK,
	wandBulletSource,
	wandNovaCooldown,
	weaponsAt,
	type ActorState,
	type SimState,
	type WeaponSlotState,
	type WeaponsState,
} from "shared/sim";
// By file: the bullets barrel reaches buildBullets, which imports this module (a require cycle).
import { BulletImpacts, type BulletImpactSource } from "./bullets/impacts";
import { MAGE_VIEW } from "./mageConfig";

/** The Nova ring this frame: its radius (tiles) and whether it is still expanding (drawn bright) or holding. */
export interface NovaRing {
	readonly radius: number;
	readonly expanding: boolean;
}

/**
 * The Nova ring of a cast whose WAND_V_NOVA_TICK is `novaTick` (the tick after the cast; 0 = never cast), at state tick
 * `tick` and render `alpha`: it expands from 0 to `reach` over MAGE_VIEW.novaExpandTicks from the cast, then holds at
 * `reach` for novaHoldTicks; undefined before the cast and after that.
 */
export function novaRing(
	tick: number,
	alpha: number,
	novaTick: number,
	reach: number = WAND_DATA.novaRadius,
): NovaRing | undefined {
	if (novaTick <= 0) return undefined;
	const age = tick - novaTick + alpha;
	const expand = MAGE_VIEW.novaExpandTicks;
	if (age < 0 || age >= expand + MAGE_VIEW.novaHoldTicks) return undefined;
	if (age < expand) return { radius: (reach * age) / expand, expanding: true };
	return { radius: reach, expanding: false };
}

/** The wand's weapon index (its bullet source less one: shared/sim wandBulletSource, resolved once there). */
export function wandWeaponIndex(): number {
	return wandBulletSource() - 1;
}

/** Player `w`'s wand slot (in any set), or undefined; `wandIndex` = weaponIndex(WAND_WEAPON_ID) or NO_WEAPON. */
export function wandSlotOf(w: Readonly<WeaponsState>, wandIndex: number): WeaponSlotState | undefined {
	if (wandIndex < 0 || wandIndex === NO_WEAPON) return undefined;
	for (const set of w.sets) if (set.weapon === wandIndex) return set;
	return undefined;
}

/** novaRing of player `playerIndex`'s wand (undefined without a wand or a recent cast). */
export function novaRingOf(
	state: Readonly<SimState>,
	playerIndex: number,
	alpha: number,
	wandIndex: number,
): NovaRing | undefined {
	const slot = wandSlotOf(weaponsAt(state, playerIndex), wandIndex);
	return slot !== undefined ? novaRing(state.tick, alpha, slot.v[WAND_V_NOVA_TICK]) : undefined;
}

/**
 * The ALT's cooldown left (0 = ready .. 1 = just cast) of player `playerIndex`'s weapon in hand: the wand's Nova
 * (shared/sim wandNovaCooldown); 0 for every other weapon (their ALT has no cooldown to show).
 */
export function altCooldownOf(
	state: Readonly<SimState>,
	playerIndex: number,
	wandIndex: number = wandWeaponIndex(),
): number {
	const w = weaponsAt(state, playerIndex);
	const active = w.sets[w.activeSet];
	if (active === undefined || wandIndex < 0 || active.weapon !== wandIndex) return 0;
	return wandNovaCooldown(active);
}

/** A player bullet payload fired by the wand (kind PLAYER, the wand's source: missiles and Mirror Cloak's returns). */
export function isWandShot(payload: number): boolean {
	return (
		BulletPayload.get(payload, "kind") === BulletKind.PLAYER &&
		BulletPayload.get(payload, "source") === wandBulletSource()
	);
}

/**
 * A wand shot that vanished at (x, z) burst on a body: some actor slot holds an actor (alive, or its corpse on the kill
 * tick) whose body reaches within MAGE_VIEW.burstSlackTiles of the point. Otherwise it met a wall, a piece or a shield
 * (no burst in the sim: MG2).
 */
export function missileBurstAt(actors: ReadonlyArray<Readonly<ActorState>>, x: number, z: number): boolean {
	for (let i = 0; i < actors.size(); i++) {
		const a = actors[i];
		if (a.kind === NO_KIND) continue;
		const reach = a.radius + MAGE_VIEW.burstSlackTiles;
		const dx = a.x - x;
		const dz = a.z - z;
		if (dx * dx + dz * dz <= reach * reach) return true;
	}
	return false;
}

/** Player bullets that are not wand shots: left out of MissileBursts' diff. */
function notWandShot(payload: number): boolean {
	return !isWandShot(payload);
}

/**
 * The frame's wand missile bursts, view side (docs/MAGE.md MG8): a BulletImpacts diff over the player bullets that
 * keeps only wand shots, each impact counted when it lands next to a body (missileBurstAt). The client's
 * AudioController owns one (the burst sound); FxSpriteController reads its own impacts feed for the flash.
 * Allocation-free per frame.
 */
export class MissileBursts {
	private readonly impacts = new BulletImpacts({ skip: notWandShot });

	/** Forget the tracked bullets (a new run, a floor change): the next frame starts a fresh diff. */
	reset(): void {
		this.impacts.reset();
	}

	/** This frame's bursts: wand shots that vanished next to an actor in `actors`. */
	frame(bullets: BulletImpactSource, actors: ReadonlyArray<Readonly<ActorState>>): number {
		const n = this.impacts.frame(bullets);
		const feed = this.impacts.feed;
		let bursts = 0;
		for (let i = 0; i < n; i++) if (missileBurstAt(actors, feed.x[i], feed.z[i])) bursts++;
		return bursts;
	}
}
