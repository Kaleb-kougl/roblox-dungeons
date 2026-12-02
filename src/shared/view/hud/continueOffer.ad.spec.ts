// docs/REWARDED_ADS.md RV5: which offer a death gets (the full offer on every death of a run that can continue; an
// ad-only one where no continue can be bought), and the panel's ad button and disclosure.
import { describe, expect, it } from "@rbxts/jest-globals";
import { CONTINUE_KEYS } from "shared/theme";
import { PLACEHOLDER_MANIFEST } from "shared/theme/packs/placeholder";
import {
	NO_CONTINUE_AD,
	continueOfferEligible,
	continueOfferKind,
	continuePanelView,
	continueStat,
	type ContinueAdFacts,
	type ContinueOfferInput,
	type RunBaseline,
} from "shared/view/hud";

const KNOWN: RunBaseline = { kind: "known", board: "solo", score: 20000, floor: 9 };

const FULL: ContinueOfferInput = {
	settingOn: true,
	rankedSolo: true,
	continuesLeft: 1,
	walletLoaded: true,
	saved: 0,
	price: 15,
};

/** FULL with some fields replaced and no price (a spread cannot set a key to undefined in Luau). */
function noPrice(over: Partial<ContinueOfferInput> = {}): ContinueOfferInput {
	return {
		settingOn: true,
		rankedSolo: true,
		continuesLeft: 1,
		walletLoaded: true,
		saved: 0,
		price: undefined,
		...over,
	};
}

describe("continueOfferKind", () => {
	it("full on every death of a run that can continue, with ads on or off", () => {
		expect([continueOfferKind(FULL, false), continueOfferKind(FULL, true)]).toEqual(["full", "full"]);
		const saved = noPrice({ saved: 1 });
		expect([continueOfferEligible(saved), continueOfferKind(saved, false)]).toEqual([true, "full"]);
	});

	it("no price and none saved: ad-only with ads, nothing without", () => {
		expect([continueOfferKind(noPrice(), true), continueOfferKind(noPrice(), false)]).toEqual(["adOnly", "none"]);
	});

	it("never: the switch off, not a ranked solo run, no continue left, no wallet", () => {
		const cases: Array<Partial<ContinueOfferInput>> = [
			{ settingOn: false },
			{ rankedSolo: false },
			{ continuesLeft: 0 },
			{ walletLoaded: false },
		];
		for (const c of cases) {
			expect([c, continueOfferKind({ ...FULL, ...c }, true)]).toEqual([c, "none"]);
			expect([c, continueOfferKind(noPrice(c), true)]).toEqual([c, "none"]);
			expect([c, continueOfferKind(noPrice({ ...c, saved: 1 }), true)]).toEqual([c, "none"]);
		}
	});
});

describe("the panel's ad button", () => {
	const stat = continueStat(KNOWN, 16399, 7);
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
			continueStat(undefined, 500, 2),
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
