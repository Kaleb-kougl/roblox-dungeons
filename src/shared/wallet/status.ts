/**
 * The wallet on the wire (docs/SILVER.md "Remotes", SV3): the `wallet` payload WalletService sends. Pure.
 *
 * `own` and `equipped` are lists (a Map is no remote-friendly shape for Flamework's guard), sorted by id / slot.
 * `loaded` false (a failed join load, or the Studio fake `unknown`) carries nothing else. `result` answers a
 * `walletBuy` / `walletEquip`; `grant` is a run's settled breakdown (the push after the grant's transaction); `purchase`
 * is one granted Silver pack (docs/SILVER_SHOP.md SH2: the push after the receipt's transaction).
 *
 * @module
 */
import type { ArmoryItem } from "./catalog";
import type { SilverFakePrice } from "./shopServer";
import { ARMORY_CATALOG } from "./catalog";
import { ownedLevel, walletBalance, type WalletDoc } from "./doc";
import type { WalletRobuxItem } from "./passes";
import type { SilverPackId, SilverPurchaseGrant } from "./shop";
import { savedContinues } from "./continues";
import { nextGoals, type SilverGrantBreakdown, type WalletGoal, type WalletRefusal } from "./transforms";

/** One owned item on the wire: its catalogue id and the level owned (1 or more). An entry of WalletStatus `own`. */
export interface WalletOwnedEntry {
	itemId: string;
	level: number;
}

/** One equipped cosmetic on the wire: the slot and the id of the item in it. An entry of WalletStatus `equipped`. */
export interface WalletEquippedEntry {
	slot: string;
	itemId: string;
}

/** The answer to one `walletBuy` / `walletEquip`. */
export interface WalletActionResult {
	action: "buy" | "equip";
	itemId: string;
	ok: boolean;
	/** Why it was refused: a WalletRefusal, `notLoaded`, `busy` or `failed` (the DataStore call failed). */
	reason?: WalletRefusal | "notLoaded" | "busy" | "failed";
	/** A purchase: the level bought and its price. */
	level?: number;
	price?: number;
}

/** One granted Silver pack, as the buyer's client sees it (no PurchaseId: the client never needs it). */
export interface WalletPurchaseNotice {
	productId: number;
	packId: SilverPackId;
	silver: number;
	/** The balance after it. */
	balance: number;
}

/**
 * A granted Silver pack as the `wallet` push carries it (WalletStatus `purchase`): the grant without its PurchaseId.
 */
export function walletPurchaseNotice(g: Readonly<SilverPurchaseGrant>): WalletPurchaseNotice {
	return { productId: g.productId, packId: g.packId, silver: g.silver, balance: g.balance };
}

/** The `wallet` payload (server -> client). */
export interface WalletStatus {
	/** False when the join load failed (or the Studio fake says `unknown`): the Armory is greyed, the Knight only. */
	loaded: boolean;
	/** earned + bought - spent. */
	balance?: number;
	/** Silver earned by play only (never bought Silver). */
	earned?: number;
	/** Items owned (absent when none), sorted by id. */
	own?: WalletOwnedEntry[];
	/** Equipped cosmetics (absent when none), sorted by slot. */
	equipped?: WalletEquippedEntry[];
	/** Today's first-run bonus has not been paid yet (by the stored doc as this server last read it). */
	firstRunBonusOpen?: boolean;
	/** Today's Daily bonus has not been paid yet. */
	dailyBonusOpen?: boolean;
	/** The next levels to buy, cheapest first (nextGoals). */
	goals?: WalletGoal[];
	result?: WalletActionResult;
	grant?: SilverGrantBreakdown;
	/** A Silver pack just granted to this player (docs/SILVER_SHOP.md). */
	purchase?: WalletPurchaseNotice;
	/**
	 * The Silver shop exists here (docs/SILVER_SHOP.md SH3: this universe has products, or the Studio fake KV_FakeShop
	 * gives fake prices): the client shows the `+` beside the balance. Set on loaded statuses only.
	 */
	shopAvailable?: boolean;
	/** Studio's fake prices (KV_FakeShop), in pack order: the panel shows these instead of Roblox's. */
	fakePrices?: SilverFakePrice[];
	/**
	 * The Robux-only cosmetics on sale here (docs/COSMETICS.md CSD13; shared/wallet cosmeticPassStatusFields): each with
	 * its game pass, or Studio's fake price (KV_FakePasses). Set on loaded statuses only; absent or without an item:
	 * off sale here.
	 */
	robuxItems?: WalletRobuxItem[];
	/** A Robux-only cosmetic just granted to this player from its game pass (a purchase, or found owned at the join). */
	passPurchase?: WalletPassNotice;
	/**
	 * Runs this wallet has been paid for, as far as its run ring remembers (at most WALLET.runRing). The continue offer
	 * once waited for a new account's first runs by it (docs/CONTINUE.md OC12, withdrawn by docs/REWARDED_ADS.md RVD9);
	 * nothing reads it now. Absent: none.
	 */
	runsPaid?: number;
	/** Saved continues (docs/CONTINUE.md CND2, CND5): bought with Robux and not used yet. Absent: none. */
	continues?: number;
	/**
	 * The continue's developer product in this universe (shared/wallet continueStatusFields): the client prompts it.
	 * Set on loaded statuses only; absent: no continue is sold here.
	 */
	continueProduct?: number;
	/** Studio's fake continue price (KV_FakeContinue): shown instead of Roblox's, bought through `continueFakeBuy`. */
	continueFakePrice?: number;
	/**
	 * Rewarded video ads may be offered for a continue here (docs/REWARDED_ADS.md RV1; shared/wallet
	 * continueAdStatusFields). Set on loaded statuses only; absent: no ads.
	 */
	continueAds?: boolean;
	/** Studio's fake ad (KV_FakeAd): an ad is available (`fill`) or not (`noFill`); the client asks Roblox nothing. */
	continueAdFake?: "fill" | "noFill";
	/** The ad placement the client registers the ad button under (absent: Roblox's default placement). */
	continueAdPlacement?: number;
}

/** A Robux-only cosmetic granted from its game pass. `bought`: purchased now (false: found owned at the join). */
export interface WalletPassNotice {
	itemId: string;
	bought: boolean;
}

/** The status of `doc` on UTC day `day` (`loaded` false, or no doc: `{ loaded: false }` alone). */
export function walletStatusOf(
	doc: Readonly<WalletDoc> | undefined,
	loaded: boolean,
	day: number,
	catalog: ReadonlyArray<ArmoryItem> = ARMORY_CATALOG,
): WalletStatus {
	if (!loaded || doc === undefined) return { loaded: false };
	const status: WalletStatus = {
		loaded: true,
		balance: walletBalance(doc),
		earned: doc.earned,
		firstRunBonusOpen: doc.runDay === undefined || doc.runDay < day,
		dailyBonusOpen: doc.dailyDay === undefined || doc.dailyDay < day,
		goals: nextGoals(doc, undefined, catalog),
	};
	const own: WalletOwnedEntry[] = [];
	for (const [itemId] of doc.own) own.push({ itemId, level: ownedLevel(doc, itemId, catalog) });
	own.sort((a, b) => a.itemId < b.itemId);
	if (own.size() > 0) status.own = own;
	const continues = savedContinues(doc);
	if (continues > 0) status.continues = continues;
	if (doc.runs.size() > 0) status.runsPaid = doc.runs.size();
	if (doc.eq !== undefined) {
		const equipped: WalletEquippedEntry[] = [];
		for (const [slot, itemId] of doc.eq) equipped.push({ slot, itemId });
		equipped.sort((a, b) => a.slot < b.slot);
		if (equipped.size() > 0) status.equipped = equipped;
	}
	return status;
}
