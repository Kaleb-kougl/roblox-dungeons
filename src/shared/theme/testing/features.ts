/**
 * Feature ID helpers only specs read (moved out of their feature modules so they stay out of the game build).
 *
 * @module
 */
import { cosmeticItem } from "shared/cosmetics";
import { CHARACTER_SCREEN_STRINGS, CHARACTER_SUMMARY_LINES, characterLineKey } from "../characters";
import { cosmeticHex, prismaticStopsOf } from "../cosmetics";
import { PACT_ALTAR_ID } from "../fortune";
import type { PelletKind } from "../pellets";
import { SECRET_ART_IDS } from "../secrets";

/** The character ids the theme's strings are written for (shared/characters CHARACTER_IDS; the spec keeps them equal). */
export const THEME_CHARACTER_IDS: ReadonlyArray<string> = ["knight", "archer", "mage"];

/** Every floor modifier sting starts with this. */
export const FLOOR_MODIFIER_AUDIO_PREFIX = "sfx.floor.modifier.";

/**
 * Every required character string (CHARACTER_SCREEN_STRINGS, then each character's summary lines), as written out in
 * contract.ts REQUIRED_STRING_KEYS (characters.spec.ts checks they agree).
 */
export function characterStringKeys(): string[] {
	const out: string[] = [
		CHARACTER_SCREEN_STRINGS.title,
		CHARACTER_SCREEN_STRINGS.start,
		CHARACTER_SCREEN_STRINGS.runOverCharacter,
	];
	for (const id of THEME_CHARACTER_IDS)
		for (let n = 1; n <= CHARACTER_SUMMARY_LINES; n++) out.push(characterLineKey(id, n));
	return out;
}

/** Is `itemId` a cosmetic whose colour this theme knows (a hex or Prismatic stops)? */
export function hasCosmeticColor(itemId: string): boolean {
	return (
		cosmeticItem(itemId) !== undefined &&
		(cosmeticHex(itemId) !== undefined || prismaticStopsOf(itemId) !== undefined)
	);
}

/** The sting of kind `key`, played on the banner's stamp (`sfx.floor.modifier.<key>`, lowercase: `.bloodmoon`). */
export function floorModifierAudioId(key: string): string {
	return `${FLOOR_MODIFIER_AUDIO_PREFIX}${key.lower()}`;
}

/** Is `id` the pact slot's one asset ID? */
export function isPactId(id: string): boolean {
	return id === PACT_ALTAR_ID;
}

/** A dimmed altar's line for a shared/sim PACT_DIM_NAMES name (`pact.dim.<name>`; `none` has no line). */
export function pactDimStringKey(name: string): string {
	return `pact.dim.${name}`;
}

/** Is `id` a pellet's asset ID (`pellet.<kind>` for a PELLET_KINDS entry)? */
export function isPelletId(id: string): id is `pellet.${PelletKind}` {
	return id === "pellet.normal" || id === "pellet.power";
}

/** Is `id` one of SECRET_ART_IDS? */
export function isSecretArtId(id: string): boolean {
	return SECRET_ART_IDS.includes(id);
}
