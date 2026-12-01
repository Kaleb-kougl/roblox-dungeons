// The Mage's art (docs/MAGE.md MG10 / MG11): the built class.pyromancer set in layout.ts (art/atlases.json) and
// SPRITE_ANIM_MARKS.mage on it. The view mapping (which state plays which animation) is MG8's.
import { describe, expect, it } from "@rbxts/jest-globals";
import { VALE_SPRITE_LAYOUTS } from "shared/theme/packs/vale";
import { SPRITE_ANIM_MARKS, segmentLength, segmentStart } from "shared/view";

const M = SPRITE_ANIM_MARKS.mage;

describe("class.pyromancer (the Mage, docs/MAGE.md MG10) as built", () => {
	const mage = VALE_SPRITE_LAYOUTS["class.pyromancer"];
	const knight = VALE_SPRITE_LAYOUTS["class.vanguard"];
	const part = (from: number, to: number, n: number) => [
		segmentStart({ from, to }, n),
		segmentLength({ from, to }, n),
	];

	it("has the Knight's five and the wand's two animations, 8 frames each, at the Knight's scale and facings", () => {
		const a = mage.animations;
		for (const name of ["idle", "run", "roll", "hit", "death", "attack.1", "attack.2"]) {
			expect([name, a[name]?.frames]).toEqual([name, 8]);
		}
		expect([a.idle.loop, a.run.loop, a["attack.1"].loop, a["attack.2"].loop]).toEqual([true, true, false, false]);
		expect(mage.pixelsPerTile).toBe(knight.pixelsPerTile);
		expect(mage.facings).toEqual(knight.facings);
	});

	it("seven pyromancer-* sheets, each with its rim and its robe dye sheet, and the dye's measurements", () => {
		expect(mage.sheets.map((sh) => sh.file)).toEqual([
			"pyromancer-idle.png",
			"pyromancer-run.png",
			"pyromancer-roll.png",
			"pyromancer-hit.png",
			"pyromancer-death.png",
			"pyromancer-attack1.png",
			"pyromancer-attack2.png",
		]);
		for (const sh of mage.sheets) {
			expect(sh.outlineFile).toBe(sh.file.gsub("%.png$", "-outline.png")[0]);
			expect(sh.dyeFile).toBe(sh.file.gsub("%.png$", "-dye.png")[0]);
		}
		// MG11: a dark robe; the cosmetics validator reads these (docs/MAGE.md "MG11 (as built)")
		expect(mage.dyeMeanValue).toBe(0.4861);
		expect(mage.dyeSourceMean).toBe("#203140");
	});

	it("attack.1: one throw, the release (the orb out in front) on kept frame 4 of 8", () => {
		const n = mage.animations["attack.1"].frames;
		expect(part(0, M.missileRelease, n)).toEqual([0, 4]);
		expect(part(M.missileRelease, 1, n)).toEqual([4, 4]);
	});

	it("attack.2: the Nova's flash on kept frame 2 of 8, a two-frame lead-in before it", () => {
		const n = mage.animations["attack.2"].frames;
		expect(part(0, M.novaRelease, n)).toEqual([0, 2]);
		expect(part(M.novaRelease, 1, n)).toEqual([2, 6]);
	});
});
