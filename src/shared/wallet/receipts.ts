/**
 * One route for every developer-product receipt (docs/CONTINUE.md CN6, CND11). Pure: SilverShopService binds ONE
 * receipt handler for all of this universe's products and asks `receiptRoute` what each receipt is.
 *
 *   receiptProductIdsFor  every product id the handler takes: the Silver packs' (retired ones included) and the
 *                         continue's, sorted (the handler's filter)
 *   receiptRoute          Roblox's receipt dictionary -> `continue` (save one continue, continues.ts), `grant` (a Silver
 *                         pack, shop.ts) or `defer` (NotProcessedYet without a transaction: not a receipt, not ours, or
 *                         the server is closing)
 *   continueAuditRecord   the best-effort audit entry of one saved continue (support only; never decides the answer)
 *
 * @module
 */
import { CONTINUE_PRODUCTS, continueProductFor, isContinueProduct, type ContinueProductTable } from "./continues";
import {
	SILVER_PACKS,
	SILVER_PRODUCTS,
	readSilverReceipt,
	silverProductIdsFor,
	type SilverPack,
	type SilverProductTable,
	type SilverReceipt,
} from "./shop";
import { silverReceiptPlan, type SilverReceiptPlan } from "./shopServer";

/** What the receipt handler does with a receipt: a Silver pack's plan, or one more saved continue. */
export type ReceiptRoute = SilverReceiptPlan | { readonly kind: "continue"; readonly receipt: SilverReceipt };

/** Every developer product id of this universe the handler takes (packs and the continue), sorted, no repeats. */
export function receiptProductIdsFor(
	gameId: number,
	continueProducts: ContinueProductTable = CONTINUE_PRODUCTS,
	products: SilverProductTable = SILVER_PRODUCTS,
): number[] {
	const out = silverProductIdsFor(gameId, products);
	const id = continueProductFor(gameId, continueProducts);
	if (id !== undefined && !out.includes(id)) out.push(id);
	out.sort((a, b) => a < b);
	return out;
}

/**
 * A receipt as the handler first sees it (module comment). `closing`: BindToClose has begun, so no new transaction
 * starts (Roblox delivers the receipt again on the buyer's next server). A product that is both a pack and the continue
 * (a table mistake) is the pack's.
 */
export function receiptRoute(
	info: unknown,
	gameId: number,
	closing: boolean,
	continueProducts: ContinueProductTable = CONTINUE_PRODUCTS,
	products: SilverProductTable = SILVER_PRODUCTS,
	packs: ReadonlyArray<SilverPack> = SILVER_PACKS,
): ReceiptRoute {
	const plan = silverReceiptPlan(info, gameId, closing, products, packs);
	if (plan.kind !== "defer" || plan.reason !== "notOurs") return plan;
	const receipt = readSilverReceipt(info);
	if (receipt !== undefined && isContinueProduct(gameId, receipt.productId, continueProducts)) {
		return { kind: "continue", receipt };
	}
	return plan;
}

/** One audit entry of a saved continue (plain data for SetAsync). */
export interface ContinueAuditRecord {
	userId: number;
	productId: number;
	/** Always `continue`: tells the entry from a Silver pack's. */
	item: "continue";
	/** Saved continues after it. */
	saved: number;
	robux?: number;
	placeId?: number;
	/** `ad`: the continue was a rewarded video ad's reward (no Robux was paid). Absent: a purchase. */
	channel?: "ad";
	/** os.time() at the save. */
	at: number;
}

/**
 * The audit entry of one continue receipt: who bought which product, the saved continues after it and `at` (Unix
 * seconds). The Robux spent and the place id are included only when the receipt carried them; an ad's reward
 * (docs/REWARDED_ADS.md) says `channel: "ad"` and never a Robux amount.
 */
export function continueAuditRecord(receipt: Readonly<SilverReceipt>, saved: number, at: number): ContinueAuditRecord {
	const out: ContinueAuditRecord = {
		userId: receipt.playerId,
		productId: receipt.productId,
		item: "continue",
		saved,
		at,
	};
	if (receipt.channel === "ad") out.channel = "ad";
	else if (receipt.robuxSpent !== undefined) out.robux = receipt.robuxSpent;
	if (receipt.placeId !== undefined) out.placeId = receipt.placeId;
	return out;
}
