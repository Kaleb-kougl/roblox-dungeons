import { Controller, OnStart } from "@flamework/core";
import { Janitor } from "@rbxts/janitor";
import { MarketplaceService, Players, RunService } from "@rbxts/services";
import { clientLogger, logInfo, logWarn } from "client/log";
import { Events } from "client/network";
import { clientStore, shownTopUpTargets, type ClientState } from "client/store";
import { SHOWN_CHARACTERS } from "shared/characters";
import { SFX } from "shared/view/audio";
import {
	MENU_VIEW,
	PRICE_FAILED,
	PRICE_LOADING,
	SILVER_SHOP_VIEW,
	characterLockState,
	characterTopUpShown,
	fakeShopPrices,
	pendingTopUpShown,
	priceReady,
	sameTopUpTarget,
	shopAddedStep,
	shopClose,
	shopNoticeShown,
	shopOpen,
	shopPendingTimeout,
	shopPrompt,
	shopPromptFinished,
	shopPurchaseArrived,
	shopReportFrom,
	shopTopUp,
	silverShopEntryShown,
	topUpOfferNow,
	topUpPacks,
	topUpShopOn,
	type SilverShopFlow,
	type SilverShopStepReport,
	type SilverTopUpOffer,
} from "shared/view/menu";
import { SILVER_SHOP_KEYS, type StringVars } from "shared/theme";
import {
	SILVER_SHOP,
	shownSilverProducts,
	type SilverPackId,
	type SilverShopFrom,
	type SilverShopPanelFrom,
	type SilverShopReport,
	type SilverTopUpFrom,
	type WalletPurchaseNotice,
	type WalletStatus,
} from "shared/wallet";
import { AudioController } from "../audio/AudioController";

/**
 * The Silver shop in the client (docs/SILVER_SHOP.md SH5): the Get Silver panel's flow over the store's `silverShop`
 * slice (the rules are pure in shared/view/menu silverShop.ts). The server owns every grant; this controller only
 * opens Roblox's prompt and follows it:
 *
 *   open      `open(from)` (the `+` beside the Armory's or the main menu's Silver balance, nothing else, SHD5): the panel,
 *             a `opened` funnel step, and on the session's first open the prices: Studio's fake prices
 *             (WalletStatus.fakePrices) or MarketplaceService:GetProductInfoAsync per shown product (`PriceInRobux`,
 *             Roblox's price for this player, never hard-coded: SHD8). A failed read leaves that card `Unavailable`
 *             (one `pricesFailed` step); a later open reads the failed ones again.
 *   buy       `buy(packId)`: one purchase at a time. PromptProductPurchase on the pack's product, or, with Studio's
 *             fake prices, `silverShopFakeBuy` (granted by the server through the same receipt path).
 *   prompt    PromptProductPurchaseFinished (this player's) only moves the pending state (bought / cancelled): it is
 *             never a grant (Roblox: do not use it to process purchases).
 *   grant     the `wallet` push's `purchase` settles a matching pending purchase (before or after the prompt closed),
 *             plays sfx.silver.gain, shows `+N Silver` on its card, or a notice toast with the panel closed (a grant
 *             from an earlier session too). `Your Silver is on its way` after SILVER_SHOP.pendingNoticeSec.
 *   timeout   a prompt Roblox never answers is dropped after SILVER_SHOP_VIEW.promptTimeoutSec, a bought purchase
 *             whose grant never pushes after boughtTimeoutSec (a `Your Silver is on its way` toast): the cards and
 *             buttons are never busy for the rest of the session; a late grant still lands.
 *   hidden    the panel closes when the wallet stops showing the `+` (unloaded, shop off).
 *   top-up    `topUp(offer)` (docs/SILVER_TOPUP.md: an Armory item's or the locked Archer card's `Get N Silver`, a plain
 *             press, TUD4): the same one-at-a-time purchase as a card's, with the item it buys toward, the panel closed.
 *             Its grant only adds Silver (TUD3: nothing is bought); with its item still on screen (the screens say
 *             which top-up targets they show) it shows as `Silver added: hold to buy` under the item's hold instead of
 *             a toast. A press is checked against the wallet as it is (topUpOfferNow). The prices are read
 *             (ensurePrices: the same once-a-session read as the panel's) when the Armory opens with the top-up on
 *             and when the character screen shows a card with a top-up.
 * Every step that matters reports a `silverShopReport` funnel step (opened / prompted / bought / cancelled / settled /
 * pricesFailed with where it opened from, the pack and, settled, the seconds since the prompt).
 */
@Controller({})
export class SilverShopController implements OnStart {
	private readonly janitor = new Janitor();
	/** The session read the prices once (re-read only the failed ones). */
	private pricesRead = false;
	private reading = false;
	/** Toast serials: negative, so they never meet LobbyController's (positive) notice ids. */
	private toastSerial = 0;
	private readonly log = clientLogger("SilverShop");

	constructor(private readonly audio: AudioController) {}

	onStart(): void {
		this.janitor.Add(Events.wallet.connect((status) => this.onWallet(status)));
		this.janitor.Add(
			MarketplaceService.PromptProductPurchaseFinished.Connect((userId, productId, purchased) => {
				if (userId !== Players.LocalPlayer.UserId) return;
				this.onPromptFinished(productId, purchased);
			}),
		);
		this.janitor.Add(RunService.Heartbeat.Connect(() => this.tick()));
		// docs/SILVER_TOPUP.md: a screen that shows a top-up button wants the packs' prices.
		this.janitor.Add(
			clientStore.subscribe(
				(st: ClientState) => this.topUpPricesWanted(st),
				(from, prev) => {
					if (from !== undefined && from !== prev) this.ensurePrices(from);
				},
			),
		);
	}

	/** The `+` beside a Silver balance: the panel opens over that screen. */
	open(from: SilverShopPanelFrom): void {
		const st = clientStore.getState();
		if (!silverShopEntryShown(st.wallet.status)) return;
		if (st.silverShop.flow.open) return;
		this.setFlow(shopOpen(st.silverShop.flow, from));
		this.report({ step: "opened", from });
		this.readPrices(st.wallet.status);
	}

	close(): void {
		const flow = clientStore.getState().silverShop.flow;
		if (flow.open) this.setFlow(shopClose(flow));
	}

	/** A card pressed: Roblox's purchase prompt for the pack (Studio's fake: the fake buy). */
	buy(packId: SilverPackId): void {
		const st = clientStore.getState();
		const flow = st.silverShop.flow;
		const product = this.productOf(st.wallet.status, packId);
		if (product === undefined) return;
		const productId = product.id;
		const prompted = shopPrompt(flow, packId, productId, os.clock());
		if (prompted === undefined) return;
		this.setFlow(prompted);
		this.report({ step: "prompted", from: flow.from ?? "mainMenu", pack: packId });
		this.prompt(packId, productId);
	}

	/**
	 * A top-up button pressed (docs/SILVER_TOPUP.md): Roblox's purchase prompt for the offer's pack (Studio's fake: the
	 * fake buy), the pending purchase keeping the item it buys toward. Nothing while the top-up is off, the item is not
	 * on screen (its screen says which targets it shows), the offer no longer matches the wallet as it is now
	 * (topUpOfferNow: another pack, or no shortfall left), the pack's price is not known (OC5: the button reads `...` /
	 * `Unavailable`) or another purchase is pending. Never buys the item.
	 */
	topUp(pressed: Readonly<SilverTopUpOffer>): void {
		const st = clientStore.getState();
		const status = st.wallet.status;
		if (!topUpShopOn(status)) return;
		const shown = shownTopUpTargets(st.silverShop.shown);
		if (!shown.some((t) => sameTopUpTarget(t, pressed.target))) return;
		const offer = topUpOfferNow(status, pressed.target, topUpPacks(status, game.GameId));
		if (offer === undefined || offer.packId !== pressed.packId) return;
		if (st.silverShop.prices.get(offer.packId)?.kind !== "ready") return;
		const product = this.productOf(st.wallet.status, offer.packId);
		if (product === undefined) return;
		const productId = product.id;
		const prompted = shopTopUp(st.silverShop.flow, offer.packId, productId, offer.target, os.clock());
		if (prompted === undefined) return;
		this.setFlow(prompted);
		this.report({ step: "prompted", from: offer.target.from, pack: offer.packId });
		const t = offer.target;
		this.log.info("TOPUP", `${offer.packId} toward ${t.itemId} level ${t.level} (${t.from})`);
		this.prompt(offer.packId, productId);
	}

	/**
	 * Reads the packs' prices for a top-up button (`from`: where it shows): the panel's once-a-session read, shared with
	 * it (the failed ones are read again, the ready ones kept; Studio's fake prices at once).
	 */
	ensurePrices(from: SilverTopUpFrom): void {
		this.readPrices(clientStore.getState().wallet.status, from);
	}

	/**
	 * The pack's developer product here: `{ id: undefined }` with Studio's fake prices (no product, the fake buy), the
	 * product id otherwise, or undefined when this universe has none for the pack.
	 */
	private productOf(
		status: WalletStatus | undefined,
		packId: SilverPackId,
	): { readonly id: number | undefined } | undefined {
		if (fakeShopPrices(status) !== undefined) return { id: undefined };
		const id = shownSilverProducts(game.GameId).find((e) => e.pack.id === packId)?.productId;
		return id !== undefined ? { id } : undefined;
	}

	/** Roblox's prompt for the pending purchase's pack, or Studio's fake buy (`productId` undefined). */
	private prompt(packId: SilverPackId, productId: number | undefined): void {
		if (productId === undefined) {
			logInfo(`[SilverShop] fake buy ${packId} (KV_FakeShop)`);
			// Studio's fake shop has no prompt: the press is the purchase, so the pending purchase is bought at once.
			this.onPromptFinished(undefined, true);
			Events.silverShopFakeBuy.fire(packId);
			return;
		}
		logInfo(`[SilverShop] prompt ${packId} (product ${productId})`);
		MarketplaceService.PromptProductPurchase(Players.LocalPlayer, productId);
	}

	private onPromptFinished(productId: number | undefined, purchased: boolean): void {
		const flow = clientStore.getState().silverShop.flow;
		const done = shopPromptFinished(flow, productId, purchased, os.clock());
		if (done.flow === flow) return;
		this.setFlow(done.flow);
		this.reportStep(done.report, flow);
	}

	private onWallet(status: WalletStatus): void {
		const notice = status.purchase;
		if (notice !== undefined) this.onPurchase(notice);
		// The `+` went away (the wallet unloaded, the shop turned off): the panel goes with it.
		if (status.loaded && !silverShopEntryShown(status)) this.close();
	}

	private onPurchase(n: WalletPurchaseNotice): void {
		const st = clientStore.getState();
		const flow = st.silverShop.flow;
		// docs/SILVER_TOPUP.md: a top-up's grant shows under its item's hold while that item is on screen.
		const targetShown = pendingTopUpShown(flow, shownTopUpTargets(st.silverShop.shown));
		const a = shopPurchaseArrived(flow, n, os.clock(), targetShown);
		this.setFlow(a.flow);
		this.reportStep(a.report, flow);
		this.audio.playUi(SFX.silverGain);
		logInfo(`[SilverShop] +${n.silver} Silver (${n.packId}), balance ${n.balance}`);
		if (a.toast) this.toast(SILVER_SHOP_KEYS.added, { silver: n.silver });
	}

	/** A notice toast (MENU_VIEW notices) for SILVER_SHOP_VIEW.toastSec. */
	private toast(key: string, vars?: StringVars): void {
		this.toastSerial++;
		clientStore.pushLobbyNotice(
			{ id: -this.toastSerial, key, vars, until: os.clock() + SILVER_SHOP_VIEW.toastSec },
			MENU_VIEW.maxNotices,
		);
	}

	/** Per frame, cheap: the on-its-way notice and the end of a grant's moment on its card (dispatched on change). */
	private tick(): void {
		const st = clientStore.getState().silverShop;
		const now = os.clock();
		// A purchase Roblox never answered, or a grant never pushed, stops keeping the buttons busy (SILVER_SHOP_VIEW).
		const late = shopPendingTimeout(st.flow, now);
		if (late !== undefined) {
			this.setFlow(late.flow);
			this.log.info("PENDING_DROPPED", late.toast ? "bought, no grant pushed yet" : "the prompt never answered");
			if (late.toast) this.toast(SILVER_SHOP_KEYS.onItsWay);
			return;
		}
		const notice = shopNoticeShown(st.flow, now, SILVER_SHOP.pendingNoticeSec);
		if (notice !== st.notice) clientStore.setSilverShopNotice(notice);
		const added = shopAddedStep(st.flow, now);
		if (added !== undefined) this.setFlow(added);
	}

	/**
	 * Where a top-up button that wants the prices shows now (docs/SILVER_TOPUP.md), or undefined: the Armory with the
	 * top-up on, or the character screen (not from the tutorial outro) with a card that offers one. Cheap for every other
	 * state (the store calls it on each change).
	 */
	private topUpPricesWanted(st: ClientState): SilverTopUpFrom | undefined {
		const screen = st.menu.nav.screen;
		if (screen !== "armory" && screen !== "character") return undefined;
		const status = st.wallet.status;
		if (!topUpShopOn(status)) return undefined;
		if (screen === "armory") return "armoryItem";
		const ch = st.menu.character;
		if (ch === undefined || !characterTopUpShown(ch.origin)) return undefined;
		const packs = topUpPacks(status, game.GameId);
		// The screen's cards only (docs/MAGE.md MG6: SHOWN_CHARACTERS, not the Mage before MG7).
		for (const id of SHOWN_CHARACTERS) {
			const lock = characterLockState(id, status, true, packs);
			if (lock.kind === "locked" && lock.topUp !== undefined) return "characterCard";
		}
		return undefined;
	}

	private readPrices(status: WalletStatus | undefined, from?: SilverShopFrom): void {
		const fake = fakeShopPrices(status);
		if (fake !== undefined) {
			clientStore.setSilverShopPrices(fake);
			return;
		}
		if (this.reading) return;
		const prices = clientStore.getState().silverShop.prices;
		const todo = shownSilverProducts(game.GameId).filter((e) => {
			const p = prices.get(e.pack.id);
			return !this.pricesRead || p === undefined || p.kind === "failed";
		});
		if (todo.size() === 0) return;
		this.reading = true;
		for (const e of todo) clientStore.setSilverShopPrice(e.pack.id, PRICE_LOADING);
		task.spawn(() => {
			let failed = false;
			for (const e of todo) {
				const [ok, info] = pcall(() =>
					MarketplaceService.GetProductInfoAsync(e.productId, Enum.InfoType.Product),
				);
				const robux =
					ok && typeIs(info, "table") ? (info as { PriceInRobux?: unknown }).PriceInRobux : undefined;
				if (typeIs(robux, "number") && robux >= 0) clientStore.setSilverShopPrice(e.pack.id, priceReady(robux));
				else {
					failed = true;
					clientStore.setSilverShopPrice(e.pack.id, PRICE_FAILED);
					logWarn(
						`[SilverShop] no price for ${e.pack.id} (product ${e.productId}): ${
							ok ? "no PriceInRobux" : info
						}`,
					);
				}
			}
			this.pricesRead = true;
			this.reading = false;
			if (failed)
				this.report({
					step: "pricesFailed",
					from: from ?? clientStore.getState().silverShop.flow.from ?? "mainMenu",
				});
		});
	}

	private setFlow(flow: SilverShopFlow): void {
		clientStore.setSilverShopFlow(flow);
	}

	private reportStep(r: SilverShopStepReport | undefined, before: SilverShopFlow): void {
		if (r === undefined) return;
		const report: SilverShopReport = { step: r.step, from: shopReportFrom(before), pack: r.pack };
		if (r.seconds !== undefined) report.seconds = r.seconds;
		this.report(report);
	}

	private report(r: SilverShopReport): void {
		Events.silverShopReport.fire(r);
	}
}
