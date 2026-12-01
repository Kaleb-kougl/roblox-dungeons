/**
 * The ALT's cooldown on the HUD (docs/MAGE.md MG8; presentation only): the wand's Arcane Nova shows its cooldown as a
 * sweep on an ALT glyph inside the weapon panel's wand slot and on the touch ALT button, which reads `Nova` while the
 * wand is in hand. The sweep is a shade over the top `fraction` of the glyph / button (a UIGradient's transparency
 * steps, cooldownWipeKeys), draining downward as the Nova comes back; no box moves (the panel's slot and the touch
 * layout are as before). The fraction is GameSnapshot.altCooldown (shared/view altCooldownOf). Pure.
 *
 * @module
 */
import { WAND_WEAPON_ID } from "shared/sim";
import { MAGE_TOUCH_ALT_KEY } from "shared/theme";

/** The sweep's look and the glyph's place in the weapon slot (reference px). */
export const ALT_COOLDOWN_VIEW = {
	/** The glyph's inset from the slot's top, bottom and right edges. */
	glyphInset: 4,
	/** The glyph's text (the ALT key's name) size. */
	glyphTextSize: 12,
	/** The shade's transparency over the cooling part (1 = none). */
	shadeTransparency: 0.35,
	/** The gradient's step width (its keypoints must be increasing). */
	edge: 0.001,
	/**
	 * The shade's UIGradient Rotation, degrees: 90 runs the gradient top to bottom (cooldownWipeKeys' time 0 is the top).
	 * The weapon panel's ALT glyph and the touch ALT button both read it.
	 */
	shadeRotation: 90,
} as const;

/** A weapon in hand whose ALT has a cooldown the HUD sweeps: the wand (the Arcane Nova). */
export function altCooldownShown(weaponId: string): boolean {
	return weaponId === WAND_WEAPON_ID;
}

/** The touch ALT button's label key for the weapon in hand: `touch.alt.nova` with the wand, else `touch.alt`. */
export function touchAltLabelKey(weaponId: string): string {
	return weaponId === WAND_WEAPON_ID ? MAGE_TOUCH_ALT_KEY : "touch.alt";
}

/** One keypoint of the sweep's transparency gradient (NumberSequenceKeypoint's time and value). */
export interface WipeKey {
	readonly time: number;
	readonly value: number;
}

/**
 * The sweep's transparency keypoints, top (time 0) to bottom (time 1), for a cooldown `fraction` left: the shade over
 * the top `fraction`, clear below, one ALT_COOLDOWN_VIEW.edge-wide step between. Empty for a ready ALT (fraction <= 0:
 * the caller hides the shade); a full shade at 1. Times strictly increase from 0 to 1 (NumberSequence's rule).
 */
export function cooldownWipeKeys(fraction: number): ReadonlyArray<WipeKey> {
	const v = ALT_COOLDOWN_VIEW;
	if (!(fraction > 0)) return [];
	const shade = v.shadeTransparency;
	if (fraction >= 1 - v.edge) {
		return [
			{ time: 0, value: shade },
			{ time: 1, value: shade },
		];
	}
	const f = math.max(v.edge, fraction);
	return [
		{ time: 0, value: shade },
		{ time: f, value: shade },
		{ time: math.min(1 - v.edge / 2, f + v.edge), value: 1 },
		{ time: 1, value: 1 },
	];
}

/** The ALT glyph's box inside a weapon slot `slot` wide x tall: a square at its right end, inset on three sides. */
export function altGlyphBox(slot: { readonly x: number; readonly y: number }): {
	readonly x: number;
	readonly y: number;
	readonly size: number;
} {
	const inset = ALT_COOLDOWN_VIEW.glyphInset;
	const size = math.max(1, slot.y - 2 * inset);
	return { x: slot.x - inset - size, y: inset, size };
}
