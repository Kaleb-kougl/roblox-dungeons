/**
 * Continues in the wallet (docs/CONTINUE.md CN5, decisions CND1 / CND2 / CND5): a continue is bought with Robux through
 * one developer product and SAVED in the wallet doc before anything uses it. Pure.
 *
 *   CONTINUE_PRODUCTS        the developer product id per universe (game.GameId): an unknown universe sells no
 *                            continue. The Robux price is Roblox's, never in code
 *   applyContinuePurchase    one receipt on the STORED doc (inside UpdateAsync): a PurchaseId already in `receipts` is
 *                            a `duplicate` (no write); otherwise `continues += 1` and the id joins the ring (the Silver
 *                            packs' ring: one ring of PurchaseIds for every product). Never touches Silver
 *   applyContinueUse         a run takes one saved continue under a key (`<runId>#<n>`): a key already in `contUses`
 *                            took its continue before (ok, no write); none saved is `noContinue`
 *   applyContinueReturn      a continue a run took and never used goes back (CND5), once per key
 *   continueStatusFields     what the `wallet` push says: a continue is on sale here, Studio's fake price
 *   parseFakeContinue        the Studio fake KV_FakeContinue
 *
 * @module
 */
import { CONTINUE_FAKE_KEYWORDS, CONTINUE_WALLET, WALLET } from "./config";
import { cloneWalletDoc, type WalletDoc } from "./doc";
import { ROBLOX_DUNGEONS_GAME_ID, type SilverReceipt } from "./shop";

/** Per universe (game.GameId): the continue's developer product id. */
export type ContinueProductTable = ReadonlyMap<number, number>;

/**
 * The continue's developer product of each universe (docs/CONTINUE.md CN11): with no entry for a universe no continue
 * is sold there (no offer, its receipts are not ours). Roblox Dungeons' product, created 2026-11-22 in Creator Hub
 * (15 Robux by default, CND12; the price is read from Roblox at run time, never from here).
 */
export const CONTINUE_PRODUCTS: ContinueProductTable = new Map<number, number>([[ROBLOX_DUNGEONS_GAME_ID, 3734794311]]);

/** This universe's continue product id (undefined: none sold here). */
export function continueProductFor(
	gameId: number,
	products: ContinueProductTable = CONTINUE_PRODUCTS,
): number | undefined {
	return products.get(gameId);
}

/** `productId` is this universe's continue product. */
export function isContinueProduct(
	gameId: number,
	productId: number,
	products: ContinueProductTable = CONTINUE_PRODUCTS,
): boolean {
	const id = products.get(gameId);
	return id !== undefined && id === productId;
}

/** Saved continues in `doc` (0 for an unknown wallet). */
export function savedContinues(doc: Readonly<WalletDoc> | undefined): number {
	return doc?.continues ?? 0;
}

function isKey(v: unknown): v is string {
	return typeIs(v, "string") && v.size() > 0 && v.size() <= WALLET.maxIdChars;
}

/** The suffix of a return's own ring entry. */
const RETURN_SUFFIX = "#r";

/**
 * The key one continue of a run is taken under: the run id and which of the run's continues it is (1 for the first).
 * Undefined when the key would not fit the ring (a run id that long is refused before this).
 */
export function continueUseKey(runId: string, n: number): string | undefined {
	const key = `${runId}#${n}`;
	return key.size() + RETURN_SUFFIX.size() <= WALLET.maxIdChars ? key : undefined;
}

/**
 * Why a continue transform changed nothing: `badPurchaseId` (a receipt without a usable PurchaseId), `duplicate` (the
 * receipt was granted already; answered Processed), `badContinueKey` (no usable key), `noContinue` (none saved), or
 * `notTaken` (a return for a key that never took a continue).
 */
export type ContinueRefusal = "badPurchaseId" | "duplicate" | "badContinueKey" | "noContinue" | "notTaken";

/**
 * What a continue transform answers: the doc to write (`changed` false: nothing to write, the op was done before) with
 * the saved continues after it, or the refusal with the stored doc unchanged.
 */
export type ContinueResult =
	| { readonly ok: true; readonly doc: WalletDoc; readonly changed: boolean; readonly saved: number }
	| { readonly ok: false; readonly reason: ContinueRefusal; readonly doc: Readonly<WalletDoc> };

/** One continue receipt on `doc` (module comment). The caller checked the product is the continue's. */
export function applyContinuePurchase(doc: Readonly<WalletDoc>, receipt: Readonly<SilverReceipt>): ContinueResult {
	if (!isKey(receipt.purchaseId)) return { ok: false, reason: "badPurchaseId", doc };
	if (doc.receipts !== undefined && doc.receipts.includes(receipt.purchaseId)) {
		return { ok: false, reason: "duplicate", doc };
	}
	const out = cloneWalletDoc(doc);
	out.continues = savedContinues(out) + 1;
	const ring = out.receipts ?? [];
	ring.push(receipt.purchaseId);
	while (ring.size() > CONTINUE_WALLET.receiptRing) ring.remove(0);
	out.receipts = ring;
	return { ok: true, doc: out, changed: true, saved: out.continues };
}

function pushUse(doc: WalletDoc, key: string): void {
	const ring = doc.contUses ?? [];
	ring.push(key);
	while (ring.size() > CONTINUE_WALLET.useRing) ring.remove(0);
	doc.contUses = ring;
}

/** A run takes one saved continue under `key` (module comment). */
export function applyContinueUse(doc: Readonly<WalletDoc>, key: string): ContinueResult {
	if (!isKey(key)) return { ok: false, reason: "badContinueKey", doc };
	const saved = savedContinues(doc);
	if (doc.contUses !== undefined && doc.contUses.includes(key)) {
		return { ok: true, doc: cloneWalletDoc(doc), changed: false, saved };
	}
	if (saved < 1) return { ok: false, reason: "noContinue", doc };
	const out = cloneWalletDoc(doc);
	out.continues = saved - 1;
	pushUse(out, key);
	return { ok: true, doc: out, changed: true, saved: out.continues };
}

/** The continue taken under `key` was never used: it is saved again, once (module comment). */
export function applyContinueReturn(doc: Readonly<WalletDoc>, key: string): ContinueResult {
	if (!isKey(key)) return { ok: false, reason: "badContinueKey", doc };
	const uses = doc.contUses;
	if (uses === undefined || !uses.includes(key)) return { ok: false, reason: "notTaken", doc };
	const saved = savedContinues(doc);
	const mark = key + RETURN_SUFFIX;
	if (uses.includes(mark)) return { ok: true, doc: cloneWalletDoc(doc), changed: false, saved };
	const out = cloneWalletDoc(doc);
	out.continues = saved + 1;
	pushUse(out, mark);
	return { ok: true, doc: out, changed: true, saved: out.continues };
}

/** The Studio fake (CONTINUE_FAKE_ATTRIBUTE). */
export type FakeContinue = { readonly on: false } | { readonly on: true; readonly robux: number };

/** `off`, or one whole Robux price (`15`); anything else: no fake. */
export function parseFakeContinue(value: unknown): FakeContinue | undefined {
	if (!typeIs(value, "string")) return undefined;
	const [inner] = string.match(value, "^%s*(.-)%s*$");
	const s = typeIs(inner, "string") ? inner : value;
	if (s.lower() === CONTINUE_FAKE_KEYWORDS.off) return { on: false };
	const [digits] = string.match(s, "^(%d+)$");
	const n = digits !== undefined ? tonumber(digits) : undefined;
	if (n === undefined || n <= 0) return undefined;
	return { on: true, robux: n };
}

/** The continue's part of the `wallet` push (WalletStatus.continueProduct / continueFakePrice). */
export interface ContinueStatusFields {
	/** The developer product to prompt (absent: none sold here, or the Studio fake is in force). */
	continueProduct?: number;
	/** Studio's fake price (KV_FakeContinue): the offer shows it and a press buys through the fake remote. */
	continueFakePrice?: number;
}

/**
 * `fake` is the Studio fake in force (undefined: none, or a live server): `off` sells none, a price sells a fake one
 * (no product needed); without a fake a continue is sold where this universe has its product.
 */
export function continueStatusFields(
	gameId: number,
	fake: FakeContinue | undefined,
	products: ContinueProductTable = CONTINUE_PRODUCTS,
): ContinueStatusFields {
	if (fake !== undefined) return fake.on ? { continueFakePrice: fake.robux } : {};
	const id = continueProductFor(gameId, products);
	return id !== undefined ? { continueProduct: id } : {};
}

/** The purchase id prefix of Studio's fake continue receipts (never a Roblox PurchaseId shape). */
export const CONTINUE_FAKE_PURCHASE_PREFIX = "studioc_";

/**
 * A fake receipt for one continue (KV_FakeContinue on; the caller checks Studio). Undefined: the fake is not on, or
 * the id would be too long for the ring. `nonce` is the server session's, `serial` counts its fake purchases.
 */
export function fakeContinueReceipt(
	userId: number,
	fake: FakeContinue | undefined,
	nonce: string,
	serial: number,
): SilverReceipt | undefined {
	if (fake === undefined || !fake.on) return undefined;
	const purchaseId = `${CONTINUE_FAKE_PURCHASE_PREFIX}${userId}_${nonce}_${serial}`;
	if (purchaseId.size() > WALLET.maxIdChars) return undefined;
	return { purchaseId, playerId: userId, productId: 0, robuxSpent: fake.robux };
}
