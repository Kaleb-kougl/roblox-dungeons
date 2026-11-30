// docs/MAGE.md MG0: the Knight / Archer replay lock (MGD12). Short honest bot runs (shared/run/testing replayLock.ts:
// solo endless Knight / Archer on three seeds with the guard family, Flurry, Storm Blade, Full Heart and Soul Swarm
// granted at tick 0, one Knight + Archer party, the Daily's first floors), their hashes recorded on the Mage branch's
// base (8f4a5657 + the plan, before any Mage code). Every later Mage task runs it: `npm run test:only -- run/mageLock`.
// A hash that moves is a Knight / Archer replay that changed: never re-pin it, find the drift.
import { describe, expect, it } from "@rbxts/jest-globals";
import { LOCK_CASES, playLockCase, type LockResult } from "shared/run/testing";

/** The pinned outcomes, by LockCase label: `[final tick, final floor, final hash, ...checkpoints]`. */
const PINNED: ReadonlyMap<string, ReadonlyArray<string | number>> = new Map<string, ReadonlyArray<string | number>>([
	["knight.101", [23386, 5, "b6094d2e", "600:eda3c498", "3000:6fe212e3", "6000:cf1ac235", "12000:e0df9bf6"]],
	[
		"knight.202",
		[26727, 5, "2dba6f33", "600:d4681208", "3000:ca2d5bbf", "6000:d51041c4", "12000:c3f6ec53", "24000:2b6b57ef"],
	],
	["knight.303", [19587, 5, "97d5fc8e", "600:f5202787", "3000:15a32cd1", "6000:c94207a0", "12000:da639953"]],
	[
		"archer.101",
		[30377, 5, "b0daf3b7", "600:7bc8a0ca", "3000:b651ca77", "6000:1303adb7", "12000:3523aa56", "24000:036e7577"],
	],
	[
		"archer.202",
		[28951, 6, "3d96623e", "600:cba97e0d", "3000:5779707d", "6000:f50b7ee9", "12000:1136c8c4", "24000:3c13aedc"],
	],
	["archer.303", [23507, 5, "dd11c73c", "600:db655ecd", "3000:518a8ba6", "6000:2531459a", "12000:810fb6c5"]],
	["party.404", [2076, 7, "4b116fa7", "600:7ca03771"]],
	["daily.knight", [12377, 4, "705d43ef", "600:1de6e576", "3000:04e9a0c0", "6000:ab9bf802", "12000:371eebb6"]],
	["daily.archer", [14708, 4, "96356e03", "600:1fbc8043", "3000:1129859a", "6000:eb8841c3", "12000:36e5a40d"]],
]);

function row(r: LockResult): Array<string | number> {
	const out: Array<string | number> = [r.finalTick, r.finalFloor, r.finalHash];
	for (const c of r.checkpoints) out.push(c);
	return out;
}

describe("MG0 Knight / Archer replay lock (docs/MAGE.md)", () => {
	for (const c of LOCK_CASES) {
		it(`${c.label} replays as pinned on the base`, () => {
			const t0 = os.clock();
			const r = playLockCase(c);
			const got = row(r);
			const parts = got.map((x) => (typeIs(x, "string") ? `"${x}"` : tostring(x)));
			print(`[mage lock] ["${c.label}", [${parts.join(", ")}]], -- ${string.format("%.1f", os.clock() - t0)} s`);
			print(`[mage lock] ${c.label}: ${r.notes.join("; ")}`);
			expect(got).toEqual(PINNED.get(c.label));
		});
	}
});
