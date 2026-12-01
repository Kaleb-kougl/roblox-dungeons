// Specs for scripts/art/prep-smallscale-letters.js (docs/MAGE.md MG10; npm run test:art): the letter-named re-export
// replaces the angle-named set the pipeline reads, the old set is kept aside, a second run changes nothing, and a
// malformed letter set is refused before anything moves.
"use strict";

const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { describe, it } = require("node:test");
const P = require("./prep-smallscale-letters.js");

/** A fake set folder: per facing, `angleN` angle-named files ("old <facing> <n>") and `letterN` letter-named ones. */
function fixture(anim, angleN, letterN, skipLetterFacing) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "prep-letters-"));
	for (const [letter, angle] of P.FACINGS) {
		const dir = path.join(root, anim, letter);
		fs.mkdirSync(dir, { recursive: true });
		for (let i = 0; i < angleN; i++) {
			const n = String(2 * i + 1).padStart(3, "0");
			fs.writeFileSync(path.join(dir, `${anim}_${angle}_${n}.png`), `old ${letter} ${n}`);
		}
		if (letter === skipLetterFacing) continue;
		for (let i = 0; i < letterN; i++) {
			const n = String(2 * i + 1).padStart(3, "0");
			fs.writeFileSync(path.join(dir, `${anim}_${letter}_${n}.png`), `new ${letter} ${n}`);
		}
	}
	return root;
}

function read(root, ...parts) {
	return fs.readFileSync(path.join(root, ...parts), "utf8");
}

describe("prep-smallscale-letters", () => {
	it("copies the letter set to the angle naming and moves the old angle set aside", () => {
		const root = fixture("Run", 15, 15);
		const report = P.prepare(root, "Run");
		assert.deepEqual(
			report,
			P.FACINGS.map(([facing]) => ({ facing, movedAside: 15, copied: 15 })),
		);
		for (const [letter, angle] of P.FACINGS) {
			for (const n of ["001", "015", "029"]) {
				assert.equal(read(root, "Run", letter, `Run_${angle}_${n}.png`), `new ${letter} ${n}`);
				assert.equal(read(root, "Run", letter, `Run_${letter}_${n}.png`), `new ${letter} ${n}`);
				assert.equal(read(root, "Run", letter, P.ASIDE_DIR, `Run_${angle}_${n}.png`), `old ${letter} ${n}`);
			}
		}
	});

	it("takes a longer letter set whole and keeps a shorter old set aside (StrafeRight: 12 + 15)", () => {
		const root = fixture("StrafeRight", 12, 15);
		P.prepare(root, "StrafeRight");
		const dir = path.join(root, "StrafeRight", "W");
		assert.deepEqual(P.framesTagged(fs.readdirSync(dir), "StrafeRight", "180").length, 15);
		assert.deepEqual(P.framesTagged(fs.readdirSync(path.join(dir, P.ASIDE_DIR)), "StrafeRight", "180").length, 12);
	});

	it("a second run changes nothing", () => {
		const root = fixture("Run", 15, 15);
		P.prepare(root, "Run");
		const before = fs.readdirSync(path.join(root, "Run", "S", P.ASIDE_DIR)).sort();
		assert.deepEqual(
			P.prepare(root, "Run"),
			P.FACINGS.map(([facing]) => ({ facing, movedAside: 0, copied: 0 })),
		);
		assert.deepEqual(fs.readdirSync(path.join(root, "Run", "S", P.ASIDE_DIR)).sort(), before);
		assert.equal(read(root, "Run", "S", "Run_270_007.png"), "new S 007");
	});

	it("refuses a facing without letter files, touching nothing", () => {
		const root = fixture("Run", 15, 15, "NW");
		assert.throws(() => P.prepare(root, "Run"), /no Run_NW_NNN\.png files/);
		assert.equal(fs.existsSync(path.join(root, "Run", "E", P.ASIDE_DIR)), false);
		assert.equal(read(root, "Run", "E", "Run_0_001.png"), "old E 001");
	});

	it("refuses a letter set with a gap", () => {
		const root = fixture("Run", 15, 15);
		fs.rmSync(path.join(root, "Run", "SE", "Run_SE_009.png"));
		assert.throws(() => P.plan(root, "Run"), /found 011 where 009 belongs/);
	});

	it("never matches another animation's or facing's files", () => {
		assert.deepEqual(P.framesTagged(["Run_E_001.png", "Run_E_003.png", "RunBackwards_E_001.png", "Run_NE_001.png", "Run_E_01.png"], "Run", "E"), ["001", "003"]);
	});
});
