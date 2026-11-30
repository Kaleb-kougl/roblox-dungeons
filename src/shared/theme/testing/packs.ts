/**
 * Pack helpers only specs read: the bundled pack IDs and the vale effect source holding an effect's layout.
 *
 * @module
 */
import { THEME_PACKS } from "../packs";
import { VALE_FX_SOURCES, type ValeFxSource } from "../packs/vale";
import { sortedKeys } from "../util";

/** IDs of the bundled packs, sorted. */
export function listThemePacks(packs: Readonly<Record<string, unknown>> = THEME_PACKS): Array<string> {
	return sortedKeys(packs);
}

/** The source holding effect `id`'s layout, or undefined (no art). */
export function valeFxSourceOf(
	id: string,
	sources: ReadonlyArray<ValeFxSource> = VALE_FX_SOURCES,
): ValeFxSource | undefined {
	for (const s of sources) if (s.layouts[id] !== undefined) return s;
	return undefined;
}
