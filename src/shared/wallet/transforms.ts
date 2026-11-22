/**
 * The wallet's pure transforms (docs/SILVER.md "Wallet (server)", SV2; SVD5, SVD26, SVD27). Each takes the STORED doc
 * (WalletService runs them inside UpdateAsync, so concurrent servers compose) and returns a new doc or a refusal; none
 * mutates its input.
 *
 *   applyGrant  a run's Silver: refused when the run id is already in `runs` (idempotent per run). Otherwise the run
 *               amount (the rows' sum) + Prospector (floor(sum x 5 % x the STORED level), never on the top-up or a
 *               bonus) + the minimum's top-up (a run that qualifies is brought to SILVER.runMinimum, Prospector
 *               included) + the first-run bonus (the stored `runDay` before ctx.day, then runDay = ctx.day) + the Daily
 *               bonus (a Daily finish and the stored `dailyDay` before ctx.dailyDay, then set). A day number that went
 *               backwards pays no bonus and keeps the stored day. Returns the breakdown.
 *   applyBuy    the next level of a catalogue item: refused when unknown, Robux-only (`robuxOnly`, docs/COSMETICS.md
 *               CSD13), maxed, its prerequisite is missing, or the balance is short of the price read from the catalogue
 *               (the client never sends one).
 *   applyPassGrant  a Robux-only item whose game pass the player owns (passes.ts): `own` gets its level; already owned:
 *               no change. Never touches earned, spent, bought, eq or the day marks.
 *   applyEquip  a cosmetic into its slot ("" empties the slot): the item must be owned and fit the slot.
 *   nextGoals   the next levels to buy, cheapest first (the Armory's marks and the recap's `to go` line, SVD24).
 *   silverPurchase (op) one developer-product receipt (shop.ts applyPurchase, docs/SILVER_SHOP.md SH2).
 *
 * walletTransaction(stored, op) wraps one of them for a store transform: it decodes, refuses a NEWER doc version
 * (`newerVersion`: never written over), and gives the value to write (undefined: cancel the write).
 *
 * @module
 */
import { SILVER, type RunSilver, type SilverRow, type SilverTunables } from "shared/silver";
import {
	ARMORY_CATALOG,
	UPGRADE_ITEM,
	armoryItem,
	isRobuxItem,
	itemSilverPrice,
	itemTier,
	type ArmoryItem,
} from "./catalog";
import { WALLET, WALLET_DOC_VERSION } from "./config";
import {
	cloneWalletDoc,
	decodeWalletDoc,
	encodeWalletDoc,
	ownedLevel,
	walletBalance,
	walletDocVersionOf,
	walletDocsEqual,
	type WalletDoc,
} from "./doc";
import { applyPurchase, type SilverPack, type SilverPurchaseGrant, type SilverReceipt } from "./shop";
import { applyContinuePurchase, applyContinueReturn, applyContinueUse } from "./continues";

/** A run's Silver as a grant (RunSessionService.conclude -> WalletService.grantRun). */
export interface WalletGrant {
	/** The server-issued run id (the idempotence key). */
	readonly runId: string;
	/** The run's rows (SegmentedRunResult.silver). */
	readonly run: Readonly<RunSilver>;
	/** An accepted Daily finish (the Daily bonus may apply). */
	readonly daily: boolean;
}

/** The days a grant is judged on (shared/daily dailyDay numbers). */
export interface WalletGrantContext {
	/** The UTC day at the grant: dailyDay(os.time()) (the first-run bonus). */
	readonly day: number;
	/** A Daily run: the day it started (session.daily.day, SVD30). */
	readonly dailyDay?: number;
}

/** What one grant paid, row by row (the recap rows and the economy events). Plain data: it rides the remotes. */
export interface SilverGrantBreakdown {
	runId: string;
	/** The run rows (every row, zeros included). */
	rows: SilverRow[];
	/** The rows' sum: the run amount. */
	sum: number;
	/** Prospector's level read from the stored doc. */
	prospectorLevel: number;
	/** Prospector's Silver: floor(sum x percent x level / 100). */
	prospector: number;
	/** What the minimum added (after Prospector). */
	topUp: number;
	firstRunBonus: number;
	dailyBonus: number;
	/** Everything this grant added. */
	total: number;
	/** The balance after the grant. */
	balance: number;
}

/**
 * Why a wallet transform changed nothing. Grants: `badRunId` (no usable run id), `duplicate` (the run, or a receipt,
 * was granted already). Buys: `unknown` (no such item), `maxed`, `prerequisite` (the item it requires is not owned at
 * the level), `poor` (the balance is short). Equips: `badSlot` (no such slot), `wrongSlot` (the item belongs to another
 * slot), `notOwned`. Any transaction: `newerVersion` (the stored doc is a newer build's and is never written over). The
 * remaining reasons are described on their own lines below. A buy's or equip's reason reaches the client in
 * WalletActionResult.
 */
export type WalletRefusal =
	| "duplicate"
	| "badRunId"
	| "unknown"
	| "maxed"
	| "poor"
	| "prerequisite"
	| "notOwned"
	| "wrongSlot"
	| "badSlot"
	| "newerVersion"
	/** A buy whose expected level is not the stored next level (it went through already, or the copy was behind). */
	| "stale"
	/** A receipt for a product that is not a Silver pack here (docs/SILVER_SHOP.md SH2; Roblox delivers it again). */
	| "unknownProduct"
	/** A receipt without a usable PurchaseId. */
	| "badPurchaseId"
	/** docs/CONTINUE.md CN5: a continue use or return without a usable key. */
	| "badContinueKey"
	/** A continue use with none saved. */
	| "noContinue"
	/** A continue return for a key that never took one. */
	| "notTaken"
	/** A Silver buy of an item sold for Robux only (docs/COSMETICS.md CSD13). */
	| "robuxOnly"
	/** A game pass grant of an item that is not sold for Robux. */
	| "notRobux";

/**
 * What `applyGrant` answers: the new doc with the breakdown of what was paid, or the refusal with the stored doc
 * unchanged.
 */
export type WalletGrantResult =
	| { readonly ok: true; readonly doc: WalletDoc; readonly breakdown: SilverGrantBreakdown }
	| { readonly ok: false; readonly reason: WalletRefusal; readonly doc: Readonly<WalletDoc> };

/** A purchase (applyBuy's success). */
export interface WalletPurchase {
	itemId: string;
	/** The level bought (1-based). */
	level: number;
	tier: number;
	price: number;
	/** The balance after it. */
	balance: number;
}

/**
 * What `applyBuy` answers: the new doc with the purchase made (level, tier, price in Silver, balance after it), or the
 * refusal with the stored doc unchanged.
 */
export type WalletBuyResult =
	| { readonly ok: true; readonly doc: WalletDoc; readonly purchase: WalletPurchase }
	| { readonly ok: false; readonly reason: WalletRefusal; readonly doc: Readonly<WalletDoc> };

/**
 * What `applyEquip` answers. `changed` is false when the slot already held that item (or was already empty), so there
 * is nothing to write; a refusal carries the stored doc unchanged.
 */
export type WalletEquipResult =
	| { readonly ok: true; readonly doc: WalletDoc; readonly changed: boolean }
	| { readonly ok: false; readonly reason: WalletRefusal; readonly doc: Readonly<WalletDoc> };

function isRunId(id: unknown): id is string {
	return typeIs(id, "string") && id.size() > 0 && id.size() <= WALLET.maxIdChars;
}

/** The Prospector bonus on a run amount at `level` (SVD27). */
export function prospectorBonus(sum: number, level: number, t: SilverTunables = SILVER): number {
	if (sum <= 0 || level <= 0) return 0;
	return math.floor((sum * t.prospectorPercentPerLevel * level) / t.percentBase);
}

/** The breakdown a grant of `grant` would give on `doc` (no idempotence check, no change). */
export function grantBreakdown(
	doc: Readonly<WalletDoc>,
	grant: Readonly<WalletGrant>,
	ctx: Readonly<WalletGrantContext>,
	t: SilverTunables = SILVER,
): SilverGrantBreakdown {
	const sum = math.max(0, grant.run.sum);
	const level = ownedLevel(doc, UPGRADE_ITEM.prospector);
	const prospector = prospectorBonus(sum, level, t);
	const topUp = grant.run.qualifies ? math.max(0, t.runMinimum - (sum + prospector)) : 0;
	const firstRunBonus = doc.runDay === undefined || doc.runDay < ctx.day ? t.firstRunBonus : 0;
	const dailyOpen =
		grant.daily && ctx.dailyDay !== undefined && (doc.dailyDay === undefined || doc.dailyDay < ctx.dailyDay);
	const dailyBonus = dailyOpen ? t.dailyBonus : 0;
	const total = sum + prospector + topUp + firstRunBonus + dailyBonus;
	return {
		runId: grant.runId,
		rows: grant.run.rows.map((r) => ({ row: r.row, count: r.count, silver: r.silver })),
		sum,
		prospectorLevel: level,
		prospector,
		topUp,
		firstRunBonus,
		dailyBonus,
		total,
		balance: walletBalance(doc) + total,
	};
}

/** A grant (module comment). */
export function applyGrant(
	doc: Readonly<WalletDoc>,
	grant: Readonly<WalletGrant>,
	ctx: Readonly<WalletGrantContext>,
	t: SilverTunables = SILVER,
): WalletGrantResult {
	if (!isRunId(grant.runId)) return { ok: false, reason: "badRunId", doc };
	if (doc.runs.includes(grant.runId)) return { ok: false, reason: "duplicate", doc };
	const breakdown = grantBreakdown(doc, grant, ctx, t);
	const out = cloneWalletDoc(doc);
	out.earned += breakdown.total;
	if (breakdown.firstRunBonus > 0) out.runDay = ctx.day;
	if (breakdown.dailyBonus > 0) out.dailyDay = ctx.dailyDay;
	out.runs.push(grant.runId);
	while (out.runs.size() > WALLET.runRing) out.runs.remove(0);
	return { ok: true, doc: out, breakdown };
}

function prerequisiteMet(doc: Readonly<WalletDoc>, it: Readonly<ArmoryItem>): boolean {
	const req = it.requires;
	return req === undefined || ownedLevel(doc, req.itemId) >= req.level;
}

/** The next level of `itemId` (module comment). */
export function applyBuy(
	doc: Readonly<WalletDoc>,
	itemId: string,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
	expectLevel?: number,
): WalletBuyResult {
	const it = typeIs(itemId, "string") ? armoryItem(itemId, catalog) : undefined;
	if (it === undefined) return { ok: false, reason: "unknown", doc };
	if (isRobuxItem(it)) return { ok: false, reason: "robuxOnly", doc };
	const level = ownedLevel(doc, it.id, catalog) + 1;
	// The level the player chose to buy (the session copy's next level): a retried UpdateAsync that already committed,
	// or a copy behind the store, never buys a second level the player did not choose.
	if (expectLevel !== undefined && level !== expectLevel) return { ok: false, reason: "stale", doc };
	const tier = itemTier(it, level);
	const price = itemSilverPrice(it, level);
	if (tier === undefined || price === undefined) return { ok: false, reason: "maxed", doc };
	if (!prerequisiteMet(doc, it)) return { ok: false, reason: "prerequisite", doc };
	if (walletBalance(doc) < price) return { ok: false, reason: "poor", doc };
	const out = cloneWalletDoc(doc);
	out.spent += price;
	out.own.set(it.id, level);
	return { ok: true, doc: out, purchase: { itemId: it.id, level, tier, price, balance: walletBalance(out) } };
}

/** A pass grant's result: `changed` false when the item was owned already (nothing to write). */
export type WalletPassGrantResult =
	| { readonly ok: true; readonly doc: WalletDoc; readonly changed: boolean }
	| { readonly ok: false; readonly reason: WalletRefusal; readonly doc: Readonly<WalletDoc> };

/** A Robux-only item whose game pass the player owns (module comment). */
export function applyPassGrant(
	doc: Readonly<WalletDoc>,
	itemId: string,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
): WalletPassGrantResult {
	const it = typeIs(itemId, "string") ? armoryItem(itemId, catalog) : undefined;
	if (it === undefined) return { ok: false, reason: "unknown", doc };
	if (!isRobuxItem(it)) return { ok: false, reason: "notRobux", doc };
	const max = it.tiers.size();
	if (ownedLevel(doc, it.id, catalog) >= max) return { ok: true, doc: cloneWalletDoc(doc), changed: false };
	const out = cloneWalletDoc(doc);
	out.own.set(it.id, max);
	return { ok: true, doc: out, changed: true };
}

/** A cosmetic into its slot, or the slot emptied (`itemId` = WALLET.noItem). */
export function applyEquip(
	doc: Readonly<WalletDoc>,
	slot: string,
	itemId: string,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
): WalletEquipResult {
	if (!typeIs(slot, "string") || !catalog.some((i) => i.slot === slot)) return { ok: false, reason: "badSlot", doc };
	if (itemId === WALLET.noItem) {
		if (doc.eq?.get(slot) === undefined) return { ok: true, doc: cloneWalletDoc(doc), changed: false };
		const out = cloneWalletDoc(doc);
		out.eq!.delete(slot);
		if (out.eq!.size() === 0) out.eq = undefined;
		return { ok: true, doc: out, changed: true };
	}
	const it = typeIs(itemId, "string") ? armoryItem(itemId, catalog) : undefined;
	if (it === undefined) return { ok: false, reason: "unknown", doc };
	if (it.slot !== slot) return { ok: false, reason: "wrongSlot", doc };
	if (ownedLevel(doc, it.id) < 1) return { ok: false, reason: "notOwned", doc };
	if (doc.eq?.get(slot) === it.id) return { ok: true, doc: cloneWalletDoc(doc), changed: false };
	const out = cloneWalletDoc(doc);
	if (out.eq === undefined) out.eq = new Map();
	out.eq.set(slot, it.id);
	return { ok: true, doc: out, changed: true };
}

/** One next level to buy. */
export interface WalletGoal {
	itemId: string;
	level: number;
	tier: number;
	price: number;
	/** Silver still needed (0: affordable now). */
	toGo: number;
}

/**
 * The next levels to buy, cheapest first (ties in catalogue order), at most `count`: each item's next level when it
 * has one and its prerequisite is owned. Cosmetics are never goals (docs/COSMETICS.md CS4): a taste, not a step, and
 * their tier 2 colours would otherwise always crowd out the upgrades' next level.
 */
export function nextGoals(
	doc: Readonly<WalletDoc> | undefined,
	count: number = WALLET.goals,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
): WalletGoal[] {
	const balance = doc !== undefined ? walletBalance(doc) : 0;
	const goals: { goal: WalletGoal; index: number }[] = [];
	for (let index = 0; index < catalog.size(); index++) {
		const it = catalog[index];
		if (it.kind === "cosmetic" || isRobuxItem(it)) continue;
		const level = ownedLevel(doc, it.id) + 1;
		const tier = itemTier(it, level);
		const price = itemSilverPrice(it, level);
		if (tier === undefined || price === undefined) continue;
		if (doc !== undefined ? !prerequisiteMet(doc, it) : it.requires !== undefined) continue;
		goals.push({ goal: { itemId: it.id, level, tier, price, toGo: math.max(0, price - balance) }, index });
	}
	goals.sort((a, b) => (a.goal.price !== b.goal.price ? a.goal.price < b.goal.price : a.index < b.index));
	const out: WalletGoal[] = [];
	for (let i = 0; i < goals.size() && i < count; i++) out.push(goals[i].goal);
	return out;
}

/** One wallet change, as WalletService runs it inside a store transform. */
export type WalletOp =
	| { readonly kind: "grant"; readonly grant: WalletGrant; readonly ctx: WalletGrantContext }
	| { readonly kind: "buy"; readonly itemId: string; readonly level?: number }
	| { readonly kind: "equip"; readonly slot: string; readonly itemId: string }
	/** A developer-product receipt (`pack` undefined: not a Silver pack here). */
	| { readonly kind: "silverPurchase"; readonly receipt: SilverReceipt; readonly pack?: SilverPack }
	/** A Robux-only item whose game pass the player owns (passes.ts, docs/COSMETICS.md CSD13). */
	| { readonly kind: "passGrant"; readonly itemId: string }
	/** The continue product's receipt: one more saved continue (continues.ts, docs/CONTINUE.md CND2). */
	| { readonly kind: "continuePurchase"; readonly receipt: SilverReceipt }
	/** A run takes one saved continue under `key`. */
	| { readonly kind: "continueUse"; readonly key: string }
	/** The continue taken under `key` was never used: saved again (CND5). */
	| { readonly kind: "continueReturn"; readonly key: string };

/** A transaction's outcome. `write` is the value to store (undefined: cancel the write). */
export interface WalletTxOutcome {
	readonly ok: boolean;
	readonly reason?: WalletRefusal;
	/** The doc after the transaction (the stored one when refused or unchanged). */
	readonly doc: WalletDoc;
	readonly write?: unknown;
	readonly breakdown?: SilverGrantBreakdown;
	readonly purchase?: WalletPurchase;
	/** A granted receipt (op `silverPurchase`). */
	readonly silverPurchase?: SilverPurchaseGrant;
	/** Op `passGrant`: the item is newly owned (false: it was owned already). */
	readonly passGranted?: boolean;
	/** The continue ops: saved continues after the op, and whether this call changed the doc (false: done before). */
	readonly continues?: { readonly saved: number; readonly changed: boolean };
}

/** `op` on the stored value `stored` (module comment). Never throws. */
export function walletTransaction(
	stored: unknown,
	op: WalletOp,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
): WalletTxOutcome {
	const version = walletDocVersionOf(stored);
	const doc = decodeWalletDoc(stored, catalog);
	if (version !== undefined && version > WALLET_DOC_VERSION) return { ok: false, reason: "newerVersion", doc };
	if (op.kind === "grant") {
		const r = applyGrant(doc, op.grant, op.ctx);
		if (!r.ok) return { ok: false, reason: r.reason, doc };
		return { ok: true, doc: r.doc, write: encodeWalletDoc(r.doc), breakdown: r.breakdown };
	}
	if (op.kind === "buy") {
		const r = applyBuy(doc, op.itemId, catalog, op.level);
		if (!r.ok) return { ok: false, reason: r.reason, doc };
		return { ok: true, doc: r.doc, write: encodeWalletDoc(r.doc), purchase: r.purchase };
	}
	if (op.kind === "silverPurchase") {
		const r = applyPurchase(doc, op.receipt, op.pack);
		if (!r.ok) return { ok: false, reason: r.reason, doc };
		return { ok: true, doc: r.doc, write: encodeWalletDoc(r.doc), silverPurchase: r.grant };
	}
	if (op.kind === "continuePurchase" || op.kind === "continueUse" || op.kind === "continueReturn") {
		const r =
			op.kind === "continuePurchase"
				? applyContinuePurchase(doc, op.receipt)
				: op.kind === "continueUse"
				? applyContinueUse(doc, op.key)
				: applyContinueReturn(doc, op.key);
		if (!r.ok) return { ok: false, reason: r.reason, doc };
		return {
			ok: true,
			doc: r.doc,
			write: r.changed ? encodeWalletDoc(r.doc) : undefined,
			continues: { saved: r.saved, changed: r.changed },
		};
	}
	if (op.kind === "passGrant") {
		const r = applyPassGrant(doc, op.itemId, catalog);
		if (!r.ok) return { ok: false, reason: r.reason, doc };
		return {
			ok: true,
			doc: r.doc,
			write: r.changed ? encodeWalletDoc(r.doc) : undefined,
			passGranted: r.changed,
		};
	}
	const r = applyEquip(doc, op.slot, op.itemId, catalog);
	if (!r.ok) return { ok: false, reason: r.reason, doc };
	const changed = r.changed && !walletDocsEqual(doc, r.doc);
	return { ok: true, doc: r.doc, write: changed ? encodeWalletDoc(r.doc) : undefined };
}
