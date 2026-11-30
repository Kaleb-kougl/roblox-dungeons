/**
 * Contract helpers only specs read (moved out of shared/theme/contract so they stay out of the game build): a slot's
 * required and optional animation names, the UI icon ID list and a biome's ambience ID.
 *
 * @module
 */
import { decorBiomeKey, requiredAnimationList, type AmbienceId, type BiomeId, type SlotContract } from "../contract";

/** Animation names a spritesheet in this slot must define: `run.left` for directional slots, else `run`. */
export function requiredAnimations(slot: SlotContract): Record<string, number> {
	const out: Record<string, number> = {};
	for (const a of requiredAnimationList(slot)) {
		out[a.name] = a.frames;
	}
	return out;
}

/**
 * Named optional animations a `sprites` asset in this slot may define (`optionalAnimations`, in contract order): class
 * attack.1..3, enemy attack.2 / death.2 / move.back, boss attack.2 / attack.3 / attack.4 / intro / taunt; empty for the other slots. A copy. Never required
 * (requiredBaseAnimations is the required list); any other extra name stays allowed (the validator checks every
 * animation a set defines, required or not).
 */
export function optionalBaseAnimations(slot: SlotContract): Array<string> {
	const out = new Array<string>();
	for (const anim of slot.optionalAnimations ?? []) {
		out.push(anim);
	}
	return out;
}

/**
 * Roblox port (docs/UI_ART.md UA4, UAD10): the UI skin's small fixed-size pieces, optional free-form ui images packed
 * into ONE icon atlas: each is an `image` of the whole atlas with a `rect` (the piece) and maybe a `pivot` (pixels from
 * the rect's top-left). A pack that has the atlas has all of them (all or nothing). The focus bracket, chips (`.white`:
 * tinted by a role), hearts, flasks, the candle, a caret, a divider, the touch ring and button, and the glyphs.
 */
export function uiIconIds(): ReadonlyArray<string> {
	return [
		"ui.ornament.bones",
		"ui.focus.corner",
		"ui.chip",
		"ui.chip.white",
		"ui.heart.full",
		"ui.heart.half",
		"ui.heart.empty",
		"ui.flask.full",
		"ui.flask.empty",
		"ui.candle",
		"ui.caret",
		"ui.divider",
		"ui.stick.ring",
		"ui.touch.button",
		"ui.icon.pause",
		"ui.icon.check",
		"ui.icon.cross",
		"ui.icon.help",
		"ui.icon.gear",
		"ui.icon.home",
		"ui.icon.speaker",
		"ui.icon.mute",
		"ui.icon.coin",
		"ui.icon.skull",
		"ui.icon.skull.curse",
		"ui.icon.ghost",
		"ui.icon.rip",
	];
}

/** Biome `biome`'s ambience loop: ambienceId("biome.2") = "amb.b2". */
export function ambienceId(biome: BiomeId): AmbienceId {
	return `amb.${decorBiomeKey(biome)}` as AmbienceId;
}
