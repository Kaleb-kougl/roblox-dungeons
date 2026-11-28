// docs/SILVER_TOPUP.md TU1: topUpPack, the pack a `Get N Silver` top-up offers for a shortfall: the plan's table from an
// empty wallet, the edges (0, negative, exactly a pack, one over a pack, past the largest), retired packs never offered,
// packs compared by Silver (not by order), and the kill switch's default.
import { describe, expect, it } from "@rbxts/jest-globals";
import { ARMORY_TIERS, SILVER_PACKS, SILVER_TOPUP, topUpPack, type SilverPack } from "shared/wallet";

/** [pack id, covers, leftover, stillShort] of the offer for `shortfall`, or undefined. */
function offer(shortfall: number, packs?: ReadonlyArray<SilverPack>) {
	const o = topUpPack(shortfall, packs);
	return o === undefined ? undefined : [o.pack.id, o.covers, o.leftover, o.stillShort];
}

describe("topUpPack (TU1)", () => {
	it("the plan's table: every tier price from an empty wallet", () => {
		expect([...ARMORY_TIERS]).toEqual([40, 80, 150, 300, 600, 1200, 2500, 5000]);
		expect(ARMORY_TIERS.map((p) => offer(p))).toEqual([
			["pouch", true, 110, 0],
			["pouch", true, 70, 0],
			["pouch", true, 0, 0],
			["purse", true, 150, 0],
			["chest", true, 400, 0],
			["hoard", true, 1300, 0],
			["hoard", true, 0, 0],
			["hoard", false, 0, 2500],
		]);
	});

	it("with some Silver the pack shrinks: the Archer at 160 is 140 short, a Pouch with 10 left over", () => {
		expect(offer(ARMORY_TIERS[3] - 160)).toEqual(["pouch", true, 10, 0]);
	});

	it("no offer for a shortfall of 0, a negative one or not a number", () => {
		expect(topUpPack(0)).toBe(undefined);
		expect(topUpPack(-40)).toBe(undefined);
		expect(topUpPack(0 / 0)).toBe(undefined);
	});

	it("exactly a pack: that pack, nothing left over; one over a pack: the next one", () => {
		for (const p of SILVER_PACKS) expect(offer(p.silver)).toEqual([p.id, true, 0, 0]);
		expect(offer(151)).toEqual(["purse", true, 299, 0]);
		expect(offer(451)).toEqual(["chest", true, 549, 0]);
		expect(offer(1001)).toEqual(["hoard", true, 1499, 0]);
		expect(offer(1)).toEqual(["pouch", true, 149, 0]);
	});

	it("past the largest pack: the Hoard, `Still N to go`", () => {
		expect(offer(2501)).toEqual(["hoard", false, 0, 1]);
		expect(offer(9000)).toEqual(["hoard", false, 0, 6500]);
		// tier 8 after one Hoard landed: 2,500 still short, and the next press offers a Hoard again
		const after = topUpPack(5000)!.stillShort;
		expect(offer(after)).toEqual(["hoard", true, 0, 0]);
	});

	it("retired packs are never offered, neither as the cover nor as the largest", () => {
		const packs: SilverPack[] = [
			{ id: "pouch", silver: 150, retired: true },
			{ id: "purse", silver: 450 },
			{ id: "chest", silver: 1000 },
			{ id: "hoard", silver: 2500, retired: true },
		];
		expect(offer(100, packs)).toEqual(["purse", true, 350, 0]);
		expect(offer(2000, packs)).toEqual(["chest", false, 0, 1000]);
		expect(topUpPack(100, [{ id: "pouch", silver: 150, retired: true }])).toBe(undefined);
		expect(topUpPack(100, [])).toBe(undefined);
	});

	it("compared by Silver, never by list order", () => {
		const shuffled: SilverPack[] = [
			{ id: "hoard", silver: 2500 },
			{ id: "pouch", silver: 150 },
			{ id: "chest", silver: 1000 },
			{ id: "purse", silver: 450 },
		];
		expect(offer(100, shuffled)).toEqual(["pouch", true, 50, 0]);
		expect(offer(500, shuffled)).toEqual(["chest", true, 500, 0]);
		expect(offer(3000, shuffled)).toEqual(["hoard", false, 0, 500]);
	});

	it("the kill switch is on by default (TUD6)", () => {
		expect(SILVER_TOPUP.enabled).toBe(true);
	});
});
