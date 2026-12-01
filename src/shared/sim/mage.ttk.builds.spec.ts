// docs/MAGE.md MG12: builds per character on the swarmer pack and the mixed census rooms (shared/run/testing mageTune.ts
// MAGE_BUILD_CASES: no build, Storm Blade, Soul Swarm, Executioner, Counterstrike (Riposte III: the Knight's guard, the
// Mage's Nova), Flurry (Swift Strikes III: the Mage's missiles in threes) and Mirror Cloak (the relic: the guard's and
// the Nova's reflections); a build a character is never dealt prints n/a), per character: the Knight, the Archer, the
// Mage and the old two-weapon player. The pack at floors 1 / 6 / 11 / 20 (seeds 1-3); the census room of each floor
// (buildTune.ts tuneCensusRoom over solo runs 1-10, its planned affixes) at its own floor (seeds 1-2). Open endless
// arena, god mode. Printed: the tables in the doc. Loose bounds only: every pack fight is won; every census room fight
// below floor 20 is won (the floor-20 census room may time out at its 180 s cap: AR13's NX6 / NT6 allowance, printed).
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	KIND_ROOMS,
	MAGE_BUILD_CASES,
	characterTtkHeader,
	characterTtkRows,
	formatCharacterTtkRow,
	tuneCensusRoom,
	type CensusRoom,
	type TuneCharacter,
	type TuneFloor,
} from "shared/run/testing";

const WHO: ReadonlyArray<TuneCharacter> = ["knight", "archer", "mage", "both"];
const NAMES = ["Knight", "Archer", "Mage", "Both"];
const BASE = 3;
const FLOORS: ReadonlyArray<TuneFloor> = [
	{ floor: 1, depth: 1 },
	{ floor: 6, depth: 2 },
	{ floor: 11, depth: 3 },
	{ floor: 20, depth: 4 },
];
const LAST_FLOOR = FLOORS.size() - 1;
const TIMEOUT = -1;
const NOT_DEALT = -2;

const rooms = new Map<number, CensusRoom>();
function roomAt(f: TuneFloor): CensusRoom {
	let r = rooms.get(f.floor);
	if (r === undefined) {
		r = tuneCensusRoom(f.floor, 1, 10);
		rooms.set(f.floor, r);
	}
	return r;
}

function check(rows: ReturnType<typeof characterTtkRows>, lastFloorMayTimeOut: boolean): void {
	for (const row of rows)
		for (let c = 0; c < WHO.size(); c++) {
			const won = row.seconds[c].every(
				(x, i) => x > 0 || x === NOT_DEALT || (lastFloorMayTimeOut && i === LAST_FLOOR && x === TIMEOUT),
			);
			if (lastFloorMayTimeOut && row.seconds[c][LAST_FLOOR] === TIMEOUT)
				print(`[mage tune] the ${NAMES[c]} timed out on the floor-20 census room (${row.build})`);
			expect([row.fight, row.build, NAMES[c], won]).toEqual([row.fight, row.build, NAMES[c], true]);
		}
}

describe("MG12 TTK: builds per character", () => {
	it("the swarmer pack (printed)", () => {
		const t0 = os.clock();
		const rows = characterTtkRows([KIND_ROOMS[0]], MAGE_BUILD_CASES, WHO, FLOORS, [1, 2, 3]);
		print(`[mage tune] pack, seeds 1-3, mean seconds`);
		print(`[mage tune] ${characterTtkHeader(NAMES, FLOORS, BASE)}`);
		for (const row of rows) print(`[mage tune] ${formatCharacterTtkRow(row, BASE)}`);
		print(`[mage tune] pack: ${string.format("%.1f", os.clock() - t0)} s`);
		check(rows, false);
	});

	it("the census mixed room of each floor (printed)", () => {
		const t0 = os.clock();
		for (const f of FLOORS) print(`[mage tune] census room f${f.floor}: ${roomAt(f).fight.label}`);
		const rows = characterTtkRows((f) => roomAt(f).fight, MAGE_BUILD_CASES, WHO, FLOORS, [1, 2]);
		print(`[mage tune] census rooms, seeds 1-2, mean seconds`);
		print(`[mage tune] ${characterTtkHeader(NAMES, FLOORS, BASE)}`);
		for (const row of rows) print(`[mage tune] ${formatCharacterTtkRow({ ...row, fight: "census room" }, BASE)}`);
		print(`[mage tune] census rooms: ${string.format("%.1f", os.clock() - t0)} s`);
		check(rows, true);
	});
});
