/**
 * The Mage's in-run view (docs/MAGE.md MG8; presentation only, read-only on the sim): the Arcane Nova's ring (drawn by
 * the client's WeaponViewController on the drawn Mage from the merged weapon state, as the guard is: MG0 finding 7),
 * the ALT cooldown the weapon panel and the touch button sweep, and the missile burst read from the player bullet
 * impacts (BulletImpacts: a vanished missile next to a body burst on it; the sim keeps no burst event).
 *
 * @module
 */
import {
	BulletKind,
	BulletPayload,
	NO_KIND,
	NO_WEAPON,
	PLAYER_BULLET_RADIUS,
	WAND_DATA,
	WAND_REFLECT_SOURCE,
	WAND_V_NOVA_TICK,
	wandBulletSource,
	wandNovaCooldown,
	shieldCoversPoint,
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

/**
 * A player bullet payload the wand put in the air (kind PLAYER, the wand's source: its missiles; or WAND_REFLECT_SOURCE:
 * Mirror Cloak's returns off the Nova): both draw with the missile's look.
 */
export function isWandShot(payload: number): boolean {
	if (BulletPayload.get(payload, "kind") !== BulletKind.PLAYER) return false;
	const source = BulletPayload.get(payload, "source");
	return source === wandBulletSource() || source === WAND_REFLECT_SOURCE;
}

/**
 * A wand shot that can burst (kind PLAYER, the wand's own source: a missile; never a Nova reflection, which the sim
 * never bursts: docs/MAGE.md "Review fixes (as built)" 1). The sim's speed test (isWandMissile) is left out: the
 * impacts feed keeps no velocity, and nothing else with the wand's source reaches a body.
 */
export function isWandMissileShot(payload: number): boolean {
	return (
		BulletPayload.get(payload, "kind") === BulletKind.PLAYER &&
		BulletPayload.get(payload, "source") === wandBulletSource()
	);
}

/**
 * A missile that vanished at (x, z) burst on a body, as closely as the view can tell the sim's rule (docs/MAGE.md
 * "Review fixes (as built)" 4): some actor the missile could have struck, living or killed within
 * MAGE_VIEW.burstCorpseTicks (the killing missile bursts too), reaches the point within its radius plus
 * PLAYER_BULLET_RADIUS (the sim's hit test) plus MAGE_VIEW.burstSlackTiles (its motion since the vanish step); and no
 * guarding Bulwark's shield covers the point (shieldCoversPoint: the shield consumed it, no burst). A long-dead corpse,
 * a free slot or a body farther than that: a wall, a piece or a shield (no burst in the sim: MG2).
 */
export function missileBurstAt(actors: ReadonlyArray<Readonly<ActorState>>, x: number, z: number): boolean {
	let near = false;
	for (let i = 0; i < actors.size(); i++) {
		const a = actors[i];
		if (a.kind === NO_KIND) continue;
		if (shieldCoversPoint(a, x, z)) return false;
		if (near || (a.alive === 0 && a.deadTicks > MAGE_VIEW.burstCorpseTicks)) continue;
		const reach = a.radius + PLAYER_BULLET_RADIUS + MAGE_VIEW.burstSlackTiles;
		const dx = a.x - x;
		const dz = a.z - z;
		if (dx * dx + dz * dz <= reach * reach) near = true;
	}
	return near;
}

/** Player bullets that cannot burst (everything but a missile): left out of MissileBursts' diff. */
function notMissileShot(payload: number): boolean {
	return !isWandMissileShot(payload);
}

/**
 * The frame's wand missile bursts, view side (docs/MAGE.md MG8): a BulletImpacts diff over the player bullets that
 * keeps only missiles (isWandMissileShot), each impact counted when missileBurstAt says it burst. The client's
 * AudioController owns one (the burst sound); FxSpriteController reads its own impacts feed for the flash.
 * Allocation-free per frame.
 */
export class MissileBursts {
	private readonly impacts = new BulletImpacts({ skip: notMissileShot });

	/** Forget the tracked bullets (a new run, a floor change): the next frame starts a fresh diff. */
	reset(): void {
		this.impacts.reset();
	}

	/** This frame's bursts: missiles that vanished where missileBurstAt finds a burst among `actors`. */
	frame(bullets: BulletImpactSource, actors: ReadonlyArray<Readonly<ActorState>>): number {
		const n = this.impacts.frame(bullets);
		const feed = this.impacts.feed;
		let bursts = 0;
		for (let i = 0; i < n; i++) if (missileBurstAt(actors, feed.x[i], feed.z[i])) bursts++;
		return bursts;
	}
}
