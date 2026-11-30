// docs/SILVER_TOPUP.md TU3: the top-up's purchase flow. A press opens the pack's prompt with the item as its target;
// bought -> the push settles it and the row turns affordable with nothing bought (TUD3), `Silver added: hold to buy` for
// the item on screen and no toast; cancelled -> nothing; the push before the prompt closes; a second press while one is
// pending refused; the screen closed -> a toast as today; a shortfall past the Hoard offers the next pack. The button's
// states and lines. The panel's own flow specs (silverShop.spec.ts) run untouched.
import { describe, expect, it } from "@rbxts/jest-globals";
import { PLACEHOLDER_MANIFEST, SILVER_SHOP_KEYS, ThemePack, type StringVars } from "shared/theme";
import {
	ARMORY_TIERS,
	SILVER_SHOP,
	parseFakeWallet,
	walletStatusOf,
	type SilverPackId,
	type WalletPurchaseNotice,
	type WalletStatus,
} from "shared/wallet";
import { armoryDetail, armoryRows } from "./armory";
import { characterLockState } from "./characterLock";
import {
	PRICE_FAILED,
	PRICE_LOADING,
	SILVER_SHOP_IDLE,
	SILVER_SHOP_VIEW,
	priceReady,
	shopAddedExpired,
	shopOpen,
	shopPrompt,
	shopPromptFinished,
	shopPurchaseArrived,
	shopReportFrom,
	shopTopUp,
	topUpButton,
	topUpOffer,
	topUpReadyShown,
	type SilverShopFlow,
	type SilverShopPrice,
	type SilverTopUpOffer,
} from "./silverShop";

const quiet = () => {};
const PACK = new ThemePack(PLACEHOLDER_MANIFEST, { warn: quiet });
const s = (key: string, vars?: StringVars) => PACK.str(key, vars);
const DAY = 100;
const ARCHER = "character.archer";
const ROBUX: ReadonlyArray<[SilverPackId, number]> = [
	["pouch", 20],
	["purse", 55],
	["chest", 115],
	["hoard", 265],
];
const PRODUCT: Readonly<Record<SilverPackId, number>> = { pouch: 3001, purse: 3002, chest: 3003, hoard: 3004 };
const SILVER: Readonly<Record<SilverPackId, number>> = { pouch: 150, purse: 450, chest: 1000, hoard: 2500 };

function fake(text: string): WalletStatus {
	const f = parseFakeWallet(text, DAY);
	if (f === undefined || !f.loaded) return { loaded: false };
	return { ...walletStatusOf(f.doc, true, DAY), shopAvailable: true };
}

function prices(): Map<SilverPackId, SilverShopPrice> {
	const m = new Map<SilverPackId, SilverShopPrice>();
	for (const [id, r] of ROBUX) m.set(id, priceReady(r));
	return m;
}

function notice(packId: SilverPackId, balance: number): WalletPurchaseNotice {
	return { productId: PRODUCT[packId], packId, silver: SILVER[packId], balance };
}

function archerDetail(status: WalletStatus) {
	return armoryDetail(armoryRows("unlocks", status).find((r) => r.itemId === ARCHER)!, s, true);
}

/** Press the offer's button at `now` (the product of its pack). */
function press(f: SilverShopFlow, offer: SilverTopUpOffer, now: number): SilverShopFlow | undefined {
	return shopTopUp(f, offer.packId, PRODUCT[offer.packId], offer.target, now);
}

describe("top-up flow (TU3)", () => {
	it("press -> bought -> push: the row turns affordable, nothing bought, `hold to buy` on screen, no toast", () => {
		const before = archerDetail(fake("160"));
		const offer = before.topUp!;
		expect([offer.packId, offer.target.from]).toEqual(["pouch", "armoryItem"]);
		// the panel is closed: a top-up does not need it
		const prompted = press(SILVER_SHOP_IDLE, offer, 10)!;
		expect(prompted.open).toBe(false);
		expect(prompted.pending?.target).toEqual(offer.target);
		expect(shopReportFrom(prompted)).toBe("armoryItem");
		expect(topUpButton(offer, prices(), prompted, 10, true).state).toBe("adding");
		const bought = shopPromptFinished(prompted, PRODUCT.pouch, true, 11);
		expect(bought.report).toEqual({ step: "bought", pack: "pouch" });
		expect(shopReportFrom(prompted)).toBe("armoryItem");
		const landed = shopPurchaseArrived(bought.flow, notice("pouch", 310), 12, true);
		expect(landed.toast).toBe(false);
		expect(landed.report).toEqual({ step: "settled", pack: "pouch", seconds: 2 });
		expect(shopReportFrom(bought.flow)).toBe("armoryItem");
		expect(landed.flow.pending).toBe(undefined);
		expect(landed.flow.added?.target).toEqual(offer.target);
		// the push's status: 310 Silver, the Archer affordable and still not owned; the usual hold, no top-up
		const after = archerDetail(fake("310"));
		expect([after.row.state, after.row.level, after.buy, after.topUp]).toEqual([
			"affordable",
			0,
			"hold",
			undefined,
		]);
		expect(topUpReadyShown(landed.flow, ARCHER, 1, after.buy === "hold", 12)).toBe(true);
		// the line lasts topUpReadySec, then goes (the controller clears `added`)
		const late = 12 + SILVER_SHOP_VIEW.topUpReadySec;
		expect(topUpReadyShown(landed.flow, ARCHER, 1, true, late)).toBe(false);
		expect(shopAddedExpired(landed.flow, 12 + SILVER_SHOP_VIEW.addedShowSec)).toBe(false);
		expect(shopAddedExpired(landed.flow, late)).toBe(true);
		// another item, another level, or a row that is not buyable never shows it
		expect(topUpReadyShown(landed.flow, "vigor", 1, true, 12)).toBe(false);
		expect(topUpReadyShown(landed.flow, ARCHER, 2, true, 12)).toBe(false);
		expect(topUpReadyShown(landed.flow, ARCHER, 1, false, 12)).toBe(false);
	});

	it("the Archer card: the same flow from the character screen (`from` characterCard), then the card can buy", () => {
		const lock = characterLockState("archer", fake("160"), true);
		const offer = lock.kind === "locked" ? lock.topUp! : undefined!;
		const prompted = press(SILVER_SHOP_IDLE, offer, 0)!;
		expect(shopReportFrom(prompted)).toBe("characterCard");
		const landed = shopPurchaseArrived(prompted, notice("pouch", 310), 1, true);
		const after = characterLockState("archer", fake("310"), true);
		expect(after.kind === "locked" ? [after.canBuy, after.topUp] : undefined).toEqual([true, undefined]);
		expect(topUpReadyShown(landed.flow, ARCHER, 1, after.kind === "locked" && after.canBuy, 1)).toBe(true);
	});

	it("cancelled in Roblox's prompt: nothing changes, the button reads `Get 150 Silver` again", () => {
		const offer = archerDetail(fake("160")).topUp!;
		const prompted = press(SILVER_SHOP_IDLE, offer, 0)!;
		const done = shopPromptFinished(prompted, PRODUCT.pouch, false, 1);
		expect(done.report).toEqual({ step: "cancelled", pack: "pouch" });
		expect(shopReportFrom(prompted)).toBe("armoryItem");
		expect(done.flow.pending).toBe(undefined);
		expect(done.flow.added).toBe(undefined);
		const b = topUpButton(offer, prices(), done.flow, 1, true);
		expect([b.state, b.pressable, s(b.labelKey, b.labelVars)]).toEqual(["ready", true, "Get 150 Silver"]);
	});

	it("the push before the prompt closes: it settles, and the late finish changes nothing", () => {
		const offer = archerDetail(fake("160")).topUp!;
		const prompted = press(SILVER_SHOP_IDLE, offer, 0)!;
		const landed = shopPurchaseArrived(prompted, notice("pouch", 310), 1, true);
		expect([landed.toast, landed.flow.pending, landed.report?.step]).toEqual([false, undefined, "settled"]);
		const finished = shopPromptFinished(landed.flow, PRODUCT.pouch, true, 2);
		expect(finished.flow).toBe(landed.flow);
		expect(finished.report).toBe(undefined);
	});

	it("one purchase at a time: a second press, a card, or a top-up behind a card's purchase is refused", () => {
		const offer = archerDetail(fake("160")).topUp!;
		const prompted = press(SILVER_SHOP_IDLE, offer, 0)!;
		expect(press(prompted, offer, 1)).toBe(undefined);
		const vigor = topUpOffer(40, { itemId: "vigor", level: 1, from: "armoryItem" })!;
		expect(press(prompted, vigor, 1)).toBe(undefined);
		expect(shopPrompt(shopOpen(prompted, "armory"), "purse", PRODUCT.purse, 1)).toBe(undefined);
		const card = shopPrompt(shopOpen(SILVER_SHOP_IDLE, "armory"), "purse", PRODUCT.purse, 0)!;
		expect(press(card, offer, 1)).toBe(undefined);
		// and the other buttons read busy meanwhile
		expect(topUpButton(vigor, prices(), prompted, 1, true).state).toBe("busy");
		expect(topUpButton(offer, prices(), card, 1, true).state).toBe("busy");
	});

	it("the screen closed before the push: a toast as today, no `hold to buy` waiting", () => {
		const offer = archerDetail(fake("160")).topUp!;
		const bought = shopPromptFinished(press(SILVER_SHOP_IDLE, offer, 0)!, PRODUCT.pouch, true, 1).flow;
		const landed = shopPurchaseArrived(bought, notice("pouch", 310), 2);
		expect([landed.toast, landed.flow.pending, landed.flow.added]).toEqual([true, undefined, undefined]);
		expect(landed.report?.step).toBe("settled");
		expect(topUpReadyShown(landed.flow, ARCHER, 1, true, 2)).toBe(false);
		// the same with the flag given as false
		expect(shopPurchaseArrived(bought, notice("pouch", 310), 2, false).toast).toBe(true);
	});

	it("the panel open when a top-up lands: its card shows `+N Silver` as for a card's purchase", () => {
		const offer = archerDetail(fake("160")).topUp!;
		const prompted = press(shopOpen(SILVER_SHOP_IDLE, "armory"), offer, 0)!;
		const landed = shopPurchaseArrived(prompted, notice("pouch", 310), 1);
		expect([landed.toast, landed.flow.added?.packId, landed.flow.added?.silver]).toEqual([false, "pouch", 150]);
	});

	it("an unrelated grant (another session's) while a top-up waits: a toast, the top-up still pending", () => {
		const offer = archerDetail(fake("160")).topUp!;
		const prompted = press(SILVER_SHOP_IDLE, offer, 0)!;
		const other = shopPurchaseArrived(prompted, notice("hoard", 2660), 1, true);
		expect([other.toast, other.report, other.flow.pending?.packId]).toEqual([true, undefined, "pouch"]);
	});

	it("past the largest pack: a Hoard with `Still 2500 to go`, then the next press offers a Hoard again", () => {
		const tier8 = ARMORY_TIERS[7];
		const target = { itemId: "test.tier8", level: 1, from: "armoryItem" } as const;
		const first = topUpOffer(tier8, target)!;
		expect([first.packId, first.covers, first.stillShort]).toEqual(["hoard", false, 2500]);
		const b = topUpButton(first, prices(), SILVER_SHOP_IDLE, 0, true);
		expect(s(b.noteKey, b.noteVars)).toBe("Still 2500 to go");
		const landed = shopPurchaseArrived(press(SILVER_SHOP_IDLE, first, 0)!, notice("hoard", 2500), 1, true);
		expect(landed.toast).toBe(false);
		// still short: no `hold to buy` (not buyable), the next offer by press only
		expect(topUpReadyShown(landed.flow, target.itemId, 1, false, 1)).toBe(false);
		const second = topUpOffer(tier8 - 2500, target)!;
		expect([second.packId, second.covers, second.leftover]).toEqual(["hoard", true, 0]);
		const again = topUpButton(second, prices(), landed.flow, 1, true);
		expect([again.state, again.pressable, s(again.noteKey, again.noteVars)]).toEqual(["ready", true, "Covers it"]);
	});
});

describe("top-up button (TU3)", () => {
	const offer = topUpOffer(140, { itemId: ARCHER, level: 1, from: "armoryItem" })!;

	it("ready: `Get 150 Silver`, the price beside it (with or without Roblox's icon), the covers line", () => {
		const icon = topUpButton(offer, prices(), SILVER_SHOP_IDLE, 0, true);
		expect([icon.state, icon.pressable, icon.robuxIcon]).toEqual(["ready", true, true]);
		expect([s(icon.labelKey, icon.labelVars), icon.priceKey, s(icon.priceKey!, icon.priceVars)]).toEqual([
			"Get 150 Silver",
			SILVER_SHOP_KEYS.priceIcon,
			"20",
		]);
		expect(s(icon.noteKey, icon.noteVars)).toBe("Covers it, 10 Silver left over");
		const words = topUpButton(offer, prices(), SILVER_SHOP_IDLE, 0, false);
		expect([words.robuxIcon, s(words.priceKey!, words.priceVars)]).toEqual([false, "20 Robux"]);
	});

	it("the price loading or failed: `...` / `Unavailable`, never pressable, never another pack (OC5)", () => {
		const loading = topUpButton(offer, new Map(), SILVER_SHOP_IDLE, 0, true);
		expect([loading.state, loading.pressable, loading.priceKey, s(loading.labelKey, loading.labelVars)]).toEqual([
			"loading",
			false,
			SILVER_SHOP_KEYS.loading,
			"Get 150 Silver",
		]);
		const m = prices();
		m.set("pouch", PRICE_LOADING);
		expect(topUpButton(offer, m, SILVER_SHOP_IDLE, 0, true).state).toBe("loading");
		m.set("pouch", PRICE_FAILED);
		const failed = topUpButton(offer, m, SILVER_SHOP_IDLE, 0, true);
		expect([failed.state, failed.pressable, failed.priceKey, failed.robuxIcon]).toEqual([
			"unavailable",
			false,
			SILVER_SHOP_KEYS.unavailable,
			false,
		]);
	});

	it("busy while an Armory buy is in flight", () => {
		const b = topUpButton(offer, prices(), SILVER_SHOP_IDLE, 0, true, true);
		expect([b.state, b.pressable, s(b.priceKey!, b.priceVars)]).toEqual(["busy", false, "20"]);
	});

	it("its own purchase: `Adding Silver...`, then `Your Silver is on its way` after pendingNoticeSec", () => {
		const prompted = press(SILVER_SHOP_IDLE, offer, 0)!;
		const adding = topUpButton(offer, prices(), prompted, 0, true);
		expect([adding.state, adding.pressable, adding.labelKey, adding.priceKey]).toEqual([
			"adding",
			false,
			SILVER_SHOP_KEYS.adding,
			undefined,
		]);
		expect(s(adding.noteKey, adding.noteVars)).toBe("Covers it, 10 Silver left over");
		const bought = shopPromptFinished(prompted, PRODUCT.pouch, true, 1).flow;
		const wait = SILVER_SHOP.pendingNoticeSec;
		expect(topUpButton(offer, prices(), bought, 1 + wait - 0.1, true).state).toBe("adding");
		const late = topUpButton(offer, prices(), bought, 1 + wait, true);
		expect([late.state, late.pressable, late.noteKey]).toEqual(["onItsWay", false, SILVER_SHOP_KEYS.onItsWay]);
	});

	it("the exact cover reads `Covers it`", () => {
		const exact = topUpOffer(450, { itemId: ARCHER, level: 1, from: "armoryItem" })!;
		const b = topUpButton(exact, prices(), SILVER_SHOP_IDLE, 0, true);
		expect([s(b.labelKey, b.labelVars), s(b.noteKey, b.noteVars), s(b.priceKey!, b.priceVars)]).toEqual([
			"Get 450 Silver",
			"Covers it",
			"55",
		]);
	});
});
