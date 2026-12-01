// docs/MAGE.md MG12: time to clear one room of each endless room kind (shared/run/testing characterTune.ts KIND_ROOMS,
// AR13's rooms) at floors 2 / 6 / 11 / 20's spawn hp, no build, per character: the Knight, the Archer (charged shots),
// the Mage (the fighter's `mage` mode: kites at 5.5, FIRE held, the Nova on a volley or a body) built through the real
// character path, and the old two-weapon player ("both"). Open endless arena, god mode, seeds 1-3. Printed: the table
// in the doc. Loose bounds only: every endless room kind is cleared at every floor by every character (the turret pairs,
// M1 sandbox kinds that revive after 6 s, "clear" only when both are down at once: printed, not checked).
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	KIND_FLOORS,
	KIND_ROOMS,
	characterTtkHeader,
	characterTtkRows,
	formatCharacterTtkRow,
	type TuneCharacter,
} from "shared/run/testing";

const SEEDS = [1, 2, 3];
const WHO: ReadonlyArray<TuneCharacter> = ["knight", "archer", "mage", "both"];
const NAMES = ["Knight", "Archer", "Mage", "Both"];
const BASE = 3;

describe("MG12 TTK: one room per endless room kind, per character (no build)", () => {
	it("every endless room kind is cleared at every floor by every character (printed)", () => {
		const t0 = os.clock();
		const rows = characterTtkRows(KIND_ROOMS, [{ label: "no build", cards: [] }], WHO, KIND_FLOORS, SEEDS);
		print(`[mage tune] rooms by kind, no build, seeds 1-3, mean seconds to clear`);
		print(`[mage tune] ${characterTtkHeader(NAMES, KIND_FLOORS, BASE)}`);
		for (const row of rows) print(`[mage tune] ${formatCharacterTtkRow(row, BASE, false)}`);
		print(`[mage tune] rooms by kind: ${string.format("%.1f", os.clock() - t0)} s`);
		for (const row of rows)
			for (let c = 0; c < WHO.size(); c++)
				if (row.fight.find("turret")[0] === undefined)
					expect([row.fight, NAMES[c], row.seconds[c].every((x) => x > 0)]).toEqual([
						row.fight,
						NAMES[c],
						true,
					]);
	});
});
