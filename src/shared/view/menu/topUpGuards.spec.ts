// docs/SILVER_TOPUP.md TU5 review: the top-up's guards. A press opens the prompt only when it began on the pressable
// top-up (TopUpPressGate: never a finger still held from the buy hold it replaced); a grant shows under its item only
// when the screens say they show that target (pendingTopUpShown); a press is re-derived from the wallet as it is now
// (topUpOfferNow); a pending purchase times out (shopPendingTimeout); an open panel's card shows a top-up's grant only
// for addedShowSec (shopAddedStep, cardDone).
import { describe, expect, it } from "@rbxts/jest-globals";
import { SILVER_SHOP_KEYS } from "shared/theme";
import {
	ARMORY_TIERS,
	SILVER_PACKS,
	SILVER_SHOP,
	parseFakeWallet,
	walletStatusOf,
	type SilverPackId,
	type WalletPurchaseNotice,
	type WalletStatus,
} from "shared/wallet";
import {
	SILVER_SHOP_IDLE,
	SILVER_SHOP_VIEW,
	TopUpPressGate,
	pendingTopUpShown,
	priceReady,
	shopAddedStep,
	shopOpen,
	shopPendingTimeout,
	shopPromptFinished,
	shopPurchaseArrived,
	shopTopUp,
	silverShopCards,
	topUpReadyShown,
	type SilverShopFlow,
	type SilverShopPrice,
	type SilverTopUpTarget,
} from "./silverShop";
import { topUpOfferNow } from "./topUp";

const DAY = 100;
const ARCHER = "character.archer";
const VIGOR_2: SilverTopUpTarget = { itemId: "vigor", level: 2, from: "armoryItem" };
const ARCHER_CARD: SilverTopUpTarget = { itemId: ARCHER, level: 1, from: "characterCard" };

function fake(text: string, shop = true): WalletStatus {
	const f = parseFakeWallet(text, DAY);
	if (f === undefined || !f.loaded) return { loaded: false };
	return { ...walletStatusOf(f.doc, true, DAY), shopAvailable: shop };
}

function notice(packId: SilverPackId, balance: number): WalletPurchaseNotice {
	const silver = SILVER_PACKS.find((p) => p.id === packId)!.silver;
	return { productId: 3001, packId, silver, balance };
}

function prices(): Map<SilverPackId, SilverShopPrice> {
	const m = new Map<SilverPackId, SilverShopPrice>();
	for (const p of SILVER_PACKS) m.set(p.id, priceReady(20));
	return m;
}

/** A top-up toward `target` prompted at `at`. */
function pending(target: SilverTopUpTarget, at = 0, packId: SilverPackId = "pouch"): SilverShopFlow {
	return shopTopUp(SILVER_SHOP_IDLE, packId, 3001, target, at)!;
}

describe("TopUpPressGate: a press counts only when it began on the pressable top-up", () => {
	it("a press that began before the button was a top-up (the buy hold's finger) does nothing", () => {
		const g = new TopUpPressGate();
		g.began(1); // the hold's press, on the Buy button
		g.ready(2); // the Silver push: the next level is poor, the top-up mounts
		expect(g.accept()).toBe(false); // the finger lifts
	});

	it("a fresh press on the ready button counts, once", () => {
		const g = new TopUpPressGate();
		g.ready(2);
		g.began(3);
		expect(g.accept()).toBe(true);
		expect(g.accept()).toBe(false);
	});

	it("a press that began while it was busy, then released once ready, does nothing; ready again takes a new press", () => {
		const g = new TopUpPressGate();
		g.idle();
		g.began(1);
		g.ready(2);
		expect(g.accept()).toBe(false);
		g.began(3);
		g.idle();
		g.ready(4);
		expect(g.accept()).toBe(false);
		g.ready(5); // already ready: keeps 4
		g.began(4.5);
		expect(g.accept()).toBe(true);
	});

	it("activated without any press (no pointer or A seen) does nothing", () => {
		const g = new TopUpPressGate();
		g.ready(0);
		expect(g.accept()).toBe(false);
	});
});

describe("pendingTopUpShown: a grant shows under its item only when the item is on screen", () => {
	it("the pending target among the shown ones (same item and level; the source not compared)", () => {
		const f = pending(VIGOR_2);
		expect(pendingTopUpShown(f, [VIGOR_2])).toBe(true);
		expect(pendingTopUpShown(f, [{ ...VIGOR_2, from: "characterCard" }])).toBe(true);
		// The Armory open on another item, or on Vigor at another level: a toast.
		expect(pendingTopUpShown(f, [{ itemId: "plating", level: 1, from: "armoryItem" }])).toBe(false);
		expect(pendingTopUpShown(f, [{ ...VIGOR_2, level: 3 }])).toBe(false);
		expect(pendingTopUpShown(f, [])).toBe(false);
		// A Get Silver card's purchase has no target.
		expect(pendingTopUpShown(SILVER_SHOP_IDLE, [VIGOR_2])).toBe(false);
	});

	it("the grant: shown -> `Silver added: hold to buy`, no toast; another item on screen -> a toast", () => {
		const f = pending(ARCHER_CARD);
		const shown = shopPurchaseArrived(f, notice("pouch", 310), 1, pendingTopUpShown(f, [ARCHER_CARD]));
		expect(shown.toast).toBe(false);
		expect(topUpReadyShown(shown.flow, ARCHER, 1, true, 2)).toBe(true);
		const other = shopPurchaseArrived(f, notice("pouch", 310), 1, pendingTopUpShown(f, [VIGOR_2]));
		expect(other.toast).toBe(true);
		expect(topUpReadyShown(other.flow, ARCHER, 1, true, 2)).toBe(false);
	});
});

describe("topUpOfferNow: a press acts on the wallet as it is now", () => {
	it("the Archer at 160 Silver: a Pouch; at 0: a Purse; affordable or owned: none", () => {
		expect(topUpOfferNow(fake("160"), ARCHER_CARD, SILVER_PACKS)?.packId).toBe("pouch");
		expect(topUpOfferNow(fake("0"), ARCHER_CARD, SILVER_PACKS)?.packId).toBe("purse");
		expect(topUpOfferNow(fake(`${ARMORY_TIERS[3]}`), ARCHER_CARD, SILVER_PACKS)).toBe(undefined);
		expect(topUpOfferNow(fake("0;character.archer:1"), ARCHER_CARD, SILVER_PACKS)).toBe(undefined);
	});

	it("docs/MAGE.md MG6: the Mage's card at 500 Silver: a Chest; owned or affordable: none; the Archer's card stays hers", () => {
		const MAGE_CARD = { itemId: "character.mage", level: 1, from: "characterCard" } as const;
		expect(topUpOfferNow(fake("500"), MAGE_CARD, SILVER_PACKS)?.packId).toBe("chest");
		expect(topUpOfferNow(fake("500"), MAGE_CARD, SILVER_PACKS)?.target).toEqual(MAGE_CARD);
		expect(topUpOfferNow(fake("1200"), MAGE_CARD, SILVER_PACKS)).toBe(undefined);
		expect(topUpOfferNow(fake("0;character.mage:1"), MAGE_CARD, SILVER_PACKS)).toBe(undefined);
		expect(topUpOfferNow(fake("0;character.mage:1"), ARCHER_CARD, SILVER_PACKS)?.packId).toBe("purse");
	});

	it("an Armory item toward its next level only: Vigor II at 0 Silver with Vigor I owned", () => {
		const owned = fake("0;vigor:1");
		expect(topUpOfferNow(owned, VIGOR_2, SILVER_PACKS)?.target).toEqual(VIGOR_2);
		// The level moved on (Vigor I not owned: the next level is 1), or the item is unknown: none.
		expect(topUpOfferNow(fake("0"), VIGOR_2, SILVER_PACKS)).toBe(undefined);
		expect(topUpOfferNow(owned, { ...VIGOR_2, itemId: "nothing" }, SILVER_PACKS)).toBe(undefined);
	});

	it("the shop off, an unloaded wallet, no pack here: none", () => {
		expect(topUpOfferNow(fake("160", false), ARCHER_CARD, SILVER_PACKS)).toBe(undefined);
		expect(topUpOfferNow({ loaded: false }, ARCHER_CARD, SILVER_PACKS)).toBe(undefined);
		expect(topUpOfferNow(fake("160"), ARCHER_CARD, [])).toBe(undefined);
	});
});

describe("shopPendingTimeout: a purchase never keeps the buttons busy for the session", () => {
	const P = SILVER_SHOP_VIEW.promptTimeoutSec;
	const B = SILVER_SHOP_VIEW.boughtTimeoutSec;

	it("a prompt Roblox never answered is dropped after promptTimeoutSec, without a toast", () => {
		const f = pending(VIGOR_2, 10);
		expect(shopPendingTimeout(f, 10 + P - 0.1)).toBe(undefined);
		const t = shopPendingTimeout(f, 10 + P)!;
		expect([t.flow.pending, t.toast]).toEqual([undefined, false]);
	});

	it("a bought purchase with no grant is dropped after boughtTimeoutSec from the buy, with `on its way`", () => {
		const bought = shopPromptFinished(pending(VIGOR_2, 10), 3001, true, 20).flow;
		expect(bought.pending?.phase).toBe("bought");
		expect(shopPendingTimeout(bought, 20 + B - 0.1)).toBe(undefined);
		const t = shopPendingTimeout(bought, 20 + B)!;
		expect([t.flow.pending, t.toast]).toEqual([undefined, true]);
		// The grant arriving later still lands (a toast with the panel closed).
		expect(shopPurchaseArrived(t.flow, notice("pouch", 310), 20 + B + 5, true).toast).toBe(true);
	});

	it("nothing pending: nothing to drop; the timeouts are past the on-its-way notice", () => {
		expect(shopPendingTimeout(SILVER_SHOP_IDLE, 1e6)).toBe(undefined);
		expect(B).toBeGreaterThan(SILVER_SHOP.pendingNoticeSec);
		expect(P).toBeGreaterThan(B);
	});
});

describe("shopAddedStep: an open panel shows a top-up's grant on its card only for addedShowSec", () => {
	const SHOW = SILVER_SHOP_VIEW.addedShowSec;
	const READY = SILVER_SHOP_VIEW.topUpReadySec;

	it("the card's `+150 Silver` ends after addedShowSec; `Silver added: hold to buy` stays for topUpReadySec", () => {
		const open = shopOpen(pending(VIGOR_2), "armory");
		const landed = shopPurchaseArrived(open, notice("pouch", 210), 0, true).flow;
		const cardOf = (f: SilverShopFlow, now: number) =>
			silverShopCards(SILVER_PACKS, prices(), f, now, false).find((c) => c.packId === "pouch")!;
		expect(cardOf(landed, 0).labelKey).toBe(SILVER_SHOP_KEYS.added);
		expect(shopAddedStep(landed, SHOW - 0.1)).toBe(undefined);
		const done = shopAddedStep(landed, SHOW)!;
		expect(done.added?.cardDone).toBe(true);
		// Drawn at any later time, the card shows its price again; the ready line still shows.
		expect(cardOf(done, SHOW).state).toBe("ready");
		expect(topUpReadyShown(done, "vigor", 2, true, SHOW)).toBe(true);
		expect(shopAddedStep(done, READY - 0.1)).toBe(undefined);
		expect(shopAddedStep(done, READY)?.added).toBe(undefined);
	});

	it("a card's own grant goes after addedShowSec, as before", () => {
		const open = shopOpen(SILVER_SHOP_IDLE, "mainMenu");
		const landed = shopPurchaseArrived(open, notice("purse", 450), 0).flow;
		expect(shopAddedStep(landed, SHOW - 0.1)).toBe(undefined);
		expect(shopAddedStep(landed, SHOW)?.added).toBe(undefined);
		expect(shopAddedStep(SILVER_SHOP_IDLE, SHOW)).toBe(undefined);
	});
});
