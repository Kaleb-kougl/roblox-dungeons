// docs/MAGE.md MG12: time to kill the Demon Lord per character (shared/run/testing characterTune.ts TUNE_DEMONLORD, AR13's
// boss arena) at the boss floors 5 / 10 / 15 (Depth 1 / 2 / 3), no build and Soul Swarm, per character: the Knight,
// the Archer (charged shots), the Mage (kites, missiles, the Nova) and the old two-weapon player; god mode, seeds 1-2.
// The damage cap (6 / s) puts a floor under every fight: printed beside the table. Loose bounds only: the boss always
// dies and never faster than the cap allows.
import { describe, expect, it } from "@rbxts/jest-globals";
import { DEMONLORD_DATA, endlessActorHp } from "shared/sim";
import {
	CHARACTER_BOSS_FLOORS,
	CHARACTER_BUILD_CASES,
	TUNE_DEMONLORD,
	characterTtkHeader,
	characterTtkRows,
	formatCharacterTtkRow,
	type TuneCharacter,
} from "shared/run/testing";

const WHO: ReadonlyArray<TuneCharacter> = ["knight", "archer", "mage", "both"];
const NAMES = ["Knight", "Archer", "Mage", "Both"];
const BASE = 3;

describe("MG12 TTK: the Demon Lord per character", () => {
	it("dies at every floor, never faster than the cap (printed)", () => {
		const t0 = os.clock();
		const cap = DEMONLORD_DATA.damageCapPerSecond!;
		const capFloor = CHARACTER_BOSS_FLOORS.map(
			(f) => endlessActorHp(DEMONLORD_DATA.hp, true, f.floor, f.depth) / cap,
		);
		const builds = [CHARACTER_BUILD_CASES[0], CHARACTER_BUILD_CASES[2]];
		const rows = characterTtkRows([TUNE_DEMONLORD], builds, WHO, CHARACTER_BOSS_FLOORS, [1, 2]);
		print(
			`[mage tune] boss the Demon Lord, seeds 1-2, mean seconds; cap ${cap}/s: hp / cap = ${capFloor
				.map((x) => string.format("%.1f", x))
				.join(" / ")} s`,
		);
		print(`[mage tune] ${characterTtkHeader(NAMES, CHARACTER_BOSS_FLOORS, BASE)}`);
		for (const row of rows) print(`[mage tune] ${formatCharacterTtkRow(row, BASE)}`);
		print(`[mage tune] boss the Demon Lord: ${string.format("%.1f", os.clock() - t0)} s`);
		for (const row of rows)
			for (let c = 0; c < WHO.size(); c++) {
				expect([row.build, NAMES[c], row.seconds[c].every((x) => x > 0)]).toEqual([row.build, NAMES[c], true]);
				const beats = row.seconds[c].some((x, i) => x < capFloor[i] * 0.95);
				expect([row.build, NAMES[c], beats]).toEqual([row.build, NAMES[c], false]);
			}
	});
});
