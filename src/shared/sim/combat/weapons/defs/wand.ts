/**
 * 'weapon.wand' (docs/MAGE.md "The wand", MG2; a Roblox-port weapon, no web source): the Mage's one weapon. `weapon.wand`
 * sorts after every web id, so it takes index 4 and no existing index moves (MGD2).
 *
 *   FIRE held  an arcane missile every missileTicks (the first on the press tick; Swift Strikes / Frenzy scale it through
 *              the generic trigger's attackTicks), launched along the facing from the muzzle at missileSpeed. It homes
 *              (combat/steer.ts, Soul Swarm's rule: missileTurn a tick toward the nearest living enemy within
 *              missileSeekRange of it) and expires after missileLife; no pierce. On an enemy hit it deals `damage` and
 *              bursts: every OTHER living enemy within splashRadius of the struck one takes splashDamage. A wall, a piece
 *              or a Shieldwall's shield consumes it without a burst. The homing and the burst run in stepCombat's
 *              missile phase (../../missiles.ts), right after the player bullet walk.
 *
 * Data, scratch slots and the missile test: ./wandData.ts.
 *
 * @module
 */

import { PLAYER_MUZZLE_OFFSET } from "../../combatData";
import { registerWeapon } from "../registry";
import { WAND_WEAPON_ID } from "../loadout";
import { WAND_DATA, WAND_MISSILE, type WandData } from "./wandData";

/**
 * The registered `weapon.wand` def. Trigger `hold`: `fire` launches one missile along the facing. Never slows the walk
 * (no `moveMultiplier`), never braked (no `spacing`).
 */
export const WAND = registerWeapon<WandData>({
	id: WAND_WEAPON_ID,
	data: WAND_DATA,
	trigger: "hold",
	fire(ctx, slot) {
		const p = ctx.player;
		const fx = p.faceX;
		const fz = p.faceZ;
		ctx.firePlayer(slot, p.x + fx * PLAYER_MUZZLE_OFFSET, p.z + fz * PLAYER_MUZZLE_OFFSET, fx, fz, WAND_MISSILE);
		return true;
	},
});
