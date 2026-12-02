// docs/CONTINUE.md CN7: the continue offer's stat is honest (a floored percent, never without a known best), the
// offer's gates (every death of a run that can continue, docs/REWARDED_ADS.md RVD9), and what the panel shows.
import { describe, expect, it } from "@rbxts/jest-globals";
import { CONTINUE_KEYS, CONTINUE_STRING_KEYS, REQUIRED_STRING_KEYS } from "shared/theme";
import { ThemePack } from "shared/theme/pack";
import { THEME_PACKS } from "shared/theme/packs";
import { PLACEHOLDER_MANIFEST } from "shared/theme/packs/placeholder";
import { runOf } from "shared/theme/testing";
import { sortedKeys } from "shared/theme/util";
import {
	NEW_BEST,
	continueOfferEligible,
	continuePanelView,
	continueStat,
	continueStatPercent,
	type ContinueOfferInput,
	type RunBaseline,
} from "shared/view/hud";

const KNOWN: RunBaseline = { kind: "known", board: "solo", score: 20000, floor: 9 };

describe("continueStat", () => {
	const NO_STAT = { kind: "none", score: 5000, floor: 5, fill: 0, deepestNext: false };

	it("a best that is not known makes no claim: kind none, and never a percent on a Daily", () => {
		expect(continueStat(undefined, 5000, 5)).toEqual(NO_STAT);
		expect(continueStat({ kind: "unranked" }, 5000, 5)).toEqual(NO_STAT);
		expect(continueStat({ kind: "unknown", board: "solo" }, 5000, 5)).toEqual(NO_STAT);
		expect(continueStat({ ...KNOWN, daily: true }, 5000, 5)).toEqual(NO_STAT);
		expect(continueStatPercent(continueStat(undefined, 5000, 5))).toBeUndefined();
	});

	it("below the best: a floored percent and the gap, however far below (docs/REWARDED_ADS.md RVD9)", () => {
		expect(continueStat(KNOWN, 16399, 7)).toEqual({
			kind: "chasing",
			score: 16399,
			floor: 7,
			percent: 81,
			gap: 3601,
			fill: 16399 / 20000,
			deepestNext: false,
		});
		expect(continueStat(KNOWN, 19999, 7).percent).toBe(99); // never rounded up to 100
		expect(continueStat(KNOWN, 6199, 2)).toEqual({
			kind: "chasing",
			score: 6199,
			floor: 2,
			percent: 30,
			gap: 13801,
			fill: 6199 / 20000,
			deepestNext: false,
		});
		const zero = continueStat(KNOWN, 0, 1);
		expect([zero.kind, zero.percent, zero.gap, zero.fill]).toEqual(["chasing", 0, 20000, 0]);
	});

	it("within reach of the best: the same line, the reach kind (the score panel's rule)", () => {
		const edge = 20000 - 20000 * NEW_BEST.reachFraction;
		expect(continueStat(KNOWN, edge, 7).kind).toBe("reach");
		expect(continueStat(KNOWN, edge - 1, 7).kind).toBe("chasing");
		const equal = continueStat(KNOWN, 20000, 7);
		expect([equal.kind, equal.percent, equal.gap, equal.fill]).toEqual(["reach", 100, 0, 1]);
	});

	it("past the best: the margin, a full bar", () => {
		expect(continueStat(KNOWN, 23120, 10)).toEqual({
			kind: "passed",
			score: 23120,
			floor: 10,
			margin: 3120,
			percent: 100,
			fill: 1,
			deepestNext: false,
		});
	});

	it("the deepest floor's second line: only on the record floor itself", () => {
		expect(continueStat(KNOWN, 15000, 9).deepestNext).toBe(true);
		expect(continueStat(KNOWN, 15000, 8).deepestNext).toBe(false);
		expect(continueStat(KNOWN, 25000, 9).deepestNext).toBe(true);
		expect(continueStat({ ...KNOWN, floor: 0 }, 15000, 0).deepestNext).toBe(false);
	});

	it("no best yet: a first-record line on any floor", () => {
		const none: RunBaseline = { kind: "none", board: "solo", score: 0, floor: 0 };
		expect(continueStat(none, 40, 1)).toEqual({ kind: "first", score: 40, floor: 1, fill: 0, deepestNext: false });
		expect(continueStatPercent(continueStat(none, 40, 1))).toBeUndefined();
		expect(continueStatPercent(continueStat(KNOWN, 16399, 7))).toBe(81);
		expect(continueStatPercent(continueStat(KNOWN, 23120, 7))).toBe(100);
	});
});

describe("continueOfferEligible", () => {
	const good: ContinueOfferInput = {
		settingOn: true,
		rankedSolo: true,
		continuesLeft: 1,
		walletLoaded: true,
		saved: 0,
		price: 15,
	};

	it("a ranked solo death with a continue left and a known price: offered, whatever the score or the account", () => {
		expect(continueOfferEligible(good)).toBe(true);
	});

	it("each gate", () => {
		const off: Array<Partial<ContinueOfferInput>> = [
			{ settingOn: false },
			{ rankedSolo: false },
			{ continuesLeft: 0 },
			{ walletLoaded: false },
		];
		for (const change of off) expect(continueOfferEligible({ ...good, ...change })).toBe(false);
		// Written out: a spread cannot clear a field in Luau.
		const noPrice: ContinueOfferInput = { ...good, price: undefined };
		expect(continueOfferEligible(noPrice)).toBe(false);
	});

	it("a saved continue needs no price, and still every other gate", () => {
		const saved: ContinueOfferInput = { ...good, price: undefined, saved: 1 };
		expect(continueOfferEligible(saved)).toBe(true);
		expect(continueOfferEligible({ ...saved, settingOn: false })).toBe(false);
		expect(continueOfferEligible({ ...saved, walletLoaded: false })).toBe(false);
		expect(continueOfferEligible({ ...saved, continuesLeft: 0 })).toBe(false);
	});
});

describe("the panel and its strings", () => {
	const pack = new ThemePack(PLACEHOLDER_MANIFEST, { warn: () => {} });
	const text = (l: { key: string; vars: { readonly [name: string]: number } }) => pack.str(l.key, l.vars);

	it("the strings are a run of REQUIRED_STRING_KEYS, in every bundled pack", () => {
		// 14 before the rewarded video ad's three (docs/REWARDED_ADS.md RV5).
		expect(CONTINUE_STRING_KEYS.size()).toBe(17);
		expect(runOf(REQUIRED_STRING_KEYS, CONTINUE_STRING_KEYS)).toEqual([...CONTINUE_STRING_KEYS]);
		for (const p of sortedKeys(THEME_PACKS))
			for (const key of CONTINUE_STRING_KEYS)
				expect([p, key, typeIs(THEME_PACKS[p].strings[key], "string")]).toEqual([p, key, true]);
	});

	it("below the best, no saved continue, Roblox's price", () => {
		const v = continuePanelView(continueStat(KNOWN, 16399, 7), 0, 15, false, true, false);
		expect(text(v.run)).toBe("Floor 7 · 16399");
		expect(text(v.stat!)).toBe("81% of your best · 3601 to go");
		expect(text(v.button)).toBe("Continue · 15 Robux");
		expect([v.stat!.color, v.barColor, v.fill, v.deepest, v.pressable, v.working, v.robuxIcon]).toEqual([
			"uiText",
			"uiText",
			16399 / 20000,
			false,
			true,
			false,
			false,
		]);
		const icon = continuePanelView(continueStat(KNOWN, 16399, 7), 0, 15, true, true, false);
		expect([text(icon.button), icon.robuxIcon]).toEqual(["Continue · 15", true]);
	});

	it("within reach in ember, past the best in gold, a first record without a bar", () => {
		const reach = continuePanelView(continueStat(KNOWN, 19000, 9), 0, 15, false, true, false);
		expect([reach.stat!.color, reach.barColor, reach.deepest]).toEqual(["ember", "ember", true]);
		const passed = continuePanelView(continueStat(KNOWN, 23120, 10), 0, 15, false, true, false);
		expect([text(passed.stat!), passed.stat!.color, passed.fill]).toEqual([
			"NEW BEST +3120 · keep it going",
			"newBest",
			1,
		]);
		const first = continuePanelView(
			continueStat({ kind: "none", board: "solo", score: 0, floor: 0 }, 900, 3),
			0,
			15,
			false,
			true,
			false,
		);
		expect([text(first.stat!), first.fill]).toEqual(["Floor 3 · your first record", undefined]);
	});

	it("a saved continue has no price; unarmed or working, a press does nothing", () => {
		const saved = continuePanelView(continueStat(KNOWN, 16399, 7), 1, 15, true, true, false);
		expect([text(saved.button), saved.robuxIcon]).toEqual(["Use saved continue", false]);
		const noPrice = continuePanelView(continueStat(KNOWN, 16399, 7), 0, undefined, true, true, false);
		expect(text(noPrice.button)).toBe("Continue");
		expect(continuePanelView(continueStat(KNOWN, 16399, 7), 0, 15, false, false, false).pressable).toBe(false);
		const working = continuePanelView(continueStat(KNOWN, 16399, 7), 0, 15, false, true, true);
		expect([working.pressable, working.working]).toEqual([false, true]);
		expect(pack.str(CONTINUE_KEYS.working)).toBe("Getting you up...");
		expect(pack.str(CONTINUE_KEYS.saved)).toBe("Your continue is saved for next time");
		expect([pack.str(CONTINUE_KEYS.title), pack.str(CONTINUE_KEYS.giveUp), pack.str(CONTINUE_KEYS.option)]).toEqual(
			["You fell", "Give up", "Continue offer"],
		);
		expect(pack.str(CONTINUE_KEYS.deepest)).toBe("One more floor for a new deepest");
	});
});
