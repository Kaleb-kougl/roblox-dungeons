// docs/REWARDED_ADS.md RV5: which offer a death gets (the Robux offer keeps its gates, the ad has none of them), the
// ad-only stat, and the panel's ad button and disclosure.
import { describe, expect, it } from "@rbxts/jest-globals";
import { CONTINUE_KEYS } from "shared/theme";
import { PLACEHOLDER_MANIFEST } from "shared/theme/packs/placeholder";
import {
	CONTINUE_VIEW,
	NO_CONTINUE_AD,
	adOnlyContinueStat,
	continueOfferEligible,
	continueOfferKind,
	continuePanelView,
	continueStat,
	continueStatPercent,
	type ContinueAdFacts,
	type ContinueOfferInput,
	type RunBaseline,
} from "shared/view/hud";

const KNOWN: RunBaseline = { kind: "known", board: "solo", score: 20000, floor: 9 };
const NONE: RunBaseline = { kind: "none", board: "solo", score: 0, floor: 0 };

const FULL: ContinueOfferInput = {
	stat: continueStat(KNOWN, 16399, 7),
	settingOn: true,
	rankedSolo: true,
	continuesLeft: 1,
	walletLoaded: true,
	saved: 0,
	price: 15,
	runsPaid: CONTINUE_VIEW.newAccountRuns,
	forced: false,
};

/** FULL with some fields replaced; a key listed in `drop` is absent (a spread cannot set a key to undefined in Luau). */
function input(over: Partial<ContinueOfferInput>, drop: Array<"stat" | "price"> = []): ContinueOfferInput {
	return {
		settingOn: true,
		rankedSolo: true,
		continuesLeft: 1,
		walletLoaded: true,
		saved: 0,
		runsPaid: CONTINUE_VIEW.newAccountRuns,
		forced: false,
		stat: drop.includes("stat") ? undefined : FULL.stat,
		price: drop.includes("price") ? undefined : FULL.price,
		...over,
	};
}

describe("continueOfferKind", () => {
	it("full exactly where the Robux offer was, with ads on or off", () => {
		expect([continueOfferKind(FULL, false), continueOfferKind(FULL, true)]).toEqual(["full", "full"]);
		const saved = input({ saved: 1 }, ["price"]);
		expect([continueOfferEligible(saved), continueOfferKind(saved, true)]).toEqual([true, "full"]);
	});

	it("without ads, every other death has no offer, as before", () => {
		const cases = [input({}, ["stat"]), input({ runsPaid: 0 }), input({}, ["price"]), input({ settingOn: false })];
		for (let i = 0; i < cases.size(); i++) expect([i, continueOfferKind(cases[i], false)]).toEqual([i, "none"]);
	});

	it("with ads: no stat, a new account or no price are ad-only", () => {
		const cases = [
			input({}, ["stat"]),
			input({ runsPaid: 0 }),
			input({}, ["price"]),
			input({ runsPaid: 0 }, ["stat", "price"]),
		];
		for (let i = 0; i < cases.size(); i++) expect([i, continueOfferKind(cases[i], true)]).toEqual([i, "adOnly"]);
	});

	it("with ads, still nothing: the switch off, not a ranked solo run, no continue left, no wallet", () => {
		const cases = [
			input({ settingOn: false }, ["stat"]),
			input({ rankedSolo: false }, ["stat"]),
			input({ continuesLeft: 0 }, ["stat"]),
			input({ walletLoaded: false }, ["stat"]),
		];
		for (let i = 0; i < cases.size(); i++) expect([i, continueOfferKind(cases[i], true)]).toEqual([i, "none"]);
	});

	it("a saved continue is never topped up by an ad: past the gates it is the full offer, otherwise none", () => {
		expect(continueOfferKind(input({ saved: 1 }), true)).toBe("full");
		expect(continueOfferKind(input({ saved: 1 }, ["stat"]), true)).toBe("none");
		expect(continueOfferKind(input({ saved: 1, runsPaid: 0 }), true)).toBe("none");
	});
});

describe("adOnlyContinueStat", () => {
	it("the gated stat where there is one", () => {
		expect(adOnlyContinueStat(KNOWN, 16399, 7)).toEqual(continueStat(KNOWN, 16399, 7));
		expect(adOnlyContinueStat(KNOWN, 23120, 7)).toEqual(continueStat(KNOWN, 23120, 7));
	});

	it("under half the best: the same floored percent and gap", () => {
		expect(continueStat(KNOWN, 6199, 2)).toBeUndefined();
		expect(adOnlyContinueStat(KNOWN, 6199, 2)).toEqual({
			kind: "chasing",
			score: 6199,
			floor: 2,
			percent: 30,
			gap: 13801,
			fill: 6199 / 20000,
			deepestNext: false,
		});
		expect(adOnlyContinueStat(KNOWN, 0, 9)?.deepestNext).toBe(true);
	});

	it("no best yet: the first-record line on any floor", () => {
		expect(adOnlyContinueStat(NONE, 40, 1)).toEqual({
			kind: "first",
			score: 40,
			floor: 1,
			fill: 0,
			deepestNext: false,
		});
	});

	it("a best that is not known makes no claim: kind none, no percent", () => {
		const none = { kind: "none", score: 500, floor: 2, fill: 0, deepestNext: false };
		expect(adOnlyContinueStat(undefined, 500, 2)).toEqual(none);
		expect(adOnlyContinueStat({ kind: "unknown", board: "solo" }, 500, 2)).toEqual(none);
		expect(adOnlyContinueStat({ kind: "unranked" }, 500, 2)).toEqual(none);
		expect(adOnlyContinueStat({ ...KNOWN, daily: true }, 500, 2)).toEqual(none);
		expect(continueStatPercent(adOnlyContinueStat(undefined, 500, 2))).toBeUndefined();
	});
});

describe("the panel's ad button", () => {
	const stat = continueStat(KNOWN, 16399, 7)!;
	const ad = (over: Partial<ContinueAdFacts>): ContinueAdFacts => ({ ...NO_CONTINUE_AD, ...over });
	const view = (saved: number, armed: boolean, working: boolean, facts: ContinueAdFacts) =>
		continuePanelView(stat, saved, 15, false, armed, working, facts);

	it("no ad: the panel as before ads", () => {
		const v = continuePanelView(stat, 0, 15, false, true, false);
		expect([v.buyShown, v.ad, v.adHint, v.pressable]).toEqual([true, undefined, false, true]);
	});

	it("a ready ad: Watch an ad beside Continue, with the disclosure", () => {
		const v = view(0, true, false, ad({ ready: true }));
		expect([v.buyShown, v.ad, v.adHint]).toEqual([true, { key: CONTINUE_KEYS.ad, pressable: true }, true]);
		const unarmed = view(0, false, false, ad({ ready: true }));
		expect([unarmed.ad?.pressable, unarmed.adHint]).toEqual([false, true]);
	});

	it("an ad-only offer has no Continue button", () => {
		const v = view(0, true, false, ad({ adOnly: true, ready: true }));
		expect([v.buyShown, v.ad?.pressable]).toEqual([false, true]);
	});

	it("while the ad is up nothing is pressable and the disclosure is gone", () => {
		const v = view(0, true, false, ad({ spent: true, watching: true }));
		expect([v.pressable, v.ad, v.adHint]).toEqual([false, { key: CONTINUE_KEYS.ad, pressable: false }, false]);
	});

	it("a spent ad reads No ad right now and does nothing; Continue works again", () => {
		const v = view(0, true, false, ad({ spent: true }));
		expect([v.pressable, v.ad, v.adHint]).toEqual([true, { key: CONTINUE_KEYS.adNone, pressable: false }, false]);
	});

	it("a watched ad on its way: Getting you up, nothing pressable", () => {
		const v = view(0, true, true, ad({ spent: true }));
		expect([v.working, v.pressable, v.ad?.pressable, v.adHint]).toEqual([true, false, false, false]);
	});

	it("a saved continue: Use saved continue and no ad button, even on an ad-only offer", () => {
		const v = view(1, true, false, ad({ adOnly: true, ready: true }));
		expect([v.buyShown, v.button.key, v.ad, v.adHint]).toEqual([true, CONTINUE_KEYS.useSaved, undefined, false]);
	});

	it("a stat of kind none draws no stat row and no bar", () => {
		const v = continuePanelView(
			adOnlyContinueStat(undefined, 500, 2),
			0,
			undefined,
			false,
			true,
			false,
			ad({ adOnly: true, ready: true }),
		);
		expect([v.stat, v.fill, v.run.vars]).toEqual([undefined, undefined, { floor: 2, score: 500 }]);
	});

	it("the strings", () => {
		const s = PLACEHOLDER_MANIFEST.strings;
		expect([s[CONTINUE_KEYS.ad], s[CONTINUE_KEYS.adHint], s[CONTINUE_KEYS.adNone]]).toEqual([
			"Watch an ad",
			"Watch a short ad to continue this run",
			"No ad right now",
		]);
	});
});
