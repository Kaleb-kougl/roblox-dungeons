// docs/CONTINUE.md CN6 / CN9: the one receipt route for every developer product, the continue's audit entry, the
// offer's report reader and its events.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	CONTINUE_CLIENT_STEPS,
	CONTINUE_PRODUCTS,
	CONTINUE_NO_PERCENT,
	CONTINUE_STAT_KINDS,
	ROBLOX_DUNGEONS_GAME_ID,
	SILVER_PRODUCTS,
	SILVER_SHOP,
	WALLET_ANALYTICS_EVENT,
	continueAuditRecord,
	continueGrantedEvent,
	continueOfferFieldValues,
	continueOfferReportEvent,
	continuePercentBucket,
	readContinueOfferReport,
	receiptProductIdsFor,
	receiptRoute,
	silverProductIdsFor,
	silverReceiptPlan,
	type ContinueProductTable,
} from "shared/wallet";

const GAME = ROBLOX_DUNGEONS_GAME_ID;
const CONTINUE: ContinueProductTable = new Map([[GAME, 4242]]);
const POUCH = SILVER_PRODUCTS.get(GAME)!.get("pouch")!;

function info(productId: number, purchaseId = "p-1"): Record<string, unknown> {
	return { PurchaseId: purchaseId, PlayerId: 11, ProductId: productId, CurrencySpent: 15, PlaceIdWherePurchased: 9 };
}

describe("receiptProductIdsFor", () => {
	it("the game's universe: the four Silver packs and the continue, no repeats; without a continue table, the packs", () => {
		const ids = receiptProductIdsFor(GAME);
		expect(ids.size()).toBe(silverProductIdsFor(GAME).size() + 1);
		expect(ids.includes(CONTINUE_PRODUCTS.get(GAME)!)).toBe(true);
		for (const id of silverProductIdsFor(GAME)) expect(ids.includes(id)).toBe(true);
		expect(receiptProductIdsFor(GAME, new Map())).toEqual(silverProductIdsFor(GAME));
	});

	it("with the continue's product: the packs' ids and it, sorted, once", () => {
		const ids = receiptProductIdsFor(GAME, CONTINUE);
		expect(ids.size()).toBe(silverProductIdsFor(GAME).size() + 1);
		expect(ids[0]).toBe(4242);
		expect(receiptProductIdsFor(GAME, new Map([[GAME, POUCH]]))).toEqual(silverProductIdsFor(GAME));
		expect(receiptProductIdsFor(5, CONTINUE)).toEqual([]);
		expect(receiptProductIdsFor(5, new Map([[5, 7]]))).toEqual([7]);
	});
});

describe("receiptRoute", () => {
	it("a pack's receipt is the pack's plan, exactly as before", () => {
		expect(receiptRoute(info(POUCH), GAME, false, CONTINUE)).toEqual(silverReceiptPlan(info(POUCH), GAME, false));
		expect(receiptRoute(info(POUCH), GAME, false).kind).toBe("grant");
	});

	it("the continue's receipt saves a continue; without its product entered it is not ours", () => {
		const route = receiptRoute(info(4242), GAME, false, CONTINUE);
		expect(route.kind).toBe("continue");
		expect(route.kind === "continue" && route.receipt).toEqual({
			purchaseId: "p-1",
			playerId: 11,
			productId: 4242,
			robuxSpent: 15,
			placeId: 9,
		});
		const off = receiptRoute(info(4242), GAME, false, new Map());
		expect([off.kind, off.kind === "defer" && off.reason]).toEqual(["defer", "notOurs"]);
		// The game's own table routes its product.
		expect(receiptRoute(info(CONTINUE_PRODUCTS.get(GAME)!), GAME, false).kind).toBe("continue");
	});

	it("closing, junk and a stranger's product defer whatever the product", () => {
		const closing = receiptRoute(info(4242), GAME, true, CONTINUE);
		expect([closing.kind, closing.kind === "defer" && closing.reason]).toEqual(["defer", "closing"]);
		const junk = receiptRoute("nope", GAME, false, CONTINUE);
		expect([junk.kind, junk.kind === "defer" && junk.reason]).toEqual(["defer", "badReceipt"]);
		const other = receiptRoute(info(1), GAME, false, CONTINUE);
		expect([other.kind, other.kind === "defer" && other.reason]).toEqual(["defer", "notOurs"]);
	});

	it("a product entered as both a pack and the continue is the pack's", () => {
		expect(receiptRoute(info(POUCH), GAME, false, new Map([[GAME, POUCH]])).kind).toBe("grant");
	});
});

describe("continueAuditRecord", () => {
	it("who, which product, the saved count, the Robux and place when the receipt has them", () => {
		expect(
			continueAuditRecord({ purchaseId: "p", playerId: 11, productId: 4242, robuxSpent: 15, placeId: 9 }, 2, 77),
		).toEqual({ userId: 11, productId: 4242, item: "continue", saved: 2, robux: 15, placeId: 9, at: 77 });
		expect(continueAuditRecord({ purchaseId: "p", playerId: 11, productId: 4242 }, 1, 77)).toEqual({
			userId: 11,
			productId: 4242,
			item: "continue",
			saved: 1,
			at: 77,
		});
	});
});

describe("the offer's telemetry", () => {
	it("percent buckets: tens below the best, p100 at or past it, none without a best", () => {
		expect([0, 9.9, 50, 82, 99.9, 100, 340].map((p) => continuePercentBucket(p))).toEqual([
			"p0",
			"p0",
			"p50",
			"p80",
			"p90",
			"p100",
			"p100",
		]);
		expect(continuePercentBucket(undefined)).toBe(CONTINUE_NO_PERCENT);
		expect(continueOfferFieldValues().percents.size()).toBe(12);
	});

	it("a report is re-read whole or refused; seconds are clamped and rounded", () => {
		expect(readContinueOfferReport({ step: "shown", stat: "chasing", percent: 82.4, seconds: 0.84 })).toEqual({
			step: "shown",
			stat: "chasing",
			percent: 82.4,
			seconds: 0.8,
		});
		expect(readContinueOfferReport({ step: "bought", stat: "first", seconds: 1e9 })?.seconds).toBe(
			SILVER_SHOP.maxReportSeconds,
		);
		for (const bad of [
			undefined,
			"x",
			{ step: "granted", stat: "chasing", seconds: 1 },
			{ step: "shown", stat: "nope", seconds: 1 },
			{ step: "shown", stat: "chasing" },
			{ step: "shown", stat: "chasing", seconds: -1 },
			{ step: "shown", stat: "chasing", seconds: 1, percent: -5 },
			{ step: "shown", stat: "chasing", seconds: 0 / 0 },
		]) {
			expect(readContinueOfferReport(bad)).toBeUndefined();
		}
	});

	it("the events carry only catalogue values", () => {
		const values = continueOfferFieldValues();
		for (const step of CONTINUE_CLIENT_STEPS) {
			for (const stat of CONTINUE_STAT_KINDS) {
				const e = continueOfferReportEvent({
					step,
					stat,
					percent: stat === "first" ? undefined : 73,
					seconds: 2,
				});
				expect(e.kind === "custom" && e.name).toBe(WALLET_ANALYTICS_EVENT.continueOffer);
				const f = (e as { fields: { field01: string; field02: string; field03: string } }).fields;
				expect(values.steps.includes(f.field01)).toBe(true);
				expect(values.stats.includes(f.field02)).toBe(true);
				expect(values.percents.includes(f.field03)).toBe(true);
			}
		}
		const g = continueGrantedEvent() as { fields: { field01: string }; value: number };
		expect([values.steps.includes(g.fields.field01), g.value]).toEqual([true, 1]);
	});
});
