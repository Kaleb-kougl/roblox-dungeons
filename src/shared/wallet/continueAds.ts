/**
 * Rewarded video ads for the continue (docs/REWARDED_ADS.md RV1 / RV2, decisions RVD1 / RVD2): a player may watch an
 * ad instead of paying Robux. Roblox delivers an ad's reward as a RECEIPT for a developer product, here the continue's
 * own (continues.ts CONTINUE_PRODUCTS), marked `ProductPurchaseChannel.AdReward` (shop.ts readSilverReceipt reads it
 * as `channel: "ad"`); the receipt saves a continue exactly as a purchase does, so nothing in this module grants
 * anything. Pure.
 *
 *   CONTINUE_AD_PLACEMENTS   the ad placement id per universe (Creator Hub > Monetization > Ads > Placements); none:
 *                            Roblox's default placement
 *   continueAdStatusFields   what the `wallet` push says: ads are on here, Studio's fake
 *   parseFakeAd              the Studio fake KV_FakeAd
 *   fakeAdReceipt            Studio's fake ad receipt (the same save path as a real one)
 *   continueAdProblem        the pure half of `continueAd`: why no ad is shown
 *   continueAdEvent          the server's `ContinueAd` event of one show
 *
 * @module
 */
import type { AnalyticsEventSpec, ContinueRefusalCode } from "shared/run";
import { WALLET_ANALYTICS_EVENT } from "./analytics";
import { CONTINUE_ADS, CONTINUE_AD_FAKE_KEYWORDS, SILVER_SHOP, WALLET } from "./config";
import { CONTINUE_PRODUCTS, continueProductFor, type ContinueProductTable } from "./continues";
import type { SilverReceipt } from "./shop";

/** Per universe (game.GameId): the rewarded video placement id of the continue offer. */
export type ContinueAdPlacementTable = ReadonlyMap<number, number>;

/**
 * The continue offer's ad placement of each universe (docs/REWARDED_ADS.md RV10). With no entry the ad is shown and
 * its opportunities are counted under Roblox's default placement.
 */
export const CONTINUE_AD_PLACEMENTS: ContinueAdPlacementTable = new Map<number, number>();

/** This universe's placement id (undefined: Roblox's default placement). */
export function continueAdPlacementFor(
	gameId: number,
	placements: ContinueAdPlacementTable = CONTINUE_AD_PLACEMENTS,
): number | undefined {
	return placements.get(gameId);
}

/** How a show ended in Studio's fake (CONTINUE_AD_FAKE_ATTRIBUTE): the ad plays to its end, or is cut short. */
export type FakeAdMode = "ok" | "fail";

/**
 * The Studio fake (CONTINUE_AD_FAKE_ATTRIBUTE): `off` (no ads), `noFill` (ads are on and none is available), or a show
 * that takes `seconds` and ends as `mode`.
 */
export type FakeAd =
	| { readonly on: false }
	| { readonly on: true; readonly fill: false }
	| { readonly on: true; readonly fill: true; readonly mode: FakeAdMode; readonly seconds: number };

/**
 * `off`, `noFill`, `ok` or `fail`, the last two with optional whole seconds (`ok 3`; default
 * CONTINUE_ADS.fakeSeconds, at most CONTINUE_ADS.watchTimeoutSec). Compared lower-cased; anything else: no fake.
 */
export function parseFakeAd(value: unknown): FakeAd | undefined {
	if (!typeIs(value, "string")) return undefined;
	const [inner] = string.match(value.lower(), "^%s*(.-)%s*$");
	const s = typeIs(inner, "string") ? inner : value.lower();
	if (s === CONTINUE_AD_FAKE_KEYWORDS.off) return { on: false };
	if (s === CONTINUE_AD_FAKE_KEYWORDS.noFill) return { on: true, fill: false };
	const [word, digits] = string.match(s, "^(%a+)%s*(%d*)$");
	if (word !== CONTINUE_AD_FAKE_KEYWORDS.ok && word !== CONTINUE_AD_FAKE_KEYWORDS.fail) return undefined;
	let seconds = CONTINUE_ADS.fakeSeconds;
	if (typeIs(digits, "string") && digits !== "") seconds = tonumber(digits) ?? seconds;
	return {
		on: true,
		fill: true,
		mode: word === CONTINUE_AD_FAKE_KEYWORDS.ok ? "ok" : "fail",
		seconds: math.clamp(seconds, 0, CONTINUE_ADS.watchTimeoutSec),
	};
}

/** The ads' part of the `wallet` push (WalletStatus.continueAds / continueAdFake / continueAdPlacement). */
export interface ContinueAdStatusFields {
	/** Ads may be offered for a continue on this server. */
	continueAds: boolean;
	/** Studio's fake is in force: `fill` an ad is available, `noFill` none is (the client asks Roblox nothing). */
	continueAdFake?: "fill" | "noFill";
	/** The placement the client registers the ad button under (absent: Roblox's default). */
	continueAdPlacement?: number;
}

/**
 * `fake` is the Studio fake in force (undefined: none, or a live server): `off` means no ads, any other fake means ads
 * whatever the switch and the product. Without a fake, ads are on where `enabled` (CONTINUE_ADS.enabled) and this
 * universe sells the continue: the ad's reward is that product.
 */
export function continueAdStatusFields(
	gameId: number,
	fake: FakeAd | undefined,
	enabled: boolean = CONTINUE_ADS.enabled,
	products: ContinueProductTable = CONTINUE_PRODUCTS,
	placements: ContinueAdPlacementTable = CONTINUE_AD_PLACEMENTS,
): ContinueAdStatusFields {
	if (fake !== undefined) {
		return fake.on ? { continueAds: true, continueAdFake: fake.fill ? "fill" : "noFill" } : { continueAds: false };
	}
	if (!enabled || continueProductFor(gameId, products) === undefined) return { continueAds: false };
	const out: ContinueAdStatusFields = { continueAds: true };
	const placement = continueAdPlacementFor(gameId, placements);
	if (placement !== undefined) out.continueAdPlacement = placement;
	return out;
}

/** The purchase id prefix of Studio's fake ad receipts (never a Roblox PurchaseId shape). */
export const CONTINUE_AD_FAKE_PURCHASE_PREFIX = "studioad_";

/**
 * A fake ad receipt for one continue (the caller checks Studio and that the fake's show ended `ok`). Undefined when
 * the id would be too long for the ring. `nonce` is the server session's, `serial` counts its fake receipts.
 */
export function fakeAdReceipt(userId: number, nonce: string, serial: number): SilverReceipt | undefined {
	const purchaseId = `${CONTINUE_AD_FAKE_PURCHASE_PREFIX}${userId}_${nonce}_${serial}`;
	if (purchaseId.size() > WALLET.maxIdChars) return undefined;
	return { purchaseId, playerId: userId, productId: 0, channel: "ad" };
}

/** The name of `Enum.ShowAdResult.ShowCompleted`: the player watched the ad to its end. */
export const AD_SHOW_COMPLETED = "ShowCompleted";

/**
 * Every `Enum.ShowAdResult` name `AdService:ShowRewardedVideoAdAsync` answers, then `Error`: the call threw or
 * answered something else.
 */
export const CONTINUE_AD_RESULTS: ReadonlyArray<string> = table.freeze([
	AD_SHOW_COMPLETED,
	"AdNotReady",
	"AdAlreadyShowing",
	"InternalError",
	"ShowInterrupted",
	"InsufficientMemory",
	"Error",
]);

/** The result name of a show that threw, or answered a name this build does not know. */
export const AD_SHOW_ERROR = "Error";

/** A show's answer as one of CONTINUE_AD_RESULTS (an enum item, its name, or anything else: `Error`). */
export function adShowResultName(value: unknown): string {
	let name: unknown = value;
	if (typeIs(value, "EnumItem")) name = value.Name;
	return typeIs(name, "string") && CONTINUE_AD_RESULTS.includes(name) ? name : AD_SHOW_ERROR;
}

/**
 * Why `continueAd` showed no ad (docs/REWARDED_ADS.md RV4): `rate_limited`; `ads_off` (no ads on this server);
 * `bad_request`, `unknown_run`, `not_solo`, `no_continues`, `maxed`, `busy` (the run cannot be continued now: shared/run
 * continueRequestProblem); `showing` (an ad is already on this player's screen); `has_saved` (the wallet holds a saved
 * continue: it is used instead, RVD5).
 */
export type ContinueAdRefusal =
	| "rate_limited"
	| "ads_off"
	| "bad_request"
	| "unknown_run"
	| "not_solo"
	| "no_continues"
	| "maxed"
	| "busy"
	| "showing"
	| "has_saved";

/** Every refusal code, in the order `continueAdProblem` checks them (after the limiter's `rate_limited`). */
export const CONTINUE_AD_REFUSALS: ReadonlyArray<ContinueAdRefusal> = table.freeze([
	"rate_limited",
	"ads_off",
	"bad_request",
	"unknown_run",
	"not_solo",
	"no_continues",
	"maxed",
	"busy",
	"showing",
	"has_saved",
]);

/** What `continueAdProblem` reads. */
export interface ContinueAdRequestState {
	/** Ads are on for this server (continueAdStatusFields). */
	readonly adsOn: boolean;
	/** shared/run continueRequestProblem of the same request: why the run cannot take a continue now. */
	readonly runProblem: ContinueRefusalCode | undefined;
	/** An ad is on this player's screen (an earlier `continueAd` has not answered). */
	readonly showing: boolean;
	/** Saved continues in the player's wallet. */
	readonly saved: number;
}

/**
 * The pure half of `continueAd`: why no ad is shown, or undefined when the server may show one. The server cannot see
 * the death yet (its submission is held while the offer is up), so these rules bound what an ad watched at any other
 * moment is worth instead: one saved continue at most, which only replaces the next ad.
 */
export function continueAdProblem(s: Readonly<ContinueAdRequestState>): ContinueAdRefusal | undefined {
	if (!s.adsOn) return "ads_off";
	const run = s.runProblem;
	if (run !== undefined) {
		// `none_saved` and `failed` come from the wallet transaction, never from the pure run check.
		return run === "none_saved" || run === "failed" || run === "rate_limited" ? "bad_request" : run;
	}
	if (s.showing) return "showing";
	if (s.saved >= 1) return "has_saved";
	return undefined;
}

/** ContinueAd's field01 values: how a show ended, then why one never started (the analytics catalogue counts them). */
export function continueAdFieldValues(): string[] {
	const out = [...CONTINUE_AD_RESULTS];
	for (const r of CONTINUE_AD_REFUSALS) out.push(r);
	return out;
}

/**
 * The server's `ContinueAd` event of one `continueAd` request (docs/REWARDED_ADS.md RV7): field01 is how the show
 * ended (CONTINUE_AD_RESULTS) or why it never started (a refusal code); the value is the seconds the show took,
 * clamped and rounded as the shop's report seconds. Analytics only: the continue comes from the receipt.
 */
export function continueAdEvent(result: string, seconds: number): AnalyticsEventSpec {
	const unit = SILVER_SHOP.reportSecondsStep;
	const s = seconds === seconds ? math.clamp(seconds, 0, SILVER_SHOP.maxReportSeconds) : 0;
	return {
		kind: "custom",
		name: WALLET_ANALYTICS_EVENT.continueAd,
		value: math.floor(s / unit + 0.5) * unit,
		fields: { field01: result },
	};
}
