/**
 * The Mage's wand data (docs/MAGE.md "The wand", "WAND_DATA", MGD4 / MGD5; a Roblox-port weapon, no web source): the
 * tunables of the arcane missiles and the Arcane Nova, the wand's scratch slots, the missile's burst spec and the test
 * that tells a missile from every other player bullet. Data and pure helpers only: the def is ./wand.ts, the missiles'
 * burst and steering ../../missiles.ts.
 *
 * Owner answers 4 and 7 fix the splash's size and the Nova's radius, damage and cooldown; the rest are the plan's
 * defaults, which MG12 measures. Speeds are world units per second, lifetimes seconds, timers ticks at 60 Hz, distances
 * world units (1 tile = 1).
 *
 * @module
 */

import { secondsToTicks } from "../../../playerData";
import { TILE_SIZE } from "../../../units";
import { BulletKind, BulletPayload, type BurstSpec } from "../../patterns";
import { ARROW_SPEED_TOLERANCE, FLURRY_ARROW_COUNT, FLURRY_ARROW_SPREAD } from "../../../builds/effectsData";
import { BREAKABLE_HP } from "../../../breakables/breakablesData";
import { BUILD_SOURCE_BASE } from "../../../builds/buildsData";
import { weaponIndex } from "../registry";
import { WAND_WEAPON_ID } from "../loadout";
import type { WeaponData, WeaponSlotState } from "../types";

/** The wand's gameplay data (`WAND_DATA`): the missile, its splash, its homing, and the Nova. */
export interface WandData extends WeaponData {
	/** Ticks between missiles while FIRE is held (= `cooldownTicks`; Swift Strikes / Frenzy scale it, never the Nova). */
	missileTicks: number;
	/** Missile speed, world units per second (kept through the steering: only its direction turns). */
	missileSpeed: number;
	/** Missile lifetime, seconds: `missileSpeed` x `missileLife` world units of path. */
	missileLife: number;
	/**
	 * The steering weight a tick (combat/steer.ts steerToward's `turn`): the unit direction to the target added to the
	 * missile's unit velocity, then renormalised; at most atan(this) radians a tick. Soul Swarm's SOUL_SWARM_TURN.
	 */
	missileTurn: number;
	/** A missile steers toward the nearest living enemy within this distance of the missile, world units. */
	missileSeekRange: number;
	/**
	 * The burst's radius, world units from the struck enemy's centre: every OTHER living enemy whose centre is within it
	 * takes `splashDamage` (MGD4).
	 */
	splashRadius: number;
	/** The burst's damage to each other enemy in reach, enemy hit points (Sharpened scales it like any player hit). */
	splashDamage: number;
	/** The Nova's reach, world units from the Mage's centre (an actor's body or a bullet's centre within it; MGD5). */
	novaRadius: number;
	/** The Nova's damage to every enemy in reach, enemy hit points (before Sharpened; MGD5). */
	novaDamage: number;
	/**
	 * The Nova's damage to each breakable piece in reach: the toughest clutter piece's hp (BREAKABLE_HP), so it breaks
	 * every barrel and crate in reach, the Wrecker smash's rule (docs/MAGE.md "Arcane Nova's rules", Breakables).
	 */
	novaPieceDamage: number;
	/** Ticks from a Nova until the next may be cast (`WAND_V_NOVA_CD`; MGD5: 4 s). */
	novaCooldownTicks: number;
}

/** The toughest clutter piece's hp (the crate's 4): the Nova's piece damage. */
const TOUGHEST_PIECE_HP = BREAKABLE_HP.reduce((m, v) => (v > m ? v : m), 0);

/** The wand's live tuning, read by the sim on every shot and cast. */
export const WAND_DATA: WandData = {
	cooldownTicks: secondsToTicks(0.4), // 24: 2.5 missiles / s
	missileTicks: secondsToTicks(0.4),
	damage: 2, // 5 dps on one target, the bow stream's
	style: "ranged",
	missileSpeed: 9,
	missileLife: 0.98, // 8.82 tiles of path (owner 2026-11-30: 30 % under the first 1.4 s / 12.6 tiles; MGD15)
	missileTurn: 0.25,
	missileSeekRange: 7 * TILE_SIZE,
	splashRadius: 0.6 * TILE_SIZE,
	splashDamage: 1,
	novaRadius: 2.4 * TILE_SIZE,
	novaDamage: 3,
	novaPieceDamage: TOUGHEST_PIECE_HP,
	novaCooldownTicks: secondsToTicks(4), // 240
};

/**
 * `slot.v` index of the ticks until the Nova may be cast again (0 = ready). Set to `novaCooldownTicks` by a cast and
 * counted down first thing in the wand's `step` (while the Mage is alive), so a press on the tick it reaches 0 casts.
 * Hashed with the rest of `slot.v`.
 */
export const WAND_V_NOVA_CD = 0;
/**
 * `slot.v` index of the tick after the last Nova (0 = none yet): the view's flash and sound cue watch it change, like
 * the bow's `BOW_V_HEAVY_TICK`. Hashed with the rest of `slot.v`.
 */
export const WAND_V_NOVA_TICK = 1;

/** One arcane missile (1 @ 0: a single bullet down the facing; a web arc-table shape). Player bullet kind, no pierce. */
export const WAND_MISSILE: BurstSpec = {
	count: 1,
	spread: 0,
	speed: WAND_DATA.missileSpeed,
	life: WAND_DATA.missileLife,
	damage: WAND_DATA.damage,
	kind: BulletKind.PLAYER,
};

/**
 * Flurry's missiles in threes (docs/MAGE.md MG4, Swift Strikes III: the bow's rule, every FLURRY_ARROW_EVERY-th missile):
 * WAND_MISSILE fired as FLURRY_ARROW_COUNT @ FLURRY_ARROW_SPREAD (3 @ 0.12, the web arc table's `weapon.test` volley
 * shape, so no arc-table row). Each is a missile (the same speed and source): it homes and bursts like any.
 */
export const WAND_FLURRY_MISSILES: BurstSpec = {
	...WAND_MISSILE,
	count: FLURRY_ARROW_COUNT,
	spread: FLURRY_ARROW_SPREAD,
};

/** The squared missile speed (the missile test's reference). */
const MISSILE_SPEED2 = WAND_DATA.missileSpeed * WAND_DATA.missileSpeed;

let wandSource = -1;

/** The wand's payload source (its weapon index + 1), looked up once after the weapons registered. */
export function wandBulletSource(): number {
	if (wandSource < 0) wandSource = weaponIndex(WAND_WEAPON_ID) + 1;
	return wandSource;
}

/**
 * The payload `source` of Mirror Cloak's reflections off the Nova (docs/MAGE.md "Review fixes (as built)" 1): a value of
 * its own, so no reflection is ever a missile whatever the erased bullet's speed (the sniper's slow shot flies at 9,
 * the missile's speed). Reserved just under the build sources (BUILD_SOURCE_BASE - 1 = 127), far above every weapon
 * index + 1; not a build source (generation 0, no build effect), so a reflection's kill procs as a weapon shot's, as
 * before. The Knight's guard reflections keep the sword's source.
 */
export const WAND_REFLECT_SOURCE = BUILD_SOURCE_BASE - 1;

/**
 * True when a player bullet with payload `payload` and velocity (vx, vz) is a wand missile: kind PLAYER, the wand's
 * source, and the missile's squared speed within ARROW_SPEED_TOLERANCE (relative), `bowArrowLife`'s test. Mirror
 * Cloak's reflections off the Nova carry WAND_REFLECT_SOURCE, so they never pass, at any speed; the Ember Wake ring
 * fired with the wand in hand (ROLL_RING_SPEED 12) fails the speed test. The steering keeps a missile's speed to
 * rounding.
 */
export function isWandMissile(payload: number, vx: number, vz: number): boolean {
	if (BulletPayload.get(payload, "kind") !== BulletKind.PLAYER) return false;
	if (BulletPayload.get(payload, "source") !== wandBulletSource()) return false;
	const v2 = vx * vx + vz * vz;
	const diff = v2 > MISSILE_SPEED2 ? v2 - MISSILE_SPEED2 : MISSILE_SPEED2 - v2;
	return diff <= MISSILE_SPEED2 * ARROW_SPEED_TOLERANCE;
}

/**
 * The Nova's cooldown left as a fraction of `novaCooldownTicks`: 1 on the cast's tick, falling to 0 when it is ready
 * (render / UI: the weapon panel's and the touch button's sweep, docs/MAGE.md MG8). Kept within 0..1.
 */
export function wandNovaCooldown(slot: Readonly<WeaponSlotState>): number {
	const f = slot.v[WAND_V_NOVA_CD] / WAND_DATA.novaCooldownTicks;
	return f > 1 ? 1 : f < 0 ? 0 : f;
}

/** True when the Nova may be cast this tick on an ALT press (its cooldown is out). Render / UI and specs. */
export function wandNovaReady(slot: Readonly<WeaponSlotState>): boolean {
	return slot.v[WAND_V_NOVA_CD] === 0;
}
