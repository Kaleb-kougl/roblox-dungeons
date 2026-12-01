#!/usr/bin/env node
/*
 * SmallScaleInt's V1.2 re-exports (docs/MAGE.md MG10). In the paid "2D HD Character pack 1" V1.2, some animation
 * folders hold two sets of individual sprites side by side: the original export named by angle
 * (`Run_<angle>_<NNN>.png`, the `smallscale` naming the atlas pipeline reads) and a newer re-export named by facing
 * letter (`Run_<E|NE|...>_<NNN>.png`). For the Mage (`6Mage`) the letter set of `Run` is the fix: the angle set's cycle
 * completes in 11 frames and holds its first pose over the last 4 (frames 11-14 = frame 0), a stall in the loop.
 *
 *   node scripts/art/prep-smallscale-letters.js <set folder> <animation> [<animation> ...]
 *   e.g. node scripts/art/prep-smallscale-letters.js 'art/vendor/2D HD Character pack 1 V1.2/6Mage' Run
 *
 * For each facing folder of each named animation: every angle-named file is moved aside into the facing folder's
 * sub-folder `_angle-set/` (the pipeline only reads the exact files it names, so the copies there are never read),
 * then every letter-named file is copied to the angle name. The letter files stay where they are. Running it twice
 * changes nothing (a facing whose angle files already equal its letter files is skipped). It refuses, touching nothing,
 * when an animation has a facing with no letter files or a letter set with a gap.
 */
"use strict";

const fs = require("fs");
const path = require("path");

/** Facing folders in the pipeline's output order (E = 0 degrees, counter-clockwise), each with its screen angle. */
const FACINGS = [
	["E", 0],
	["NE", 45],
	["N", 90],
	["NW", 135],
	["W", 180],
	["SW", 225],
	["S", 270],
	["SE", 315],
];

/** The sub-folder of a facing folder that receives the superseded angle-named files. */
const ASIDE_DIR = "_angle-set";

function escapeRe(s) {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The 3-digit frame numbers of `<anim>_<tag>_<NNN>.png` files in `files`, ascending. */
function framesTagged(files, anim, tag) {
	const re = new RegExp(`^${escapeRe(anim)}_${escapeRe(tag)}_(\\d{3})\\.png$`);
	const out = [];
	for (const f of files) {
		const m = re.exec(f);
		if (m) out.push(m[1]);
	}
	return out.sort();
}

/**
 * What `prepare` would do for one animation, without touching anything: per facing, the letter frames, the angle
 * frames, and whether the angle set already equals the letter set (skip). Throws on a missing facing folder, a facing
 * with no letter files, or a letter set that is not 001, 003, ... with no gap.
 */
function plan(setDir, anim) {
	const out = [];
	for (const [letter, angle] of FACINGS) {
		const dir = path.join(setDir, anim, letter);
		if (!fs.existsSync(dir)) throw new Error(`${dir}: no such facing folder`);
		const files = fs.readdirSync(dir);
		const letters = framesTagged(files, anim, letter);
		if (letters.length === 0) throw new Error(`${dir}: no ${anim}_${letter}_NNN.png files (no letter-named set to take)`);
		letters.forEach((n, i) => {
			const want = String(2 * i + 1).padStart(3, "0");
			if (n !== want) throw new Error(`${dir}: letter frames must be 001, 003, ... with no gap; found ${n} where ${want} belongs`);
		});
		const angles = framesTagged(files, anim, String(angle));
		const same =
			angles.length === letters.length &&
			letters.every((n) => {
				const a = fs.readFileSync(path.join(dir, `${anim}_${angle}_${n}.png`));
				const b = fs.readFileSync(path.join(dir, `${anim}_${letter}_${n}.png`));
				return a.equals(b);
			});
		out.push({ dir, letter, angle, letters, angles, same });
	}
	return out;
}

/**
 * Makes the letter-named set of `anim` the one the pipeline reads (see the header). Returns per facing how many
 * angle files were moved aside and letter files copied (both 0 for a facing already done).
 */
function prepare(setDir, anim) {
	const steps = plan(setDir, anim); // validates every facing before anything moves
	const report = [];
	for (const s of steps) {
		if (s.same) {
			report.push({ facing: s.letter, movedAside: 0, copied: 0 });
			continue;
		}
		const aside = path.join(s.dir, ASIDE_DIR);
		fs.mkdirSync(aside, { recursive: true });
		for (const n of s.angles) {
			const name = `${anim}_${s.angle}_${n}.png`;
			const dest = path.join(aside, name);
			if (fs.existsSync(dest)) throw new Error(`${dest} exists: refusing to overwrite a file set aside earlier`);
			fs.renameSync(path.join(s.dir, name), dest);
		}
		for (const n of s.letters) {
			fs.copyFileSync(path.join(s.dir, `${anim}_${s.letter}_${n}.png`), path.join(s.dir, `${anim}_${s.angle}_${n}.png`));
		}
		report.push({ facing: s.letter, movedAside: s.angles.length, copied: s.letters.length });
	}
	return report;
}

function main(argv) {
	const [setDir, ...anims] = argv;
	if (!setDir || anims.length === 0) {
		console.error("usage: node scripts/art/prep-smallscale-letters.js <set folder> <animation> [<animation> ...]");
		process.exit(2);
	}
	for (const anim of anims) plan(setDir, anim); // refuse before touching any animation
	for (const anim of anims) {
		const report = prepare(setDir, anim);
		const moved = report.reduce((n, r) => n + r.movedAside, 0);
		const copied = report.reduce((n, r) => n + r.copied, 0);
		console.log(`${anim}: ${copied} letter-named files copied to the angle naming, ${moved} angle-named files moved into <facing>/${ASIDE_DIR}/`);
	}
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { FACINGS, ASIDE_DIR, framesTagged, plan, prepare };
