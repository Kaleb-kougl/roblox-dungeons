// docs/MAGE.md MG12 item 5: the Arcane Nova against the Knight's guard, in AR13's bullet rooms (shared/run/testing
// characterTune.ts KIND_ROOMS: snipers, reapers, the Warbanner room, the two turret pairs) and the floor-6 census room,
// at floor 6's hp (Depth 2), seeds 1-3, open endless arena, god mode; the fighter's `mage` and `knight` modes, read by
// mageTune.ts's MageProbe. Builds (MAGE_NOVA_CASES): none, Bastion, Citadel, Mirror Cloak, Thunder Guard, Stillwater.
// Printed: casts (guards) per room, bullets erased per cast (guard), Novas that erased nothing or more than Thunder
// Guard's cap, parries per minute, braces per room, Mirror Cloak's reflections per cast and their damage, Thunder Guard's
// sparks per cast against the bullets erased, Stillwater's cuts / restores and the cuts made while the Nova's cooldown
// was longer than Stillwater's window. Loose bounds only: over the rooms the Mage casts and erases and the Knight
// guards (a room may see neither: the Stormcaller's strikes are never erased), and every build's fights see casts.
import { describe, expect, it } from "@rbxts/jest-globals";
import { SIM_HZ, THUNDER_GUARD_MAX } from "shared/sim";
import {
	KIND_ROOMS,
	MAGE_NOVA_CASES,
	MageProbe,
	addMageTally,
	characterFight,
	newMageTally,
	tuneCensusRoom,
	type CharacterBuildCase,
	type MageTally,
	type TuneCharacter,
	type TuneFight,
	type TuneFloor,
} from "shared/run/testing";

const SEEDS = [1, 2, 3];
const FLOOR: TuneFloor = { floor: 6, depth: 2 };
const ROOM_LABELS = [
	"3 sniper",
	"2 reaper",
	"warbanner + 2 sniper + 2 swarmer",
	"2 stormcaller",
	"2 turret.sprayer",
	"2 turret.caster",
];

interface Totals {
	tally: MageTally;
	rooms: number;
	seconds: number;
	hits: number;
}

function fightAll(fights: ReadonlyArray<TuneFight>, build: CharacterBuildCase, who: TuneCharacter): Totals {
	const out: Totals = { tally: newMageTally(), rooms: 0, seconds: 0, hits: 0 };
	for (const fight of fights)
		for (const seed of SEEDS) {
			const probe = new MageProbe();
			const r = characterFight(fight, build, who, FLOOR, seed, undefined, (s) => probe.observe(s));
			out.rooms++;
			out.seconds += r.seconds < 0 ? fight.maxSeconds : r.seconds;
			out.hits += r.hitsTaken;
			addMageTally(out.tally, probe.tally);
		}
	return out;
}

const f1 = (x: number) => string.format("%.1f", x);
const f2 = (x: number) => string.format("%.2f", x);
const div = (a: number, b: number, f = f2) => (b > 0 ? f(a / b) : "-");
const pct = (a: number, b: number) => (b > 0 ? string.format("%.0f%%", (100 * a) / b) : "-");

/** Casts for the Mage, guards for the Knight. */
function casts(who: TuneCharacter, t: MageTally): number {
	return who === "mage" ? t.novas : t.guards;
}
function erased(who: TuneCharacter, t: MageTally): number {
	return who === "mage" ? t.novaErased : t.guardErased;
}
function sparks(who: TuneCharacter, t: MageTally): number {
	return who === "mage" ? t.novaSparks : t.guardSparks;
}

describe("MG12 the Arcane Nova against the Knight's guard (floor 6)", () => {
	const fights: TuneFight[] = [];
	for (const label of ROOM_LABELS) fights.push(KIND_ROOMS.find((r) => r.label === label)!);
	const census = tuneCensusRoom(FLOOR.floor, 1, 10).fight;
	fights.push({ ...census, label: "census room f6" });

	it("per room, no build (printed)", () => {
		const t0 = os.clock();
		print(`[mage tune] Nova per room, no build, f6, seeds 1-3`);
		print(
			`[mage tune] | room | Mage s / room | casts / room | erased / cast (max) | empty / > ${THUNDER_GUARD_MAX} | parries / min | hits / min | Knight s / room | guards / room | erased / guard | parries / min | hits / min |`,
		);
		let novas = 0;
		let novaErased = 0;
		let guards = 0;
		for (const fight of fights) {
			const m = fightAll([fight], MAGE_NOVA_CASES[0], "mage");
			const k = fightAll([fight], MAGE_NOVA_CASES[0], "knight");
			const mt = m.tally;
			const kt = k.tally;
			print(
				`[mage tune] | ${fight.label} | ${f1(m.seconds / m.rooms)} | ${div(mt.novas, m.rooms, f1)} | ${div(
					mt.novaErased,
					mt.novas,
				)} (${mt.novaErasedMax}) | ${pct(mt.novasEmpty, mt.novas)} / ${pct(mt.novasOverCap, mt.novas)} | ${div(
					60 * mt.parries * SIM_HZ,
					mt.ticks,
					f1,
				)} | ${div(60 * m.hits, m.seconds, f1)} | ${f1(k.seconds / k.rooms)} | ${div(
					kt.guards,
					k.rooms,
					f1,
				)} | ${div(kt.guardErased, kt.guards)} | ${div(60 * kt.parries * SIM_HZ, kt.ticks, f1)} | ${div(
					60 * k.hits,
					k.seconds,
					f1,
				)} |`,
			);
			novas += mt.novas;
			novaErased += mt.novaErased;
			guards += kt.guards;
		}
		expect([novas > 0, novaErased > 0, guards > 0]).toEqual([true, true, true]);
		print(`[mage tune] Nova per room: ${f1(os.clock() - t0)} s`);
	});

	it("per build, every room summed (printed)", () => {
		const t0 = os.clock();
		print(`[mage tune] Nova per build, f6, ${fights.size()} rooms x seeds 1-3 summed`);
		print(
			`[mage tune] | build | who | casts / room | erased / cast (max: a cast / a guard tick) | sparks / cast (cap ${THUNDER_GUARD_MAX}) | casts (Knight: guard ticks) erasing > ${THUNDER_GUARD_MAX} | parries / min | braces / room (room braces spent) | reflections / cast, hit, damage / cast | Stillwater cuts / restores / cuts with the Nova > 180 ticks away | hits / min | s / room |`,
		);
		for (const build of MAGE_NOVA_CASES) {
			for (const who of ["mage", "knight"] as ReadonlyArray<TuneCharacter>) {
				const r = fightAll(fights, build, who);
				const t = r.tally;
				const c = casts(who, t);
				print(
					`[mage tune] | ${build.label} | ${who} | ${div(c, r.rooms)} | ${div(erased(who, t), c)} (${
						who === "mage" ? t.novaErasedMax : t.guardTickMax
					}) | ${div(sparks(who, t), c)} | ${who === "mage" ? t.novasOverCap : t.guardTicksOverCap} | ${div(
						60 * t.parries * SIM_HZ,
						t.ticks,
						f1,
					)} | ${div(t.braces, r.rooms)} (${t.braceRoomsSpent} of ${r.rooms}) | ${div(
						t.otherFired,
						c,
					)}, ${pct(t.otherHits, t.otherFired)}, ${div(t.otherDamage, c)} | ${t.cuts} / ${t.restores} / ${
						t.cutsNovaLate
					} | ${div(60 * r.hits, r.seconds, f1)} | ${f1(r.seconds / r.rooms)} |`,
				);
				expect([build.label, who, c > 0]).toEqual([build.label, who, true]);
			}
		}
		print(`[mage tune] Nova per build: ${f1(os.clock() - t0)} s`);
	});
});
