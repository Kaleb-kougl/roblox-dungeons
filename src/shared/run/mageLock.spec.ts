// docs/MAGE.md MG0: the Knight / Archer replay lock (MGD12). Short honest bot runs (shared/run/testing replayLock.ts:
// solo endless Knight / Archer on three seeds with the guard family, Flurry, Storm Blade, Full Heart and Soul Swarm
// granted at tick 0, one Knight + Archer party, the Daily's first floors), their hashes recorded on the Mage branch's
// base before any Mage code: first on 8f4a5657, re-recorded 2026-12-01 on main @ 791824eb (the rebased MG0 commit 63d54edf,
// still no Mage code) because harder sword hits moved the Knight cases and archer.202 (Full Heart's beam deals the
// sword finisher's damage). Every later Mage task runs it: `npm run test:only -- run/mageLock`. A hash that moves is a
// Knight / Archer replay that changed: never re-pin it without recording it from a tree without Mage code.
import { describe, expect, it } from "@rbxts/jest-globals";
import { LOCK_CASES, playLockCase, type LockResult } from "shared/run/testing";

/** The pinned outcomes, by LockCase label: `[final tick, final floor, final hash, ...checkpoints]`. */
const PINNED: ReadonlyMap<string, ReadonlyArray<string | number>> = new Map<string, ReadonlyArray<string | number>>([
	["knight.101", [23415, 5, "44b453b9", "600:04c25e5d", "3000:18e39b8f", "6000:c06ab83b", "12000:2bd5ed79"]],
	[
		"knight.202",
		[26089, 5, "c123c4e0", "600:9b11bc93", "3000:52603ac9", "6000:764354fe", "12000:c783f9b1", "24000:267e8de1"],
	],
	["knight.303", [19431, 5, "30032232", "600:f5202787", "3000:15a32cd1", "6000:c94207a0", "12000:cec5fe9a"]], // check-asset-ids: allow (a state hash that happens to be all digits)
	[
		"archer.101",
		[30377, 5, "b0daf3b7", "600:7bc8a0ca", "3000:b651ca77", "6000:1303adb7", "12000:3523aa56", "24000:036e7577"],
	],
	[
		"archer.202",
		[28903, 6, "cd2c1439", "600:cba97e0d", "3000:5779707d", "6000:f50b7ee9", "12000:1136c8c4", "24000:3c13aedc"],
	],
	["archer.303", [23507, 5, "dd11c73c", "600:db655ecd", "3000:518a8ba6", "6000:2531459a", "12000:810fb6c5"]],
	["party.404", [2076, 7, "4b116fa7", "600:7ca03771"]],
	["daily.knight", [12112, 4, "73a33e90", "600:1de6e576", "3000:5154857d", "6000:9c19b403", "12000:e983148c"]],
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
