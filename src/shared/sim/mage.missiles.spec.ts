// docs/MAGE.md MG12 item 6: the Mage's missiles per endless room kind (shared/run/testing characterTune.ts KIND_ROOMS,
// AR13's rooms) at floors 6 and 20, no build, the fighter's `mage` mode (kites at 5.5, FIRE held at its target, the
// Nova on a volley or a body), open endless arena, god mode, seeds 1-3, read by mageTune.ts's MageProbe: missiles
// fired, how they ended (hit an enemy / blocked / expired: the homing risk is a fast or blinking enemy the missile
// cannot catch before its missileLife is up), the flight time of a hit, and every kill by what made it (missile, its splash,
// the Nova, other: a Bomber's own blast). Printed: the table in the doc. Loose bounds only: every room's missiles hit
// something, and no missile is counted twice.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	KIND_ROOMS,
	MageProbe,
	addMageTally,
	characterFight,
	formatMissiles,
	missilesHeader,
	newMageTally,
	type TuneFloor,
} from "shared/run/testing";

const SEEDS = [1, 2, 3];
const FLOORS: ReadonlyArray<TuneFloor> = [
	{ floor: 6, depth: 2 },
	{ floor: 20, depth: 4 },
];

describe("MG12 missiles per endless room kind (the Mage, no build)", () => {
	it("hit rate, flight time and kills by source per room (printed)", () => {
		const t0 = os.clock();
		print(`[mage tune] missiles per room kind, no build, seeds 1-3 summed`);
		print(`[mage tune] | room | floor | s to clear | ${missilesHeader()} | hits / min |`);
		const total = newMageTally();
		for (const fight of KIND_ROOMS) {
			for (const f of FLOORS) {
				const t = newMageTally();
				let secs = 0;
				let hits = 0;
				let lost = false;
				for (const seed of SEEDS) {
					const probe = new MageProbe();
					const r = characterFight(fight, { label: "no build", cards: [] }, "mage", f, seed, undefined, (s) =>
						probe.observe(s),
					);
					if (r.seconds < 0) lost = true;
					secs += r.seconds < 0 ? fight.maxSeconds : r.seconds;
					hits += r.hitsTaken;
					addMageTally(t, probe.tally);
				}
				addMageTally(total, t);
				const mean = secs / SEEDS.size();
				print(
					`[mage tune] | ${fight.label} | f${f.floor} | ${
						lost ? "t/o" : string.format("%.1f", mean)
					} | ${formatMissiles(t)} | ${string.format("%.0f", (60 * hits) / secs)} |`,
				);
				expect([fight.label, f.floor, t.missileHits > 0]).toEqual([fight.label, f.floor, true]);
				expect(t.missileHits + t.missilesBlocked + t.missilesExpired <= t.missilesFired).toBe(true);
			}
		}
		print(`[mage tune] | every room | - | - | ${formatMissiles(total)} | - |`);
		print(`[mage tune] missiles: ${string.format("%.1f", os.clock() - t0)} s`);
	});
});
