// docs/SILVER_TOPUP.md TU2: the Silver top-up on the Armory's detail (its three tabs) and the character screen's locked
// Archer card. A poor item with the shop on offers `Get N Silver` (the smallest pack that covers it); the shop off, an
// unavailable wallet, a Robux-only, maxed or owned item read as before; affordable rows keep the hold and the tier 6+
// confirm; the tutorial outro shows no button. The existing armory / cosmetics / characterLock specs run untouched
// (`shopOn` defaults to false).
import { describe, expect, it } from "@rbxts/jest-globals";
import { CHARACTER_IDS } from "shared/characters";
import { COSMETIC_ITEMS, isPrismaticItem } from "shared/cosmetics";
import { PLACEHOLDER_MANIFEST, ThemePack, type StringVars } from "shared/theme";
import {
	ARMORY_TIERS,
	CONFIRM_FROM_TIER,
	isRobuxItem,
	itemSilverPrice,
	parseFakeWallet,
	silverPack,
	walletStatusOf,
	type SilverPack,
	type SilverPackId,
	type WalletStatus,
} from "shared/wallet";
import { armoryDetail, armoryRows, armoryTopUp, type ArmoryRow } from "./armory";
import { CHARACTER_SCREEN_ORIGINS } from "./character";
import { characterLockState, characterTopUpRoom, characterTopUpShown } from "./characterLock";
import { armoryCosmeticEntries, cosmeticDetail, cosmeticItemEntries, type CosmeticItemEntry } from "./cosmetics";
import { sameTopUpTarget, topUpOffer, topUpPacks, topUpShopOn } from "./silverShop";

const quiet = () => {};
const PACK = new ThemePack(PLACEHOLDER_MANIFEST, { warn: quiet });
const s = (key: string, vars?: StringVars) => PACK.str(key, vars);
const DAY = 100;
const ARCHER_PRICE = ARMORY_TIERS[3];

/** A loaded status from KV_FakeWallet's text, on day DAY, with the shop on unless `shop` is false. */
function fake(text: string, shop = true): WalletStatus {
	const f = parseFakeWallet(text, DAY);
	if (f === undefined || !f.loaded) return { loaded: false };
	return { ...walletStatusOf(f.doc, true, DAY), shopAvailable: shop };
}

function rowOf(status: WalletStatus, itemId: string): ArmoryRow {
	for (const tab of ["upgrades", "unlocks", "cosmetics"] as const) {
		const r = armoryRows(tab, status).find((x) => x.itemId === itemId);
		if (r !== undefined) return r;
	}
	error(`no row ${itemId}`, 0);
}

function entryOf(status: WalletStatus, id: string): CosmeticItemEntry {
	return cosmeticItemEntries(armoryCosmeticEntries(status)).find((e) => e.row.itemId === id)!;
}

const silverCosmetic = COSMETIC_ITEMS.find((it) => it.tier < CONFIRM_FROM_TIER && !isPrismaticItem(it.id))!;
const dearCosmetic = COSMETIC_ITEMS.find((it) => it.tier >= CONFIRM_FROM_TIER && !isPrismaticItem(it.id))!;
const robuxCosmetic = COSMETIC_ITEMS.find((it) => isPrismaticItem(it.id))!;

describe("top-up: whether the buttons show (topUpShopOn)", () => {
	it("a loaded wallet whose server says the shop is on, and the kill switch on", () => {
		expect(topUpShopOn(fake("160"))).toBe(true);
		expect(topUpShopOn(fake("160", false))).toBe(false);
		expect(topUpShopOn({ loaded: false })).toBe(false);
		expect(topUpShopOn(undefined)).toBe(false);
		expect(topUpShopOn(fake("160"), { enabled: false })).toBe(false);
	});

	it("the offer: the pack for the shortfall and the item it buys toward", () => {
		const target = { itemId: "character.archer", level: 1, from: "characterCard" } as const;
		expect(topUpOffer(140, target)).toEqual({
			packId: "pouch",
			silver: 150,
			covers: true,
			leftover: 10,
			stillShort: 0,
			target,
		});
		expect(topUpOffer(0, target)).toBe(undefined);
		expect(sameTopUpTarget(target, { ...target, from: "armoryItem" })).toBe(true);
		expect(sameTopUpTarget(target, { ...target, level: 2 })).toBe(false);
		expect(sameTopUpTarget(target, undefined)).toBe(false);
	});
});

describe("top-up: the Armory's detail (TU2)", () => {
	it("poor + shop on: `topUp` with the smallest pack that covers it; the Archer at 160 is a Pouch, 10 left over", () => {
		const status = fake("160");
		const d = armoryDetail(rowOf(status, "character.archer"), s, true);
		expect(d.buy).toBe("topUp");
		expect(d.topUp).toEqual({
			packId: "pouch",
			silver: 150,
			covers: true,
			leftover: 10,
			stillShort: 0,
			target: { itemId: "character.archer", level: 1, from: "armoryItem" },
		});
		// the price and `to go` lines are as before
		expect([d.price, d.toGo]).toEqual([tostring(ARCHER_PRICE), `${ARCHER_PRICE - 160} to go`]);
		// a levelled item buys toward its next level
		const vigor = armoryDetail(rowOf(fake("0;vigor:1"), "vigor"), s, true);
		expect([vigor.buy, vigor.topUp?.target.level, vigor.topUp?.packId]).toEqual(["topUp", 2, "pouch"]);
		// Plating (tier 5, 600) at 0: a Chest, 400 left over
		const plating = armoryDetail(rowOf(fake("0"), "plating"), s, true);
		expect([plating.topUp?.packId, plating.topUp?.covers, plating.topUp?.leftover]).toEqual(["chest", true, 400]);
	});

	it("shop off: a poor row reads as today (`to go`, no button)", () => {
		for (const [status, shopOn] of [
			[fake("160"), false],
			[fake("160", false), topUpShopOn(fake("160", false))],
		] as const) {
			const d = armoryDetail(rowOf(status, "character.archer"), s, shopOn);
			expect([d.buy, d.topUp, d.toGo]).toEqual(["none", undefined, `${ARCHER_PRICE - 160} to go`]);
		}
		// the default is off
		const d = armoryDetail(rowOf(fake("160"), "character.archer"), s);
		expect([d.buy, d.topUp]).toEqual(["none", undefined]);
	});

	it("an unavailable wallet, a maxed or an owned item: no top-up even with the flag on", () => {
		const unavailable = armoryDetail(rowOf({ loaded: false }, "character.archer"), s, true);
		expect([unavailable.row.state, unavailable.buy, unavailable.topUp]).toEqual(["unavailable", "none", undefined]);
		const maxed = armoryDetail(rowOf(fake("0;vigor:2"), "vigor"), s, true);
		expect([maxed.row.state, maxed.buy, maxed.topUp]).toEqual(["maxed", "none", undefined]);
		const owned = armoryDetail(rowOf(fake("0;character.archer:1"), "character.archer"), s, true);
		expect([owned.row.state, owned.buy, owned.topUp]).toEqual(["owned", "none", undefined]);
	});

	it("affordable rows are unchanged: the hold, and the tier 6+ confirm", () => {
		const cheap = rowOf(fake("5000"), "vigor");
		expect([armoryDetail(cheap, s, true).buy, armoryDetail(cheap, s, true).topUp]).toEqual(["hold", undefined]);
		expect(armoryDetail(cheap, s, true)).toEqual(armoryDetail(cheap, s));
		const dear = rowOf(fake("5000"), dearCosmetic.id);
		expect([armoryDetail(dear, s, true).buy, armoryDetail(dear, s, true).topUp]).toEqual([
			"holdConfirm",
			undefined,
		]);
	});

	it("a pack this universe does not sell is never offered (`packs`)", () => {
		const packs: SilverPack[] = [silverPack("chest")!, silverPack("hoard")!];
		const d = armoryDetail(rowOf(fake("160"), "character.archer"), s, true, packs);
		expect([d.topUp?.packId, d.topUp?.leftover]).toEqual(["chest", 860]);
		expect(armoryDetail(rowOf(fake("160"), "character.archer"), s, true, []).buy).toBe("none");
	});
});

describe("top-up: the Cosmetics tab's detail (TU2)", () => {
	it("a poor Silver cosmetic with the shop on: `topUp`; off: as today", () => {
		const status = fake("0");
		const e = entryOf(status, silverCosmetic.id);
		const price = itemSilverPrice(e.row.item, 1)!;
		const on = cosmeticDetail(e, s, undefined, true);
		expect(on.buy).toBe("topUp");
		expect(on.topUp?.target).toEqual({ itemId: silverCosmetic.id, level: 1, from: "armoryItem" });
		expect(on.topUp?.silver !== undefined && on.topUp.silver >= price).toBe(true);
		const off = cosmeticDetail(e, s);
		expect([off.buy, off.topUp, off.toGo]).toEqual(["none", undefined, `${price} to go`]);
	});

	it("a tier 6 cosmetic at 0 Silver: the Hoard; once rich: hold then confirm, no top-up", () => {
		expect(dearCosmetic.tier).toBe(CONFIRM_FROM_TIER);
		const poor = cosmeticDetail(entryOf(fake("0"), dearCosmetic.id), s, undefined, true);
		expect([poor.buy, poor.topUp?.packId, poor.topUp?.leftover]).toEqual(["topUp", "hoard", 1300]);
		const rich = cosmeticDetail(entryOf(fake("5000"), dearCosmetic.id), s, undefined, true);
		expect([rich.buy, rich.topUp]).toEqual(["holdConfirm", undefined]);
	});

	it("a Robux-only cosmetic never offers Silver (on sale or not, at any balance)", () => {
		expect(isRobuxItem(rowOf(fake("0"), robuxCosmetic.id).item)).toBe(true);
		for (const robuxItems of [undefined, [{ itemId: robuxCosmetic.id, passId: 77 }]]) {
			const status = { ...fake("0"), robuxItems };
			const e = entryOf(status, robuxCosmetic.id);
			const d = cosmeticDetail(e, s, undefined, true);
			expect([d.buy, d.topUp]).toEqual(["none", undefined]);
			expect(armoryTopUp(e.row, true)).toBe(undefined);
			expect(armoryDetail(e.row, s, true).topUp).toBe(undefined);
		}
	});

	it("owned and equipped cosmetics: the equip button, no top-up", () => {
		const status = fake(`0;${silverCosmetic.id}:1`);
		const d = cosmeticDetail(entryOf(status, silverCosmetic.id), s, undefined, true);
		expect([d.equip, d.buy, d.topUp]).toEqual(["equip", "none", undefined]);
	});
});

describe("top-up: the character screen's Archer card (TU2)", () => {
	it("locked and short with the shop on: `Need N more` and the top-up (characterCard, level 1)", () => {
		const lock = characterLockState("archer", fake("160"), true);
		expect(lock).toEqual({
			kind: "locked",
			itemId: "character.archer",
			price: ARCHER_PRICE,
			canBuy: false,
			need: ARCHER_PRICE - 160,
			topUp: {
				packId: "pouch",
				silver: 150,
				covers: true,
				leftover: 10,
				stillShort: 0,
				target: { itemId: "character.archer", level: 1, from: "characterCard" },
			},
		});
		// at 0 Silver: a Purse, 150 left over
		const empty = characterLockState("archer", fake("0"), true);
		expect(empty.kind === "locked" ? [empty.topUp?.packId, empty.topUp?.leftover] : undefined).toEqual([
			"purse",
			150,
		]);
	});

	it("shop off, affordable, owned, the Knight, an unavailable wallet: as today", () => {
		expect(characterLockState("archer", fake("160"), false)).toEqual(characterLockState("archer", fake("160")));
		const off = characterLockState("archer", fake("160"));
		expect(off.kind === "locked" ? off.topUp : "not locked").toBe(undefined);
		const rich = characterLockState("archer", fake("500"), true);
		expect(rich.kind === "locked" ? [rich.canBuy, rich.need, rich.topUp] : undefined).toEqual([true, 0, undefined]);
		expect(characterLockState("archer", fake("0;character.archer:1"), true)).toEqual({ kind: "open" });
		expect(characterLockState(CHARACTER_IDS[0], fake("0"), true)).toEqual({ kind: "open" });
		expect(characterLockState("archer", { loaded: false }, true)).toEqual({ kind: "unavailable" });
	});

	it("docs/MAGE.md MG6: the Mage's lock reads the same way at 1,200 (a Chest at 500, a Hoard short at 0)", () => {
		const MAGE_PRICE = ARMORY_TIERS[5];
		expect(MAGE_PRICE).toBe(1200);
		expect(characterLockState("mage", fake("500"), true)).toEqual({
			kind: "locked",
			itemId: "character.mage",
			price: MAGE_PRICE,
			canBuy: false,
			need: MAGE_PRICE - 500,
			topUp: {
				packId: "chest",
				silver: 1000,
				covers: true,
				leftover: 300,
				stillShort: 0,
				target: { itemId: "character.mage", level: 1, from: "characterCard" },
			},
		});
		// at 0 Silver: the Hoard covers it (1,300 left over)
		const empty = characterLockState("mage", fake("0"), true);
		expect(empty.kind === "locked" ? [empty.topUp?.packId, empty.topUp?.leftover] : undefined).toEqual([
			"hoard",
			1300,
		]);
		// Owning the Archer is not owning the Mage; her own unlock opens her; affordable: the hold, no top-up.
		expect(characterLockState("mage", fake("0;character.archer:1"), true).kind).toBe("locked");
		expect(characterLockState("mage", fake("0;character.mage:1"), true)).toEqual({ kind: "open" });
		const rich = characterLockState("mage", fake("1200"), true);
		expect(rich.kind === "locked" ? [rich.canBuy, rich.need, rich.topUp] : undefined).toEqual([true, 0, undefined]);
		expect(CHARACTER_IDS.includes("mage")).toBe(true);
	});

	it("every opening shows it but the tutorial outro (OC2b)", () => {
		expect(characterTopUpShown("outro")).toBe(false);
		const shown = CHARACTER_SCREEN_ORIGINS.filter((o) => characterTopUpShown(o));
		expect([...shown]).toEqual(["solo", "daily", "dev", "lobby", "runOver"]);
	});
});

describe("the packs a top-up may offer here (TU5: topUpPacks)", () => {
	const GAME = 42;
	const products = new Map<number, ReadonlyMap<SilverPackId, number>>([
		[
			GAME,
			new Map<SilverPackId, number>([
				["pouch", 11],
				["chest", 13],
			]),
		],
	]);
	const ids = (packs: ReadonlyArray<SilverPack>) => packs.map((p) => p.id);

	it("the shown packs with a product in this universe; none in another", () => {
		expect(ids(topUpPacks(fake("160"), GAME, products))).toEqual(["pouch", "chest"]);
		expect(ids(topUpPacks(fake("160"), GAME + 1, products))).toEqual([]);
		expect(ids(topUpPacks(undefined, GAME, products))).toEqual(["pouch", "chest"]);
		// No product for the Purse: the Archer at 0 Silver (300 short) is offered the Chest.
		const lock = characterLockState("archer", fake("0"), true, topUpPacks(fake("0"), GAME, products));
		expect(lock.kind === "locked" ? lock.topUp?.packId : undefined).toBe("chest");
		// No pack here: no offer.
		const none = characterLockState("archer", fake("0"), true, topUpPacks(fake("0"), GAME + 1, products));
		expect(none.kind === "locked" ? none.topUp : "not locked").toBe(undefined);
	});

	it("Studio's fake prices (KV_FakeShop): the packs that have one, whatever the universe's products", () => {
		const status: WalletStatus = {
			...fake("160"),
			fakePrices: [
				{ packId: "pouch", robux: 20 },
				{ packId: "purse", robux: 55 },
				{ packId: "chest", robux: 115 },
				{ packId: "hoard", robux: 265 },
			],
		};
		expect(ids(topUpPacks(status, GAME + 1, products))).toEqual(["pouch", "purse", "chest", "hoard"]);
		expect(ids(topUpPacks({ ...status, fakePrices: [{ packId: "purse", robux: 55 }] }, GAME, products))).toEqual([
			"purse",
		]);
		expect(ids(topUpPacks({ ...status, fakePrices: [] }, GAME, products))).toEqual(["pouch", "chest"]);
	});
});

describe("the character screen's top-up room (TU5: characterTopUpRoom)", () => {
	// The screen's cards (offeredCharacters: every character, the Mage's 1,200 card too since docs/MAGE.md MG7).
	const locks = (status: WalletStatus, shopOn: boolean) =>
		CHARACTER_IDS.map((id) => characterLockState(id, status, shopOn));

	it("a card short with the shop on keeps the room; the shop off (or the outro) and an affordable card do not", () => {
		expect(characterTopUpRoom(locks(fake("160"), true), false)).toBe(true);
		expect(characterTopUpRoom(locks(fake("160"), false), false)).toBe(false);
		expect(
			characterTopUpRoom(locks(fake("160"), topUpShopOn(fake("160")) && characterTopUpShown("outro")), false),
		).toBe(false);
		// 500 covers the Archer (300) but not the Mage (1,200): her card keeps the room; 1,500 covers both
		expect(characterTopUpRoom(locks(fake("500"), true), false)).toBe(true);
		expect(characterTopUpRoom(locks(fake("1500"), true), false)).toBe(false);
		expect(characterTopUpRoom(locks(fake("0;character.archer:1"), true), false)).toBe(true);
		expect(characterTopUpRoom(locks(fake("0;character.archer:1;character.mage:1"), true), false)).toBe(false);
		expect(characterTopUpRoom(locks({ loaded: false }, true), false)).toBe(false);
	});

	it("the Silver just landed for a card (`Silver added: hold to buy`): the room stays", () => {
		expect(characterTopUpRoom(locks(fake("310"), true), true)).toBe(true);
	});
});
