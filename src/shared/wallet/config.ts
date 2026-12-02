/**
 * Wallet tunables (docs/SILVER.md "Wallet (server)", SV2 / SV3). Data only.
 *
 * @module
 */
import { SETTINGS_RETRY, type RetryPolicy } from "shared/settings";

/**
 * The stored document's version. A stored doc of another version reads as empty; a transaction over a NEWER version is
 * refused (`newerVersion`), so an old server never clobbers a newer server's wallet.
 */
export const WALLET_DOC_VERSION = 1;

/**
 * The shape of WALLET: where the wallet document is stored, the limits on what it keeps and on client requests, the
 * Studio switches, and the timings of grant retries and of the shutdown wait. Read by the server's WalletService and
 * the pure wallet modules.
 */
export interface WalletTunables {
	/** DataStore holding one WalletDoc per player, keyed by shared/settings `playerDataKey(userId)` (`u_<UserId>`). */
	readonly dataStore: string;
	/** The ring of granted run ids kept in the doc (a grant whose id is in it is a duplicate). */
	readonly runRing: number;
	/** Longest run id / item id / slot name kept or accepted (longer: dropped / refused). */
	readonly maxIdChars: number;
	/** Per-player budget for each of `requestWallet`, `walletBuy` and `walletEquip` (one limiter each). */
	readonly requestRate: { readonly count: number; readonly windowSeconds: number };
	/** Studio writes the DataStore (off: Studio transactions run on an in-memory overlay). */
	readonly writeFromStudio: boolean;
	/** The `walletEquip` item id that empties the slot. */
	readonly noItem: string;
	/** BindToClose: give up waiting for the last transactions after this many seconds (Roblox allows about 30). */
	readonly shutdownSeconds: number;
	/**
	 * A grant whose transaction failed (every retry of the DataStore call errored) waits this many seconds and is tried
	 * again, up to `grantRetryMax` more times (the run-id ring makes a retry safe), and once more at BindToClose.
	 */
	readonly grantRetrySeconds: number;
	readonly grantRetryMax: number;
	/** BindToClose: how often it re-checks the pending transactions. */
	readonly shutdownPollSeconds: number;
	/** How many next goals `nextGoals` returns by default (the next one and the one after, SVD24). */
	readonly goals: number;
}

/**
 * The wallet's tunables (see WalletTunables for each field). The store is `KV_Wallet_v1`; the last 64 run ids are kept;
 * a client may send 5 of each wallet request per 10 s; Studio does not write the DataStore; a failed grant is retried
 * every 30 s up to 10 times; shutdown waits at most 25 s.
 */
export const WALLET: WalletTunables = table.freeze({
	dataStore: "KV_Wallet_v1",
	runRing: 64,
	maxIdChars: 64,
	requestRate: table.freeze({ count: 5, windowSeconds: 10 }),
	writeFromStudio: false,
	noItem: "",
	shutdownSeconds: 25,
	grantRetrySeconds: 30,
	grantRetryMax: 10,
	shutdownPollSeconds: 0.1,
	goals: 2,
});

/** DataStore calls (the join load, each transaction): the settings policy (3 tries, waiting 1 s then 2 s). */
export const WALLET_RETRY: RetryPolicy = SETTINGS_RETRY;

/**
 * Studio-only Workspace attribute (String): a fake wallet for every player in this Studio session (transactions run on
 * it in memory; nothing is written). Ignored on live servers. Parsed by `parseFakeWallet`:
 *   "0"                                   an empty wallet
 *   "460"                                 460 Silver, nothing owned
 *   "460;vigor:2,character.archer:1"      460 Silver and those levels (`character.mage:1` owns the Mage)
 *   "unknown"                             not loaded (the Armory is greyed, the Knight only)
 *   "...;claimed"                         today's first-run and Daily bonuses already taken
 * Cosmetics (docs/COSMETICS.md CS4), in the items part:
 *   "6000;outline.azure:1*"               an item ending in `*` is owned AND equipped in its slot
 *   "6000;cosmetics"                      every cosmetic owned, none equipped
 *   "6000;dressed"                        every cosmetic owned, WALLET_FAKE_DRESSED equipped
 */
export const WALLET_FAKE_ATTRIBUTE = "KV_FakeWallet";

/** Keywords of WALLET_FAKE_ATTRIBUTE (compared lower-cased; item ids are case-sensitive). */
export const WALLET_FAKE_KEYWORDS = table.freeze({
	unknown: "unknown",
	claimed: "claimed",
	cosmetics: "cosmetics",
	dressed: "dressed",
});

/** An item entry ending in this is equipped as well as owned (KV_FakeWallet). */
export const WALLET_FAKE_EQUIP_MARK = "*";

/**
 * The `dressed` preset's equipped cosmetics (one per slot: every character's Prismatic dye, so each shows the animated
 * dye, and a colour in each other slot that reads far from the defaults).
 */
export const WALLET_FAKE_DRESSED: ReadonlyArray<string> = table.freeze([
	"dye.knight.prismatic",
	"dye.archer.prismatic",
	"dye.mage.prismatic",
	"outline.azure",
	"trail.violet",
	"spark.jade",
]);

/** The Silver shop's tunables (docs/SILVER_SHOP.md): Silver for Robux through developer products. Data only. */
export interface SilverShopTunables {
	/** Granted PurchaseIds kept in the wallet doc (`receipts`), oldest dropped first (SHD2). */
	readonly receiptRing: number;
	/** The client shows "Your Silver is on its way" after this many seconds without the grant's push. */
	readonly pendingNoticeSec: number;
	/** DataStore of the best-effort purchase audit log (key `p_<PurchaseId>`; support only, never decides a grant). */
	readonly auditStore: string;
	/** The audit log's key prefix. */
	readonly auditKeyPrefix: string;
	/** Per-player budget for `silverShopReport` (funnel telemetry). */
	readonly reportRate: { readonly count: number; readonly windowSeconds: number };
	/** A funnel report's `seconds` (prompt -> settled) is clamped to this and rounded to `reportSecondsStep`. */
	readonly maxReportSeconds: number;
	readonly reportSecondsStep: number;
}

/**
 * The Silver shop's tunables (see SilverShopTunables). The wallet keeps the last 128 granted PurchaseIds; the client
 * shows the "on its way" notice after 15 s; the audit log is the DataStore `KV_Purchases_v1`; a client may send 10
 * funnel reports per 10 s, and a reported time is capped at 600 s in 0.1 s steps.
 */
export const SILVER_SHOP: SilverShopTunables = table.freeze({
	receiptRing: 128,
	pendingNoticeSec: 15,
	auditStore: "KV_Purchases_v1",
	auditKeyPrefix: "p_",
	reportRate: table.freeze({ count: 10, windowSeconds: 10 }),
	maxReportSeconds: 600,
	reportSecondsStep: 0.1,
});

/** The Silver top-up's tunables (docs/SILVER_TOPUP.md): a `Get N Silver` button on an item the player is short for. */
export interface SilverTopUpTunables {
	/**
	 * The kill switch (TUD6): false hides every top-up button (the Armory's poor items, the character screen's locked
	 * character cards: the Archer's, the Mage's) and changes nothing else.
	 */
	readonly enabled: boolean;
}

/** The Silver top-up's tunables (see SilverTopUpTunables): on. */
export const SILVER_TOPUP: SilverTopUpTunables = table.freeze({
	enabled: true,
});

/**
 * Studio-only Workspace attribute (String): fake the shop (parseFakeShop). `off` hides it; four whole Robux prices in
 * shown-pack order (`20,55,115,265`) turn it on with those prices and grant a press straight into the Studio memory
 * store through the same transform, so the panel can be laid out before the products exist. Ignored on live servers.
 */
export const SILVER_SHOP_FAKE_ATTRIBUTE = "KV_FakeShop";

/** Keywords of SILVER_SHOP_FAKE_ATTRIBUTE (compared lower-cased). */
export const SILVER_SHOP_FAKE_KEYWORDS = table.freeze({ off: "off" });

/** The wallet side of continues (docs/CONTINUE.md CN5, CN6). Data only. */
export interface ContinueWalletTunables {
	/** PurchaseIds kept in the doc's receipt ring (the Silver shop's ring: one ring for every product). */
	readonly receiptRing: number;
	/** Use and return keys kept in the doc (`contUses`). */
	readonly useRing: number;
	/** Per-player budget for `continueRun` and Studio's `continueFakeBuy`. */
	readonly rate: { readonly count: number; readonly windowSeconds: number };
}

/**
 * The continue's wallet tunables (see ContinueWalletTunables): the receipt ring is the Silver shop's 128; the doc keeps
 * the last 32 use and return keys; a client may send 6 continue requests per 60 s.
 */
export const CONTINUE_WALLET: ContinueWalletTunables = table.freeze({
	receiptRing: SILVER_SHOP.receiptRing,
	useRing: 32,
	rate: table.freeze({ count: 6, windowSeconds: 60 }),
});

/**
 * Studio-only Workspace attribute (String): fake the continue's developer product (parseFakeContinue). `off` sells
 * none; one whole Robux price (`15`) shows the offer at that price, and a press saves a continue straight into the
 * Studio memory store through the same transform. Ignored on live servers.
 */
export const CONTINUE_FAKE_ATTRIBUTE = "KV_FakeContinue";

/** Keywords of CONTINUE_FAKE_ATTRIBUTE (compared lower-cased). */
export const CONTINUE_FAKE_KEYWORDS = table.freeze({ off: "off" });

/** Rewarded video ads for the continue (docs/REWARDED_ADS.md RV1). Data only. */
export interface ContinueAdTunables {
	/**
	 * Ads are offered where this universe sells the continue. False: no ad button anywhere (Studio's
	 * CONTINUE_AD_FAKE_ATTRIBUTE still shows a fake one).
	 */
	readonly enabled: boolean;
	/** Per-player budget for `continueAd` (each request may show one ad). */
	readonly rate: { readonly count: number; readonly windowSeconds: number };
	/**
	 * Seconds the client waits for the server's answer to `continueAd` before the offer returns to its buttons (an ad
	 * is 6 to 30 s; the answer comes when it ends).
	 */
	readonly watchTimeoutSec: number;
	/** Seconds a Studio fake show takes when CONTINUE_AD_FAKE_ATTRIBUTE names none. */
	readonly fakeSeconds: number;
}

/**
 * The continue ads' tunables (see ContinueAdTunables): on (owner, 2026-12-02, docs/REWARDED_ADS.md RV11; Roblox
 * serves an ad only once Rewarded Video serving is on in Creator Hub, RV10, and until then answers that none is
 * available, so no button shows); 4 requests per 60 s; a 90 s wait; a 3 s fake show.
 */
export const CONTINUE_ADS: ContinueAdTunables = table.freeze({
	enabled: true,
	rate: table.freeze({ count: 4, windowSeconds: 60 }),
	watchTimeoutSec: 90,
	fakeSeconds: 3,
});

/**
 * Studio-only Workspace attribute (String): fake the continue's rewarded video ad (parseFakeAd). `off`: no ads;
 * `noFill`: ads are on and none is available; `ok` / `fail`, optionally with seconds (`ok 3`): an ad is available and
 * a show takes that long, then ends watched (a fake ad receipt saves a continue through the same transform) or cut
 * short. Ignored on live servers.
 */
export const CONTINUE_AD_FAKE_ATTRIBUTE = "KV_FakeAd";

/** Keywords of CONTINUE_AD_FAKE_ATTRIBUTE (compared lower-cased). */
export const CONTINUE_AD_FAKE_KEYWORDS = table.freeze({ off: "off", noFill: "nofill", ok: "ok", fail: "fail" });

/**
 * Robux-only cosmetics (docs/COSMETICS.md CSD13): every animated cosmetic is sold through a Roblox game pass. Data only.
 */
export interface CosmeticPassTunables {
	/**
	 * PromptGamePassPurchaseFinished said purchased: the server confirms with UserOwnsGamePassAsync this many times,
	 * `verifySeconds` apart, before it grants (an unconfirmed purchase is granted at the buyer's next join instead).
	 */
	readonly verifyTries: number;
	readonly verifySeconds: number;
	/** Per-player budget for Studio's `cosmeticPassFakeBuy`. */
	readonly fakeRate: { readonly count: number; readonly windowSeconds: number };
}

/**
 * The game pass tunables (see CosmeticPassTunables): the server checks ownership up to 3 times, 2 s apart, after a
 * purchase prompt reports success; Studio's fake buy is limited to 5 per player per 10 s.
 */
export const COSMETIC_PASS: CosmeticPassTunables = table.freeze({
	verifyTries: 3,
	verifySeconds: 2,
	fakeRate: table.freeze({ count: 5, windowSeconds: 10 }),
});

/**
 * Studio-only Workspace attribute (String): fake the Robux-only cosmetics' game passes (parseFakePasses). `off` takes
 * them off sale; one whole Robux price (`299`) puts every Robux-only cosmetic on sale at that price, and a press grants
 * it straight into the Studio memory store through the same transform, so the flow can be tried before the passes
 * exist. Ignored on live servers.
 */
export const COSMETIC_PASS_FAKE_ATTRIBUTE = "KV_FakePasses";

/** Keywords of COSMETIC_PASS_FAKE_ATTRIBUTE (compared lower-cased). */
export const COSMETIC_PASS_FAKE_KEYWORDS = table.freeze({ off: "off" });
