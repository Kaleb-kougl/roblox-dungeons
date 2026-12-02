/**
 * Roblox port (docs/CONTINUE.md CN8): the theme's continue keys: every string the continue offer and its Options row
 * need. Pure data with no runtime import, like silverShop.ts: contract.ts sits near Luau's 200-locals limit, so it
 * spreads continueStringKeys() LAST inside REQUIRED_STRING_KEYS' function (one import, no other top-level local). No
 * sound and no colour role of its own (the score tally's sounds, sfx.shop.buy; the `ember` and `newBest` roles).
 *
 * The contract lists named above:
 * {@link shared/theme/contract/strings!REQUIRED_STRING_KEYS | REQUIRED_STRING_KEYS}.
 *
 * @module
 */

/** The continue offer's strings. */
export const CONTINUE_KEYS = {
	/** `You fell`: the panel's title. */
	title: "continue.title",
	/** `Floor {floor} · {score}`: the run so far, under the title. */
	run: "continue.run",
	/** `{percent}% of your best · {gap} to go`: the score is below the player's best. */
	statChasing: "continue.stat.chasing",
	/** `NEW BEST +{margin} · keep it going`: the score is already past the best. */
	statPassed: "continue.stat.passed",
	/** `Floor {floor} · your first record`: no best yet. */
	statFirst: "continue.stat.first",
	/** `One more floor for a new deepest`: the death was on the player's deepest floor. */
	deepest: "continue.deepest",
	/** `Continue`: the button that buys one continue (the price follows it). */
	buy: "continue.buy",
	/** `Continue · {robux} Robux`: the button with Roblox's price for this player, without Roblox's Robux icon. */
	buyPrice: "continue.buyPrice",
	/** `Continue · {robux}`: the button beside Roblox's Robux icon (ROBUX_ICON_ID). */
	buyPriceIcon: "continue.buyPriceIcon",
	/** `Use saved continue`: a continue bought earlier and never used; no price, no prompt. */
	useSaved: "continue.useSaved",
	/** `Give up`: ends the run. */
	giveUp: "continue.giveUp",
	/** `Getting you up...`: bought, the server's answer is on its way. */
	working: "continue.working",
	/** `Your continue is saved for next time`: bought and not delivered in time (a toast over the run-over panel). */
	saved: "continue.saved",
	/** `Continue offer`: the Options row that turns the offer off. */
	option: "continue.option",
	/** `Watch an ad`: the button that continues the run for a rewarded video ad (docs/REWARDED_ADS.md RV5). */
	ad: "continue.ad",
	/** `Watch a short ad to continue this run`: the disclosure under the buttons while the ad button can be pressed. */
	adHint: "continue.adHint",
	/** `No ad right now`: the ad button once this offer's ad is gone (closed early, failed, timed out). */
	adNone: "continue.adNone",
} as const;

/** Every continue string a pack must define (REQUIRED_STRING_KEYS, its last ones), sorted. */
export function continueStringKeys(): string[] {
	const out: string[] = [];
	for (const [, k] of pairs(CONTINUE_KEYS)) out.push(k);
	out.sort();
	return out;
}

/** CONTINUE_STRING_KEYS, sorted (a stable order: a key table's pairs order is not). */
export const CONTINUE_STRING_KEYS: ReadonlyArray<string> = continueStringKeys();
