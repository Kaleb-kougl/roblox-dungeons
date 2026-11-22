/**
 * The continue offer on screen (docs/CONTINUE.md CN7, decisions CND7 / CND9): the honest stat, whether a death gets an
 * offer at all, and what the panel shows. Pure; the flow is shared/play continueOffer.ts, the client wiring
 * ContinueController and ContinuePanel.
 *
 *   continueStat          the run's score against the baseline frozen at run start (newBest.ts RunBaseline, NBD10) and
 *                         the sim's TRUE score at the death: below the best a floored percent and the gap, past it the
 *                         margin, with no best yet a "first record" line from `firstRecordFloor`. Undefined: no stat,
 *                         so no offer (an unranked or unknown baseline, a Daily, a run under `offerMinFraction` of the
 *                         best, a first run that died before `firstRecordFloor`)
 *   continueOfferEligible every rule that decides whether a death is offered a continue
 *   continuePanelView     the panel's lines and its button from the stat, the flow and the wallet
 *
 * @module
 */
import { CONTINUE_KEYS } from "shared/theme";
import type { ContinueStatKind } from "shared/wallet";
import type { RunBaseline } from "./newBest";
import { NEW_BEST, NEW_BEST_ROLE } from "./newBestConfig";

/** The offer's presentation tunables. Sizes are reference px (HUD_VIEW); fractions are shares of the best score. */
export const CONTINUE_VIEW = table.freeze({
	/** A run below this share of the best gets no offer (CND7). */
	offerMinFraction: 0.5,
	/** With no best yet, the first floor a death is offered a continue on. */
	firstRecordFloor: 3,
	/** No offer until the wallet has paid this many runs (docs/CONTINUE.md OC12: a new account's first runs). */
	newAccountRuns: 5,
	/** The panel's width, and its width on a narrow (portrait phone) screen. */
	width: 460,
	narrowWidth: 320,
	/** The stat bar's height and the buttons' height. */
	barHeight: 14,
	buttonHeight: 44,
	/** The bar fills from 0 to the stat over this long once the panel opens (none under reduced motion). */
	barFillSec: 0.4,
	/** The dim over the frozen run. */
	dimTransparency: 0.45,
	zIndex: 40,
	/** The `saved for next time` toast's life over the run-over panel. */
	savedToastSec: 5,
	/**
	 * Studio-only Workspace attribute (String): `offer` shows the offer on every solo ranked death whatever the stat
	 * and the account's age (the wallet, the product or the fake price and the Options switch still apply).
	 */
	debugAttribute: "KV_ContinueDebug",
	debugOffer: "offer",
});

/** The run at its death against the player's best (see the file comment). */
export interface ContinueStat {
	readonly kind: ContinueStatKind;
	/** The run's score and floor at the death. */
	readonly score: number;
	readonly floor: number;
	/** Below the best (`chasing` / `reach`): the score as a floored percent of it (100 only when equal). */
	readonly percent?: number;
	/** Below the best: points still missing. */
	readonly gap?: number;
	/** Past the best (`passed`): points above it. */
	readonly margin?: number;
	/** The bar: 0 .. 1 (1 at or past the best; 0 with no best). */
	readonly fill: number;
	/** The death was on the player's deepest floor: one more floor is a new deepest. */
	readonly deepestNext: boolean;
}

const PERCENT = 100;

/** The stat of a death at `score` on `floor` against `baseline` (file comment). */
export function continueStat(baseline: Readonly<RunBaseline>, score: number, floor: number): ContinueStat | undefined {
	if (baseline.kind === "unranked" || baseline.kind === "unknown" || baseline.daily === true) return undefined;
	if (baseline.kind === "none" || baseline.score <= 0) {
		if (floor < CONTINUE_VIEW.firstRecordFloor) return undefined;
		return { kind: "first", score, floor, fill: 0, deepestNext: false };
	}
	const best = baseline.score;
	const deepestNext = baseline.floor > 0 && floor === baseline.floor;
	if (score > best) {
		return { kind: "passed", score, floor, margin: score - best, percent: PERCENT, fill: 1, deepestNext };
	}
	if (score < best * CONTINUE_VIEW.offerMinFraction) return undefined;
	const gap = best - score;
	return {
		kind: gap <= best * NEW_BEST.reachFraction ? "reach" : "chasing",
		score,
		floor,
		percent: math.floor((score * PERCENT) / best),
		gap,
		fill: score / best,
		deepestNext,
	};
}

/** What `continueOfferEligible` reads. */
export interface ContinueOfferInput {
	/** The death's stat (undefined: none). */
	readonly stat: ContinueStat | undefined;
	/** Options > Continue offer. */
	readonly settingOn: boolean;
	/** A ranked solo run (a server run id, not the tutorial, a dev run or a party). */
	readonly rankedSolo: boolean;
	/** Continues the run's sim may still use (0: its world has none, or it used its one). */
	readonly continuesLeft: number;
	/** The wallet loaded. */
	readonly walletLoaded: boolean;
	/** Saved continues in the wallet. */
	readonly saved: number;
	/** Roblox's price for this player (or Studio's fake price); undefined: no product here, or its price is not read. */
	readonly price: number | undefined;
	/** Runs the wallet has paid (WalletStatus.runsPaid). */
	readonly runsPaid: number;
	/** Studio's KV_ContinueDebug = `offer`: the stat and account-age rules are skipped. */
	readonly forced: boolean;
}

/**
 * A death gets an offer (docs/CONTINUE.md CND4, CND7, OC11, OC12): the Options switch is on, the run is a ranked solo
 * run whose sim has a continue left, the wallet loaded, a continue is saved or can be bought at a known price, and
 * (unless forced) the stat exists and the account is past its first runs.
 */
export function continueOfferEligible(i: Readonly<ContinueOfferInput>): boolean {
	if (!i.settingOn || !i.rankedSolo || i.continuesLeft < 1 || !i.walletLoaded) return false;
	if (i.saved < 1 && i.price === undefined) return false;
	if (i.forced) return true;
	return i.stat !== undefined && i.runsPaid >= CONTINUE_VIEW.newAccountRuns;
}

/** The stat a forced offer (KV_ContinueDebug) shows when the death has none: a plain first-record line. */
export function forcedContinueStat(score: number, floor: number): ContinueStat {
	return { kind: "first", score, floor, fill: 0, deepestNext: false };
}

/** One line of the panel: a theme key, its vars and its colour role. */
export interface ContinueLine {
	readonly key: string;
	readonly vars: { readonly [name: string]: number };
	readonly color: "uiText" | "uiTextDim" | "ember" | typeof NEW_BEST_ROLE;
}

/** What the panel draws. */
export interface ContinuePanelView {
	/** `Floor 7 · 18790`. */
	readonly run: ContinueLine;
	/** The stat row. */
	readonly stat: ContinueLine;
	/** The bar's fill 0 .. 1 (undefined: no bar, no best yet) and its colour. */
	readonly fill: number | undefined;
	readonly barColor: ContinueLine["color"];
	/** The deepest-floor second line shows. */
	readonly deepest: boolean;
	/** Bought (or a saved one pressed), not delivered yet: `Getting you up...` in place of the buttons. */
	readonly working: boolean;
	/** The Continue button's label, whether Roblox's Robux icon is drawn in it, and whether a press does anything. */
	readonly button: ContinueLine;
	readonly robuxIcon: boolean;
	readonly pressable: boolean;
}

const NO_VARS = table.freeze({});

function statLine(s: Readonly<ContinueStat>): ContinueLine {
	if (s.kind === "passed") {
		return { key: CONTINUE_KEYS.statPassed, vars: { margin: s.margin ?? 0 }, color: NEW_BEST_ROLE };
	}
	if (s.kind === "first") return { key: CONTINUE_KEYS.statFirst, vars: { floor: s.floor }, color: "uiText" };
	return {
		key: CONTINUE_KEYS.statChasing,
		vars: { percent: s.percent ?? 0, gap: s.gap ?? 0 },
		color: s.kind === "reach" ? "ember" : "uiText",
	};
}

/**
 * The panel for `stat` (file comment). `saved`: the wallet's saved continues (one or more: `Use saved continue`, no
 * price); `price`: Roblox's price (undefined: the plain `Continue`); `robuxIcon`: the pack draws Roblox's Robux icon;
 * `armed` / `working`: the flow's (shared/play ContinueOfferFlow).
 */
export function continuePanelView(
	stat: Readonly<ContinueStat>,
	saved: number,
	price: number | undefined,
	robuxIcon: boolean,
	armed: boolean,
	working: boolean,
): ContinuePanelView {
	const line = statLine(stat);
	let button: ContinueLine;
	let icon = false;
	if (saved >= 1) button = { key: CONTINUE_KEYS.useSaved, vars: NO_VARS, color: "uiText" };
	else if (price === undefined) button = { key: CONTINUE_KEYS.buy, vars: NO_VARS, color: "uiText" };
	else {
		icon = robuxIcon;
		button = {
			key: robuxIcon ? CONTINUE_KEYS.buyPriceIcon : CONTINUE_KEYS.buyPrice,
			vars: { robux: price },
			color: "uiText",
		};
	}
	return {
		run: { key: CONTINUE_KEYS.run, vars: { floor: stat.floor, score: stat.score }, color: "uiTextDim" },
		stat: line,
		fill: stat.kind === "first" ? undefined : math.clamp(stat.fill, 0, 1),
		barColor: stat.kind === "passed" ? NEW_BEST_ROLE : stat.kind === "reach" ? "ember" : "uiText",
		deepest: stat.deepestNext,
		working,
		button,
		robuxIcon: icon,
		pressable: armed && !working,
	};
}

/** The stat's percent for the funnel report (undefined: no best yet). */
export function continueStatPercent(stat: Readonly<ContinueStat>): number | undefined {
	if (stat.kind === "first") return undefined;
	return stat.kind === "passed" ? PERCENT : stat.percent;
}
