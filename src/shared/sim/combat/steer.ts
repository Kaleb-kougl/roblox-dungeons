/**
 * Homing for player bullets (docs/MAGE.md MG2; a Roblox-port helper, no web source): the steering rule Soul Swarm's
 * shards use (docs/BUILDS.md BUD11), shared with the Mage's wand missiles. One call turns one live player bullet a
 * little toward the nearest living enemy within range of it: v' = |v| x normalize(v / |v| + turn x d), d the unit
 * direction from the bullet to the target, sqrt only (no trig), through BulletSimulation.setVelocity. It turns at most
 * atan(turn) radians a call and keeps the bullet's speed (to rounding). Moved out of sim/builds evolutions.ts
 * (`steerVisit`) unchanged: Soul Swarm calls it with its own range, turn and exclusion, so its replays are identical.
 *
 * @module
 */

import type { SimCtx } from "./ctx";
import type { Vec3 } from "./bullets";
import { NO_SKIP_ID, nearestEnemy } from "../builds/effects";

/**
 * Turns live player bullet `i` (at `pos` after this tick's move) toward the nearest living enemy within `range2`
 * (squared, world units) of it, by `turn` (the weight of the unit direction to the target added to the bullet's unit
 * velocity, then renormalised to its speed). The target is builds' `nearestEnemy` rule: slot order breaks ties, never an
 * actor spawned this tick, never a slot in `exclude`. No target, a bullet at rest or one sitting on its target: nothing
 * changes. Returns true when the velocity was set.
 */
export function steerToward(
	ctx: SimCtx,
	i: number,
	pos: Readonly<Vec3>,
	turn: number,
	range2: number,
	exclude: ReadonlyArray<number>,
): boolean {
	const k = nearestEnemy(ctx, pos.x, pos.z, range2, NO_SKIP_ID, exclude);
	if (k < 0) return false;
	const sim = ctx.combat.playerBullets;
	const v = sim.velocityAt(i);
	const speed = math.sqrt(v.x * v.x + v.z * v.z);
	const a = ctx.actors[k];
	const dx = a.x - pos.x;
	const dz = a.z - pos.z;
	const d = math.sqrt(dx * dx + dz * dz);
	if (!(speed > 0) || !(d > 0)) return false;
	const ux = v.x / speed + turn * (dx / d);
	const uz = v.z / speed + turn * (dz / d);
	const u = math.sqrt(ux * ux + uz * uz);
	if (!(u > 0)) return false;
	sim.setVelocity(i, (ux / u) * speed, (uz / u) * speed);
	return true;
}
