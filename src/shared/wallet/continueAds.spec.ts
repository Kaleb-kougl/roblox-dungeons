// docs/REWARDED_ADS.md RV1 / RV2 / RV4 / RV7: an ad's reward is a receipt for the continue's product marked AdReward;
// it saves one continue like a purchase. The status fields, the Studio fake, the request's pure checks, the events.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	AD_SHOW_COMPLETED,
	AD_SHOW_ERROR,
	CONTINUE_ADS,
	CONTINUE_AD_FAKE_PURCHASE_PREFIX,
	CONTINUE_AD_REFUSALS,
	CONTINUE_AD_RESULTS,
	CONTINUE_GRANTED_AD_STEP,
	CONTINUE_GRANTED_STEP,
	CONTINUE_STEPS,
	PURCHASE_CURRENCIES,
	PURCHASE_KINDS,
	PURCHASE_KIND_CONTINUE,
	ROBLOX_DUNGEONS_GAME_ID,
	SILVER_PRODUCTS,
	WALLET_ANALYTICS_EVENT,
	adShowResultName,
	applyContinuePurchase,
	continueAdEvent,
	continueAdFieldValues,
	continueAdPlacementFor,
	continueAdProblem,
	continueAdStatusFields,
	continueAuditRecord,
	continueGrantedEvent,
	continuePurchaseEvent,
	fakeAdReceipt,
	emptyWalletDoc,
	parseFakeAd,
	purchaseFieldValues,
	readSilverReceipt,
	receiptRoute,
	savedContinues,
	walletBalance,
	type ContinueAdRequestState,
	type ContinueProductTable,
} from "shared/wallet";

const GAME = ROBLOX_DUNGEONS_GAME_ID;
const CONTINUE: ContinueProductTable = new Map([[GAME, 4242]]);
const NO_PRODUCTS: ContinueProductTable = new Map();

function info(channel: unknown, purchaseId = "ad-1"): Record<string, unknown> {
	return { PurchaseId: purchaseId, PlayerId: 7, ProductId: 4242, CurrencySpent: 0, ProductPurchaseChannel: channel };
}

describe("an ad's receipt", () => {
	it("AdReward is read as the ad channel; any other channel, or none, is a purchase", () => {
		expect(readSilverReceipt(info("AdReward"))?.channel).toBe("ad");
		expect(readSilverReceipt(info("InExperience"))?.channel).toBeUndefined();
		expect(readSilverReceipt(info(undefined))?.channel).toBeUndefined();
		expect(readSilverReceipt(info(3))?.channel).toBeUndefined();
	});

	it("routes to the continue and saves exactly one, once per PurchaseId, without touching Silver", () => {
		const route = receiptRoute(info("AdReward"), GAME, false, CONTINUE);
		expect(route.kind).toBe("continue");
		if (route.kind !== "continue") return;
		expect(route.receipt.channel).toBe("ad");
		const doc = emptyWalletDoc();
		const first = applyContinuePurchase(doc, route.receipt);
		expect(first.ok).toBe(true);
		if (!first.ok) return;
		expect([savedContinues(first.doc), walletBalance(first.doc)]).toEqual([1, walletBalance(doc)]);
		const again = applyContinuePurchase(first.doc, route.receipt);
		expect([again.ok, again.ok ? "" : again.reason]).toEqual([false, "duplicate"]);
	});

	it("a pack's receipt is the pack's whatever its channel", () => {
		const pouch = SILVER_PRODUCTS.get(GAME)!.get("pouch")!;
		const route = receiptRoute({ ...info("AdReward"), ProductId: pouch }, GAME, false, CONTINUE);
		expect(route.kind).toBe("grant");
	});

	it("the audit entry says ad and never a Robux amount; a purchase's is as before", () => {
		const ad = readSilverReceipt(info("AdReward"))!;
		expect(continueAuditRecord(ad, 1, 99)).toEqual({
			userId: 7,
			productId: 4242,
			item: "continue",
			saved: 1,
			channel: "ad",
			at: 99,
		});
		const bought = readSilverReceipt({ ...info(undefined), CurrencySpent: 15 })!;
		expect(continueAuditRecord(bought, 1, 99)).toEqual({
			userId: 7,
			productId: 4242,
			item: "continue",
			saved: 1,
			robux: 15,
			at: 99,
		});
	});
});

describe("continueAdStatusFields", () => {
	it("on for Roblox Dungeons: the switch is on and the universe sells the continue", () => {
		expect(CONTINUE_ADS.enabled).toBe(true);
		expect(continueAdStatusFields(GAME, undefined)).toEqual({ continueAds: true });
		expect(continueAdStatusFields(GAME + 1, undefined)).toEqual({ continueAds: false });
	});

	it("on only where enabled and the universe sells the continue; the placement rides along", () => {
		expect(continueAdStatusFields(GAME, undefined, true, CONTINUE)).toEqual({ continueAds: true });
		expect(continueAdStatusFields(GAME, undefined, true, NO_PRODUCTS)).toEqual({ continueAds: false });
		expect(continueAdStatusFields(GAME + 1, undefined, true, CONTINUE)).toEqual({ continueAds: false });
		expect(continueAdStatusFields(GAME, undefined, false, CONTINUE)).toEqual({ continueAds: false });
		const placements = new Map([[GAME, 55]]);
		expect(continueAdStatusFields(GAME, undefined, true, CONTINUE, placements)).toEqual({
			continueAds: true,
			continueAdPlacement: 55,
		});
		expect(continueAdPlacementFor(GAME + 1, placements)).toBeUndefined();
	});

	it("Studio's fake decides alone", () => {
		expect(continueAdStatusFields(GAME, { on: false }, true, CONTINUE)).toEqual({ continueAds: false });
		expect(continueAdStatusFields(GAME, { on: true, fill: false }, false, NO_PRODUCTS)).toEqual({
			continueAds: true,
			continueAdFake: "noFill",
		});
		expect(
			continueAdStatusFields(GAME, { on: true, fill: true, mode: "ok", seconds: 3 }, false, NO_PRODUCTS),
		).toEqual({ continueAds: true, continueAdFake: "fill" });
	});
});

describe("parseFakeAd", () => {
	it("off, noFill, ok and fail with optional seconds", () => {
		expect(parseFakeAd("off")).toEqual({ on: false });
		expect(parseFakeAd(" NoFill ")).toEqual({ on: true, fill: false });
		expect(parseFakeAd("ok")).toEqual({ on: true, fill: true, mode: "ok", seconds: CONTINUE_ADS.fakeSeconds });
		expect(parseFakeAd("ok 5")).toEqual({ on: true, fill: true, mode: "ok", seconds: 5 });
		expect(parseFakeAd("FAIL 2")).toEqual({ on: true, fill: true, mode: "fail", seconds: 2 });
		expect(parseFakeAd("ok 100000")).toEqual({
			on: true,
			fill: true,
			mode: "ok",
			seconds: CONTINUE_ADS.watchTimeoutSec,
		});
	});

	it("anything else is no fake", () => {
		for (const bad of ["", "yes", "ok x", "3", "ok -1"]) expect([bad, parseFakeAd(bad)]).toEqual([bad, undefined]);
		expect(parseFakeAd(3)).toBeUndefined();
		expect(parseFakeAd(undefined)).toBeUndefined();
	});

	it("the fake receipt is an ad's, with an id no Roblox purchase has", () => {
		const r = fakeAdReceipt(7, "abcd", 2)!;
		expect([r.channel, r.playerId, r.robuxSpent]).toEqual(["ad", 7, undefined]);
		expect(r.purchaseId.sub(1, CONTINUE_AD_FAKE_PURCHASE_PREFIX.size())).toBe(CONTINUE_AD_FAKE_PURCHASE_PREFIX);
		expect(fakeAdReceipt(7, string.rep("x", 200), 2)).toBeUndefined();
	});
});

describe("continueAdProblem", () => {
	const good: ContinueAdRequestState = { adsOn: true, runProblem: undefined, showing: false, saved: 0 };

	it("ads on, a run that can continue, nothing showing, nothing saved: an ad may show", () => {
		expect(continueAdProblem(good)).toBeUndefined();
	});

	it("each refusal, in order", () => {
		expect(continueAdProblem({ ...good, adsOn: false, runProblem: "maxed", showing: true, saved: 1 })).toBe(
			"ads_off",
		);
		expect(continueAdProblem({ ...good, runProblem: "unknown_run", showing: true, saved: 1 })).toBe("unknown_run");
		for (const run of ["bad_request", "not_solo", "no_continues", "maxed", "busy"] as const)
			expect(continueAdProblem({ ...good, runProblem: run })).toBe(run);
		expect(continueAdProblem({ ...good, showing: true, saved: 1 })).toBe("showing");
		expect(continueAdProblem({ ...good, saved: 1 })).toBe("has_saved");
	});

	it("a wallet-only run code never leaks out", () => {
		expect(continueAdProblem({ ...good, runProblem: "none_saved" })).toBe("bad_request");
		expect(continueAdProblem({ ...good, runProblem: "failed" })).toBe("bad_request");
	});
});

describe("the ad's telemetry", () => {
	it("a show's result is one of the known names, else Error", () => {
		expect(adShowResultName(AD_SHOW_COMPLETED)).toBe(AD_SHOW_COMPLETED);
		expect(adShowResultName("ShowInterrupted")).toBe("ShowInterrupted");
		expect(adShowResultName("SomethingNew")).toBe(AD_SHOW_ERROR);
		expect(adShowResultName(undefined)).toBe(AD_SHOW_ERROR);
		expect(adShowResultName(4)).toBe(AD_SHOW_ERROR);
	});

	it("ContinueAd: the result and the clamped, rounded seconds", () => {
		expect(continueAdEvent(AD_SHOW_COMPLETED, 14.96)).toEqual({
			kind: "custom",
			name: WALLET_ANALYTICS_EVENT.continueAd,
			value: 15,
			fields: { field01: AD_SHOW_COMPLETED },
		});
		expect(continueAdEvent("has_saved", -1)).toEqual(continueAdEvent("has_saved", 0));
		expect(continueAdEvent("has_saved", 0 / 0)).toEqual(continueAdEvent("has_saved", 0));
		const values = continueAdFieldValues();
		expect(values.size()).toBe(CONTINUE_AD_RESULTS.size() + CONTINUE_AD_REFUSALS.size());
		for (const v of [...CONTINUE_AD_RESULTS, ...CONTINUE_AD_REFUSALS])
			expect([v, values.includes(v)]).toEqual([v, true]);
		expect(new Set(values).size()).toBe(values.size());
	});

	it("a receipt logs granted or grantedAd, and a Purchase paid with robux or ad", () => {
		expect(continueGrantedEvent().fields).toEqual({ field01: CONTINUE_GRANTED_STEP });
		expect(continueGrantedEvent("ad").fields).toEqual({ field01: CONTINUE_GRANTED_AD_STEP });
		expect(CONTINUE_STEPS.includes(CONTINUE_GRANTED_AD_STEP)).toBe(true);
		expect(continuePurchaseEvent().fields).toEqual({
			field01: PURCHASE_KIND_CONTINUE,
			field02: "robux",
			field03: PURCHASE_KIND_CONTINUE,
		});
		expect(continuePurchaseEvent("ad").fields?.field02).toBe("ad");
		const values = purchaseFieldValues();
		expect(PURCHASE_KINDS.includes(PURCHASE_KIND_CONTINUE)).toBe(true);
		expect(PURCHASE_CURRENCIES.includes("ad")).toBe(true);
		expect(values.items.includes(PURCHASE_KIND_CONTINUE)).toBe(true);
	});
});
