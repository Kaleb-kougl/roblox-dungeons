/**
 * 'weapon.wand' (docs/MAGE.md; a Roblox-port weapon, no web source): the Mage's one weapon. **A stub until MG2**: it is
 * registered (MG1) so the Mage's loadout resolves and the weapon index table holds it (`weapon.wand` sorts after every
 * web id: index 4, MGD2), but FIRE does nothing yet and there is no ALT. MG2 adds the missiles and the splash, MG3 the
 * Nova. No run carries it before then: only the Mage's loadout names it, and the Mage cannot be picked (no wallet
 * unlock until MG6).
 *
 * @module
 */

import { registerWeapon } from "../registry";
import type { WeaponData } from "../types";
import { WAND_WEAPON_ID } from "../loadout";

/**
 * The registered `weapon.wand` def (stub): ranged, `cooldownTicks` 0 and the plan's missile damage (2) as its data;
 * `fire` never fires (MG2 fills it).
 */
export const WAND = registerWeapon<WeaponData>({
	id: WAND_WEAPON_ID,
	data: { cooldownTicks: 0, damage: 2, style: "ranged" },
	fire() {
		return false; // docs/MAGE.md MG2: the missiles
	},
});
