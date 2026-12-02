/**
 * What players buy, in one event (docs/SHOP_ANALYTICS.md). Pure builders; the server logs one `Purchase` beside each
 * grant's own telemetry, and nothing grants, refuses or counts from it.
 *
 * Event `Purchase` (WALLET_ANALYTICS_EVENT.purchase):
 *   field01  the kind: upgrade / unlock / cosmetic (the catalogue item's kind), silverPack, continue
 *   field02  the currency paid: silver, robux (a Robux-only item's game pass, a Silver pack's or the continue's
 *            developer product), or ad (a continue earned by watching a rewarded video ad, docs/REWARDED_ADS.md)
 *   field03  the item: the catalogue id, a pack's economy SKU `silverPack.<id>`, or `continue`
 *   value    1: a count. Silver spent is the economy Sink and `ArmoryPurchase`; Robux revenue is Roblox's sales data
 *
 * The older events are unchanged: `ArmoryPurchase` (tier, level and price of a Silver purchase, analytics.ts) and
 * `SilverShop` (the pack funnel, shopAnalytics.ts).
 *
 * @module
 */
import type { AnalyticsEventSpec } from "shared/run";
import { WALLET_ANALYTICS_EVENT, silverPackSku } from "./analytics";
import { ARMORY_CATALOG, armoryItem, isRobuxItem, type ArmoryItem, type ArmoryItemKind } from "./catalog";
import { SILVER_PACKS, type SilverPack, type SilverPurchaseGrant } from "./shop";

/** `Purchase`'s field01 for a Silver pack (every other kind is the catalogue item's own). */
export const PURCHASE_KIND_SILVER_PACK = "silverPack";

/** `Purchase`'s field01 and field03 for one saved continue (docs/SHOP_ANALYTICS.md PU6). */
export const PURCHASE_KIND_CONTINUE = "continue";

/** Every field01 value of `Purchase`: the catalogue's item kinds, then the Silver pack and the continue. */
export const PURCHASE_KINDS: ReadonlyArray<string> = table.freeze([
	"upgrade",
	"unlock",
	"cosmetic",
	PURCHASE_KIND_SILVER_PACK,
	PURCHASE_KIND_CONTINUE,
] satisfies Array<ArmoryItemKind | typeof PURCHASE_KIND_SILVER_PACK | typeof PURCHASE_KIND_CONTINUE>);

/** What a purchase was paid with (`Purchase`'s field02): `ad` is a rewarded video ad watched to its end. */
export type PurchaseCurrency = "silver" | "robux" | "ad";

/** Every field02 value of `Purchase`. */
export const PURCHASE_CURRENCIES: ReadonlyArray<PurchaseCurrency> = table.freeze(["silver", "robux", "ad"]);

/** The count every `Purchase` carries as its value. */
const PURCHASE_COUNT = 1;

function purchase(kind: string, currency: PurchaseCurrency, item: string): AnalyticsEventSpec {
	return {
		kind: "custom",
		name: WALLET_ANALYTICS_EVENT.purchase,
		value: PURCHASE_COUNT,
		fields: { field01: kind, field02: currency, field03: item },
	};
}

/**
 * The `Purchase` of one catalogue item, bought with Silver in the Armory or granted from its game pass: the kind is
 * the item's own, the currency robux for a Robux-only item and silver for every other. Undefined for an id the
 * catalogue does not know (nothing is logged for it).
 */
export function itemPurchaseEvent(
	itemId: string,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
): AnalyticsEventSpec | undefined {
	const it = armoryItem(itemId, catalog);
	if (it === undefined) return undefined;
	return purchase(it.kind, isRobuxItem(it) ? "robux" : "silver", it.id);
}

/** The `Purchase` of one granted Silver pack (Robux; the item is the pack's economy SKU). */
export function packPurchaseEvent(g: Readonly<SilverPurchaseGrant>): AnalyticsEventSpec {
	return purchase(PURCHASE_KIND_SILVER_PACK, "robux", silverPackSku(g.packId));
}

/** The `Purchase` of one saved continue: paid with Robux, or (`channel` `ad`) earned by watching an ad. */
export function continuePurchaseEvent(channel?: "ad"): AnalyticsEventSpec {
	return purchase(PURCHASE_KIND_CONTINUE, channel === "ad" ? "ad" : "robux", PURCHASE_KIND_CONTINUE);
}

/** Purchase's field value sets (the analytics catalogue counts them). */
export function purchaseFieldValues(
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
	packs: ReadonlyArray<SilverPack> = SILVER_PACKS,
): {
	readonly kinds: ReadonlyArray<string>;
	readonly currencies: ReadonlyArray<string>;
	readonly items: string[];
} {
	const items = catalog.map((i) => i.id);
	for (const p of packs) items.push(silverPackSku(p.id));
	items.push(PURCHASE_KIND_CONTINUE);
	return { kinds: PURCHASE_KINDS, currencies: PURCHASE_CURRENCIES, items };
}
