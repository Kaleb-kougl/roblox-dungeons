/**
 * Roblox port (docs/ARCHER.md AR10 / AR11): the theme side of the playable characters. Character ids ("knight",
 * "archer", "mage": shared/characters CHARACTER_IDS, written out here because the theme never imports gameplay modules;
 * characters.spec.ts checks they agree) name three kinds of theme entries:
 *
 * - The character screen's strings (CHARACTER_SCREEN_STRINGS, characterLineKey; required, in REQUIRED_STRING_KEYS):
 *   its title, the Start button, the run-over Character button and two summary lines per character. A character's name
 *   is its visual's `class.<id>.name` (the Knight `class.vanguard.name`, the Archer `class.ranger.name`, the Mage
 *   `class.pyromancer.name`).
 * - Per-character string overrides (characterOverrideKey: `<key>.<characterId>`, optional): a progression string whose
 *   English names the other character's weapon reads `boon.bastion.desc.archer` before `boon.bastion.desc` for the
 *   local player's character (shared/view/hud characterText.ts). CHARACTER_OVERRIDE_KEYS lists the placeholder's.
 * - Optional character icons `ui.character.<id>` (free-form ui images like the boon icons, boonIcons.ts): the board,
 *   recap and contribution rows draw one beside a name, else a square in the visual's colour role.
 *
 * In its own module: contract.ts sits near Luau's 200-locals-per-function limit.
 *
 * The contract lists named above:
 * {@link shared/theme/contract/strings!REQUIRED_STRING_KEYS | REQUIRED_STRING_KEYS}.
 *
 * @module
 */

/** Every character icon id starts with this. */
export const CHARACTER_ICON_PREFIX = "ui.character.";

/** The icon id of character `characterId` ("archer" -> "ui.character.archer"). */
export function characterIconId(characterId: string): string {
	return `${CHARACTER_ICON_PREFIX}${characterId}`;
}

/** The per-character override of string `key` (`boon.bastion.desc` + "archer" -> `boon.bastion.desc.archer`). */
export function characterOverrideKey(key: string, characterId: string): string {
	return `${key}.${characterId}`;
}

/** The character screen's fixed strings and the run-over panel's Character button (docs/ARCHER.md "The character screen"). */
export const CHARACTER_SCREEN_STRINGS = {
	/** The screen's title: "Choose your character". */
	title: "character.title",
	/** The confirm button: "Start". */
	start: "character.start",
	/** The run-over panel's button beside Again that opens the screen: "Character". */
	runOverCharacter: "run.over.character",
} as const;

/** Summary lines a character card shows under the name. */
export const CHARACTER_SUMMARY_LINES = 2;

/** Summary line `line` (1 .. CHARACTER_SUMMARY_LINES) of character `characterId`: `character.<id>.line.<n>`. */
export function characterLineKey(characterId: string, line: number): string {
	return `character.${characterId}.line.${line}`;
}
/**
 * The per-character overrides the placeholder pack ships (docs/ARCHER.md "Text per character": the mixed items whose
 * English names the other weapon; docs/MAGE.md "Who gets what" and MG4: the Mage's, which name the wand's missiles and
 * the Arcane Nova). Optional: no pack has to define any; a missing one reads the base key.
 */
export const CHARACTER_OVERRIDE_KEYS: ReadonlyArray<string> = [
	"boon.swiftStrikes.evo.desc.archer",
	"boon.bastion.desc.archer",
	"duo.stormBlade.desc.knight",
	"duo.stormBlade.desc.archer",
	"duo.fullHeart.desc.knight",
	"duo.fullHeart.desc.archer",
	"duo.citadel.desc.archer",
	// docs/SECRET_ROOMS.md SR10 (SRD5): the first-knock card names the charged arrow, not the finishing blow
	"bestiary.secret.crack.archer",
	// docs/MAGE.md MG4: the items that ride the wand (missiles, the Arcane Nova) name it for the Mage
	"boon.swiftStrikes.evo.desc.mage",
	"boon.bastion.desc.mage",
	"boon.riposte.desc.mage",
	"boon.riposte.evo.desc.mage",
	"duo.stormBlade.desc.mage",
	"duo.fullHeart.desc.mage",
	"duo.citadel.desc.mage",
	"duo.thunderGuard.desc.mage",
	"duo.stillwater.desc.mage",
	"relic.mirrorCloak.desc.mage",
	// docs/MAGE.md MG13: the first-knock card names the Arcane Nova (her missiles only knock)
	"bestiary.secret.crack.mage",
];
