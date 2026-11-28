/**
 * Roblox port (docs/SILVER_SHOP.md SH4): the theme's Silver shop keys: every string the Get Silver panel and the `+`
 * beside a Silver balance need, and the Silver top-up's (docs/SILVER_TOPUP.md TU4: the `Get N Silver` button on an
 * item the player is short for, the line under it, the grant's `hold to buy`; its price, `...`, `Unavailable`,
 * `Adding Silver...` and `Your Silver is on its way` are the panel's keys). Pure data with no runtime import, like
 * silver.ts: contract.ts sits near Luau's 200-locals limit, so it spreads silverShopStringKeys() LAST inside
 * REQUIRED_STRING_KEYS' function (one import, no other top-level local). No sounds of its own (a grant plays sfx.silver.gain, SHOP_BUY_SOUND's neighbour) and no
 * colour role (the Silver role and the menu roles).
 *
 * The string keys are built inside a function (silverShopStringKeys) so this module adds one top-level local to the
 * compiled Luau of any module that spreads it.
 *
 * The contract lists named above:
 * {@link shared/theme/contract/strings!REQUIRED_STRING_KEYS | REQUIRED_STRING_KEYS}.
 *
 * @module
 */

/** The Get Silver panel's and the `+` button's strings. */
export const SILVER_SHOP_KEYS = {
	/** `Get Silver`: the panel's title. */
	title: "silver.shop.title",
	/** `+`: the small button beside a Silver balance (the Armory's header, the main menu) that opens the panel. */
	open: "silver.shop.open",
	/** `{silver} Silver`: a pack's amount on its card. */
	pack: "silver.shop.pack",
	/** `{robux} Robux`: a card's price (Roblox's price for this player), without Roblox's Robux icon. */
	price: "silver.shop.price",
	/** `{robux}`: a card's price beside Roblox's Robux icon (ROBUX_ICON_ID, when the pack has it). */
	priceIcon: "silver.shop.priceIcon",
	/** `...`: the price is still being read from Roblox. */
	loading: "silver.shop.loading",
	/** `Unavailable`: the price could not be read (offline); the card cannot be pressed. */
	unavailable: "silver.shop.unavailable",
	/** `Adding Silver...`: bought, the grant is on its way. */
	adding: "silver.shop.adding",
	/** `+{silver} Silver`: the grant landed (on the card, or as a toast with the panel closed). */
	added: "silver.shop.added",
	/** `Your Silver is on its way`: the grant has not landed after SILVER_SHOP.pendingNoticeSec. */
	onItsWay: "silver.shop.onItsWay",
	/** The footnote under the cards. */
	footnote: "silver.shop.footnote",
	/** `Close`. */
	close: "silver.shop.close",
	/** `Get {silver} Silver`: the top-up button on an item the player is short for (docs/SILVER_TOPUP.md). */
	topUp: "silver.shop.topUp",
	/** `Covers it, {silver} Silver left over`: under a top-up button whose pack covers the item with Silver to spare. */
	topUpLeft: "silver.shop.topUpLeft",
	/** `Covers it`: under a top-up button whose pack covers the item exactly. */
	topUpExact: "silver.shop.topUpExact",
	/** `Still {silver} to go`: under a top-up button whose pack (the largest) does not cover the item. */
	topUpShort: "silver.shop.topUpShort",
	/** `Silver added: hold to buy`: the top-up's Silver landed and the item's own hold buys it now. */
	topUpReady: "silver.shop.topUpReady",
} as const;

/** Every Silver shop string a pack must define (REQUIRED_STRING_KEYS, its last ones after Silver's), sorted. */
export function silverShopStringKeys(): string[] {
	const out: string[] = [];
	for (const [, k] of pairs(SILVER_SHOP_KEYS)) out.push(k);
	out.sort();
	return out;
}

/** SILVER_SHOP_STRING_KEYS, sorted (a stable order: a key table's pairs order is not). */
export const SILVER_SHOP_STRING_KEYS: ReadonlyArray<string> = silverShopStringKeys();

/**
 * Roblox's Robux icon beside a price (optional free-form ui id, like `ui.icon.silver`). Absent (every bundled pack
 * today): the price reads `{robux} Robux`.
 */
export const ROBUX_ICON_ID = "ui.icon.robux";
