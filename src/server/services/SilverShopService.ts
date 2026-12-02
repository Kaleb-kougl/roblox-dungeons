import { OnStart, Service } from "@flamework/core";
import { Janitor } from "@rbxts/janitor";
import { HttpService, MarketplaceService, Players, RunService } from "@rbxts/services";
import { serverLogger } from "server/log";
import { Events } from "server/network";
import { MAX_RUN_ID_CHARS, SlidingWindowLimiter } from "shared/run";
import {
	AD_SHOW_COMPLETED,
	AD_SHOW_ERROR,
	CONTINUE_ADS,
	CONTINUE_WALLET,
	SILVER_SHOP,
	SILVER_SHOP_FAKE_NONCE_CHARS,
	adShowResultName,
	continueAdEvent,
	continueAdPlacementFor,
	continueAdProblem,
	continueAdStatusFields,
	continueAuditRecord,
	continueGrantedEvent,
	continueOfferReportEvent,
	continueProductFor,
	continuePurchaseEvent,
	fakeAdReceipt,
	fakeContinueReceipt,
	fakeSilverReceipt,
	packPurchaseEvent,
	readContinueOfferReport,
	readSilverShopReport,
	receiptProductIdsFor,
	receiptRoute,
	silverAuditKey,
	silverAuditRecord,
	silverPackEconomyEvent,
	silverShopGrantedEvent,
	silverShopReportEvent,
	type FakeAd,
	type SilverPack,
	type SilverPurchaseGrant,
	type SilverReceipt,
	type SilverReceiptDecision,
} from "shared/wallet";
import { DataStoreKeyValue } from "./data/DataStoreKeyValue";
import { RunSessionService } from "./RunSessionService";
import { TelemetryService } from "./TelemetryService";
import { WalletService } from "./WalletService";

const log = serverLogger("SilverShop");

/**
 * The Silver shop, server side (docs/SILVER_SHOP.md SH3): Roblox developer-product receipts become Silver in the
 * wallet. Every rule is pure in shared/wallet (shop.ts: the packs, products and the receipt transform; shopServer.ts:
 * the receipt plan, the Studio fake, the audit entry); this service only wires Roblox to them.
 *
 * Receipts: when this universe has Silver products (shared/wallet SILVER_PRODUCTS), one filtered
 * `MarketplaceService:BindReceiptHandler(DeveloperProduct, handler, <every product id, retired packs included>)`, so
 * ProcessReceipt stays free for any other product. If the bind throws, ProcessReceipt is set once, here, when nothing
 * else set it (another product's receipt then answers NotProcessedYet). The handler:
 *   - defers (NotProcessedYet, no transaction) what is not a receipt, not one of our products, or arrives once
 *     BindToClose has begun (Roblox delivers it again on the buyer's next server);
 *   - otherwise runs WalletService.purchaseSilver (the wallet book: the stored doc inside UpdateAsync, the receipt ring
 *     in the same write, the per-player lock, retries), whether or not the buyer is still here (SHD4), and answers
 *     Processed only after the write committed or for a duplicate (SHD2);
 *   - after a grant: the buyer's `wallet` push with `purchase`, the IAP economy Source, the `granted` funnel event
 *     and the pack's `Purchase` (docs/SHOP_ANALYTICS.md)
 *     (only while the buyer is here: AnalyticsService needs the Player), and one best-effort audit entry in
 *     SILVER_SHOP.auditStore (never on Studio, never deciding the answer). A duplicate logs nothing.
 * BindToClose only raises the closing flag: WalletService's own BindToClose waits for receipts already running (the
 * book's `pending` counts them).
 *
 * The continue (docs/CONTINUE.md CN6, CND11): the same handler takes the continue's developer product (shared/wallet
 * CONTINUE_PRODUCTS; `receiptRoute` tells a continue's receipt from a pack's). Its receipt saves ONE continue in the
 * wallet doc (WalletService.purchaseContinue: the PurchaseId in the same write, Processed only after it committed or
 * for a duplicate), whether or not the buyer or their run is still here; then the buyer's `wallet` push (their saved
 * continues), the `granted` event and the audit entry. Using a saved continue in a run is RunSessionService's
 * `continueRun`. Remotes `continueReport` (the offer's funnel steps, logged as `ContinueOffer`) and, in Studio only,
 * `continueFakeBuy` while KV_FakeContinue gives a fake price.
 *
 * The continue's rewarded video ad (docs/REWARDED_ADS.md RV4, RVD1 / RVD2): remote `continueAd` shows ONE ad whose
 * reward is the continue's developer product (`AdService:CreateAdRewardFromDevProductId`, then
 * `ShowRewardedVideoAdAsync`, which yields until the ad ends) and answers `continueAdResult` with how it ended. It
 * grants nothing: Roblox sends a watched ad's reward as a receipt for that product (`ProductPurchaseChannel.AdReward`),
 * which the handler above saves as a continue like any other, logged as `grantedAd` and a `Purchase` paid with `ad`.
 * Refused (shared/wallet continueAdProblem) where ads are off, the run cannot take a continue, an ad is already showing
 * or a continue is saved. In Studio KV_FakeAd fakes the show and, for a watched one, the receipt.
 *
 * Remotes: `silverShopReport` (the client's funnel steps; rate limited at SILVER_SHOP.reportRate, re-read with
 * readSilverShopReport, logged as `SilverShop`, used for nothing else) and, in Studio only, `silverShopFakeBuy(packId)`
 * while KV_FakeShop gives fake prices: a fake receipt (shared/wallet fakeSilverReceipt) through the same purchase path.
 */
@Service({})
export class SilverShopService implements OnStart {
	private readonly janitor = new Janitor();
	private readonly audit = new DataStoreKeyValue(SILVER_SHOP.auditStore);
	private readonly reportLimiter = new SlidingWindowLimiter<Player>(
		SILVER_SHOP.reportRate.count,
		SILVER_SHOP.reportRate.windowSeconds,
	);
	private readonly fakeLimiter = new SlidingWindowLimiter<Player>(
		SILVER_SHOP.reportRate.count,
		SILVER_SHOP.reportRate.windowSeconds,
	);
	private readonly continueReportLimiter = new SlidingWindowLimiter<Player>(
		SILVER_SHOP.reportRate.count,
		SILVER_SHOP.reportRate.windowSeconds,
	);
	private readonly continueFakeLimiter = new SlidingWindowLimiter<Player>(
		CONTINUE_WALLET.rate.count,
		CONTINUE_WALLET.rate.windowSeconds,
	);
	private readonly adLimiter = new SlidingWindowLimiter<Player>(
		CONTINUE_ADS.rate.count,
		CONTINUE_ADS.rate.windowSeconds,
	);
	/** Players with an ad on screen (a `continueAd` that has not answered). */
	private readonly adShowing = new Set<Player>();
	/** BindToClose has begun: no new receipt transaction starts. */
	private closing = false;
	/** Studio's fake purchase ids: this server session's nonce and a counter. */
	private readonly fakeNonce = HttpService.GenerateGUID(false).sub(1, SILVER_SHOP_FAKE_NONCE_CHARS);
	private fakeSerial = 0;

	constructor(
		private readonly wallet: WalletService,
		private readonly telemetry: TelemetryService,
		private readonly runSessions: RunSessionService,
	) {}

	onStart(): void {
		game.BindToClose(() => {
			this.closing = true;
		});
		this.bindReceipts();
		this.janitor.Add(Events.silverShopReport.connect((player, raw) => this.report(player, raw)));
		this.janitor.Add(Events.silverShopFakeBuy.connect((player, packId) => this.fakeBuy(player, packId)));
		this.janitor.Add(Events.continueReport.connect((player, raw) => this.continueReport(player, raw)));
		this.janitor.Add(Events.continueFakeBuy.connect((player) => this.continueFakeBuy(player)));
		this.janitor.Add(Events.continueAd.connect((player, request) => this.continueAd(player, request)));
		this.janitor.Add(
			Players.PlayerRemoving.Connect((player) => {
				this.reportLimiter.forget(player);
				this.fakeLimiter.forget(player);
				this.continueReportLimiter.forget(player);
				this.continueFakeLimiter.forget(player);
				this.adLimiter.forget(player);
				this.adShowing.delete(player);
			}),
		);
	}

	/**
	 * The receipt handler for this universe's developer products: the Silver packs and the continue (none: no handler,
	 * nothing is sold).
	 */
	private bindReceipts(): void {
		const ids = receiptProductIdsFor(game.GameId);
		if (ids.size() === 0) {
			log.info("NO_PRODUCTS", `no Silver products for game ${game.GameId}: no receipt handler`);
			return;
		}
		const [ok, result] = pcall(() =>
			MarketplaceService.BindReceiptHandler(
				Enum.ReceiptType.DeveloperProduct,
				(info: unknown) =>
					this.onReceipt(info) === "Processed"
						? Enum.ReceiptDecision.Processed
						: Enum.ReceiptDecision.NotProcessedYet,
				ids,
			),
		);
		if (ok) {
			this.janitor.Add(result as RBXScriptConnection);
			log.info("BOUND", `receipt handler for ${ids.size()} Silver products`);
			return;
		}
		log.warn("BIND_FAILED", `BindReceiptHandler: ${tostring(result)}; falling back to ProcessReceipt`);
		if (MarketplaceService.ProcessReceipt !== undefined) {
			log.warn("NO_HANDLER", "ProcessReceipt is already set elsewhere: Silver receipts will wait unprocessed");
			return;
		}
		MarketplaceService.ProcessReceipt = (info) =>
			this.onReceipt(info) === "Processed"
				? Enum.ProductPurchaseDecision.PurchaseGranted
				: Enum.ProductPurchaseDecision.NotProcessedYet;
	}

	/** One receipt (see the class comment). Yields. */
	private onReceipt(info: unknown): SilverReceiptDecision {
		const plan = receiptRoute(info, game.GameId, this.closing);
		if (plan.kind === "continue") return this.saveContinue(plan.receipt, false);
		if (plan.kind === "defer") {
			const who = plan.receipt !== undefined ? `${plan.receipt.playerId} ${plan.receipt.purchaseId}` : "?";
			if (plan.reason === "closing") log.info("DEFERRED", `${who}: server closing`);
			else log.warn("DEFERRED", `${who}: ${plan.reason}`);
			return "NotProcessedYet";
		}
		return this.grant(plan.receipt, plan.pack, false);
	}

	/** A receipt through the wallet, then the push, telemetry and audit of a grant. Yields. */
	private grant(receipt: SilverReceipt, pack: SilverPack, fake: boolean): SilverReceiptDecision {
		const r = this.wallet.purchaseSilver(receipt, pack);
		const g = r.grant;
		if (g !== undefined) {
			log.info(
				"GRANT",
				`${receipt.playerId} ${receipt.purchaseId} ${g.packId}: +${g.silver} (balance ${g.balance})`,
			);
			this.wallet.pushPurchase(receipt.playerId, g);
			const player = Players.GetPlayerByUserId(receipt.playerId);
			if (player !== undefined) {
				this.telemetry.logEconomy(player, [silverPackEconomyEvent(g)]);
				this.telemetry.logEvents(player, [silverShopGrantedEvent(g), packPurchaseEvent(g)]);
			}
			if (!fake) task.spawn(() => this.writeAudit(receipt, g));
		} else if (r.reason === "duplicate") {
			log.info("DUPLICATE", `${receipt.playerId} ${receipt.purchaseId}: already granted`);
		} else {
			log.warn(
				"NOT_GRANTED",
				`${receipt.playerId} ${receipt.purchaseId}: ${r.reason ?? "?"}${
					r.error !== undefined ? ` (${r.error})` : ""
				}`,
			);
		}
		return r.decision;
	}

	/**
	 * A continue's receipt through the wallet (docs/CONTINUE.md CND2), then the push, telemetry and audit of a save.
	 * Yields.
	 */
	private saveContinue(receipt: SilverReceipt, fake: boolean): SilverReceiptDecision {
		const r = this.wallet.purchaseContinue(receipt);
		const saved = r.saved;
		if (saved !== undefined) {
			log.info(
				"CONTINUE",
				`${receipt.playerId} ${receipt.purchaseId}: +1 continue (saved ${saved})${
					receipt.channel === "ad" ? " from an ad" : ""
				}`,
			);
			this.wallet.pushContinues(receipt.playerId);
			const player = Players.GetPlayerByUserId(receipt.playerId);
			if (player !== undefined) {
				this.telemetry.logEvents(player, [
					continueGrantedEvent(receipt.channel),
					continuePurchaseEvent(receipt.channel),
				]);
			}
			if (!fake) task.spawn(() => this.writeContinueAudit(receipt, saved));
		} else if (r.reason === "duplicate") {
			log.info("DUPLICATE", `${receipt.playerId} ${receipt.purchaseId}: already granted`);
		} else {
			log.warn(
				"NOT_GRANTED",
				`${receipt.playerId} ${receipt.purchaseId}: ${r.reason ?? "?"}${
					r.error !== undefined ? ` (${r.error})` : ""
				}`,
			);
		}
		return r.decision;
	}

	/** The support log of a saved continue: as writeAudit (never on Studio; a failure is only logged). */
	private writeContinueAudit(receipt: SilverReceipt, saved: number): void {
		if (RunService.IsStudio()) return;
		const [ok, err] = pcall(() =>
			this.audit.set(silverAuditKey(receipt.purchaseId), continueAuditRecord(receipt, saved, os.time()), [
				receipt.playerId,
			]),
		);
		if (!ok) log.warn("AUDIT_FAILED", `${receipt.playerId} ${receipt.purchaseId}: ${tostring(err)}`);
	}

	/** `continueReport`: rate limit, re-read, log `ContinueOffer`. */
	private continueReport(player: Player, raw: unknown): void {
		if (player.Parent === undefined || !this.continueReportLimiter.tryAcquire(player, os.clock())) return;
		const report = readContinueOfferReport(raw);
		if (report === undefined) {
			log.warn("BAD_REPORT", `${player.UserId}: continueReport dropped`);
			return;
		}
		this.telemetry.logEvents(player, [continueOfferReportEvent(report)]);
	}

	/** `continueFakeBuy` (Studio only, KV_FakeContinue with a price): a fake receipt through the real save path. */
	private continueFakeBuy(player: Player): void {
		if (!RunService.IsStudio()) return;
		if (player.Parent === undefined || !this.continueFakeLimiter.tryAcquire(player, os.clock())) return;
		this.fakeSerial++;
		const receipt = fakeContinueReceipt(player.UserId, this.wallet.fakeContinue(), this.fakeNonce, this.fakeSerial);
		if (receipt === undefined) {
			log.warn("FAKE_REFUSED", `${player.UserId}: fake continue (KV_FakeContinue off)`);
			return;
		}
		this.saveContinue(receipt, true);
	}

	/**
	 * `continueAd` (docs/REWARDED_ADS.md RV4): the limiter first; then the pure checks (shared/wallet continueAdProblem
	 * over RunSessionService.continueRunProblem); then one ad, which yields until it ends; then `continueAdResult` and
	 * the `ContinueAd` event. Never a grant: a watched ad's receipt saves the continue (see the class comment).
	 */
	private continueAd(player: Player, request: unknown): void {
		if (player.Parent === undefined) return;
		const allowed = this.adLimiter.tryAcquire(player, os.clock());
		const t = typeIs(request, "table") ? (request as Record<string, unknown>) : undefined;
		const requestId = t !== undefined && typeIs(t.requestId, "number") ? t.requestId : 0;
		const runId = t !== undefined && typeIs(t.runId, "string") && t.runId.size() <= MAX_RUN_ID_CHARS ? t.runId : "";
		const answer = (result: string, seconds: number) => {
			log.info("AD", `${player.UserId} run ${runId}: ${result}`);
			if (player.Parent === undefined) return;
			Events.continueAdResult.fire(player, { requestId, runId, completed: result === AD_SHOW_COMPLETED, result });
			// A request over its budget is answered and not logged: the limiter must bound the telemetry too.
			if (allowed) this.telemetry.logEvents(player, [continueAdEvent(result, seconds)]);
		};
		if (!allowed) return answer("rate_limited", 0);
		const fake = this.wallet.fakeAd();
		const problem = continueAdProblem({
			adsOn: continueAdStatusFields(game.GameId, fake).continueAds,
			runProblem: this.runSessions.continueRunProblem(player, runId),
			showing: this.adShowing.has(player),
			saved: this.wallet.savedContinues(player.UserId),
		});
		if (problem !== undefined) return answer(problem, 0);
		this.adShowing.add(player);
		const started = os.clock();
		const result = fake !== undefined ? this.showFakeAd(player, fake) : this.showAd(player);
		this.adShowing.delete(player);
		answer(result, os.clock() - started);
	}

	/** One real ad with the continue's product as its reward: how it ended (CONTINUE_AD_RESULTS). Yields. */
	private showAd(player: Player): string {
		const product = continueProductFor(game.GameId);
		if (product === undefined) return AD_SHOW_ERROR;
		const ads = game.GetService("AdService");
		const [ok, result] = pcall(() =>
			ads.ShowRewardedVideoAdAsync(
				player,
				ads.CreateAdRewardFromDevProductId(product),
				continueAdPlacementFor(game.GameId),
			),
		);
		if (!ok) log.warn("AD_FAILED", `${player.UserId}: ${tostring(result)}`);
		return ok ? adShowResultName(result) : AD_SHOW_ERROR;
	}

	/** Studio's fake show (KV_FakeAd): waits its seconds; a watched one sends a fake ad receipt. Yields. */
	private showFakeAd(player: Player, fake: FakeAd): string {
		if (!fake.on || !fake.fill) return "AdNotReady";
		task.wait(fake.seconds);
		if (fake.mode !== "ok") return "ShowInterrupted";
		this.fakeSerial++;
		const receipt = fakeAdReceipt(player.UserId, this.fakeNonce, this.fakeSerial);
		if (receipt !== undefined) task.spawn(() => this.saveContinue(receipt, true));
		return AD_SHOW_COMPLETED;
	}

	/** The support log: one SetAsync, tagged with the buyer's UserId; never on Studio; a failure is only logged. */
	private writeAudit(receipt: SilverReceipt, g: SilverPurchaseGrant): void {
		if (RunService.IsStudio()) return;
		const [ok, err] = pcall(() =>
			this.audit.set(silverAuditKey(receipt.purchaseId), silverAuditRecord(receipt, g, os.time()), [
				receipt.playerId,
			]),
		);
		if (!ok) log.warn("AUDIT_FAILED", `${receipt.playerId} ${receipt.purchaseId}: ${tostring(err)}`);
	}

	/** `silverShopReport`: rate limit, re-read, log `SilverShop`. */
	private report(player: Player, raw: unknown): void {
		if (player.Parent === undefined || !this.reportLimiter.tryAcquire(player, os.clock())) return;
		const report = readSilverShopReport(raw);
		if (report === undefined) {
			log.warn("BAD_REPORT", `${player.UserId}: silverShopReport dropped`);
			return;
		}
		this.telemetry.logEvents(player, [silverShopReportEvent(report)]);
	}

	/** `silverShopFakeBuy` (Studio only, KV_FakeShop with prices): a fake receipt through the real purchase path. */
	private fakeBuy(player: Player, packId: unknown): void {
		if (!RunService.IsStudio()) return;
		if (player.Parent === undefined || !this.fakeLimiter.tryAcquire(player, os.clock())) return;
		this.fakeSerial++;
		const r = fakeSilverReceipt(player.UserId, packId, this.wallet.fakeShop(), this.fakeNonce, this.fakeSerial);
		if (r === undefined) {
			log.warn(
				"FAKE_REFUSED",
				`${player.UserId}: fake buy of ${tostring(packId)} (KV_FakeShop off or unknown pack)`,
			);
			return;
		}
		this.grant(r.receipt, r.pack, true);
	}
}
