import { Controller, OnStart } from "@flamework/core";
import { Janitor } from "@rbxts/janitor";
import { MarketplaceService, Players, RunService, Workspace } from "@rbxts/services";
import { logInfo, logWarn } from "client/log";
import { Events } from "client/network";
import { clientStore, selectJuice, selectWallet, type ContinueOfferFacts } from "client/store";
import type { ContinueAdReply, ContinueRunReply } from "shared/network";
import { ContinueOfferFlow, type ContinueOfferEnd, type LiveRun } from "shared/play";
import { continuesLeftOf } from "shared/sim";
import { CONTINUE_KEYS } from "shared/theme";
import { SFX } from "shared/view/audio";
import {
	CONTINUE_VIEW,
	PROGRESSION_VIEW,
	adOnlyContinueStat,
	continueOfferKind,
	continueStat,
	continueStatPercent,
	forcedContinueStat,
	type ContinueOfferKind,
	type ContinueStat,
} from "shared/view/hud";
import type { ContinueClientStep, WalletStatus } from "shared/wallet";
import { AudioController } from "../audio/AudioController";
import { SimController, type RunContext } from "../game/SimController";

/** The funnel step of an offer that ended without a continue (`cancelled`: the run was left; nothing is reported). */
const END_STEPS: { readonly [K in ContinueOfferEnd]?: ContinueClientStep } = {
	declined: "declined",
	restarted: "restarted",
	saved: "saved",
	refused: "refused",
};

/**
 * The continue offer in the client (docs/CONTINUE.md CN4 / CN8): a second life at a solo death, bought with Robux. The
 * rules are pure (shared/play ContinueOfferFlow: the flow; shared/view/hud continueOffer.ts: the stat and the gates);
 * the server owns every continue (a receipt saves one in the wallet, `continueRun` takes one for the run). This
 * controller only follows them:
 *
 *   gate      registered with SimController (ContinueGate): on a solo death's frame it decides whether the death gets
 *             an offer (continueOfferEligible: the Options switch, a ranked solo run with a continue left, the wallet,
 *             a saved continue or a known price, the stat, the account's first runs); while the flow runs SimController
 *             holds the death's submission (no run-over panel, jingle or recap) and, once the panel is up, the world.
 *   price     at each run start, once per session: MarketplaceService:GetProductInfoAsync on the wallet push's
 *             `continueProduct` (`PriceInRobux`, Roblox's price for this player, never hard-coded: CND12), or Studio's
 *             `continueFakePrice`. Never read at the death: no price, no offer (unless a continue is saved).
 *   buy       `buy()` (the panel's Continue): with a saved continue `continueRun` at once; otherwise
 *             PromptProductPurchase (Studio's fake: `continueFakeBuy`). PromptProductPurchaseFinished only moves the
 *             flow (never a grant); the wallet's push with the saved continue sends `continueRun`.
 *   resume    `continueResult` ok: LiveRun.requestContinue (the next frame steps the continue tick; the player stands
 *             up where they fell). A refusal, or 20 s without an answer, ends the offer: the death is submitted and the
 *             run-over panel shows as on any death, with its jingle; a continue bought and not used stays saved (a
 *             toast says so).
 *   ad        docs/REWARDED_ADS.md RV6: where ads are on (the wallet push's `continueAds`) and no continue is saved, the
 *             death's frame asks Roblox once whether a rewarded video ad is available
 *             (AdService:GetAdAvailabilityNowAsync; Studio's KV_FakeAd answers instead). `watchAd()` (the panel's
 *             `Watch an ad`) sends `continueAd`; the server shows the ad and answers `continueAdResult`. A watched
 *             ad's reward arrives as the wallet's push with a saved continue, which is used exactly as a bought one.
 *             A death the Robux offer does not cover gets a panel only for an available ad (continueOfferKind
 *             `adOnly`); with none it is a plain run over.
 * Every step reports a `continueReport` funnel step with the stat's kind and percent and the seconds on the panel.
 */
@Controller({})
export class ContinueController implements OnStart {
	private readonly janitor = new Janitor();
	private readonly flow = new ContinueOfferFlow();
	/** The current offer's stat (set on the death's frame). */
	private stat: ContinueStat | undefined;
	/** Roblox's price for the product it was read for (the session's; undefined: not read). */
	private price: number | undefined;
	private pricedProduct: number | undefined;
	private reading = false;
	/** What the panel last showed (a store dispatch only on change). */
	private shownArmed = false;
	private shownWorking = false;
	/** Counts deaths handled: an availability answer of an earlier death is dropped. */
	private adSerial = 0;
	/** This offer's `adShown` step was reported. */
	private adReported = false;
	/** Toast serials: negative, so they never meet SimController's (positive) toast ids. */
	private toastSerial = 0;

	constructor(private readonly sim: SimController, private readonly audio: AudioController) {}

	onStart(): void {
		this.sim.setContinueGate({
			before: (_ctx, run) => this.before(run),
			death: (ctx, run) => this.death(ctx, run),
			resumed: () => this.resumed(),
			released: () => this.released(),
			cancel: (restart) => this.flow.cancel(restart ? "restarted" : "cancelled"),
		});
		this.sim.onRunStarted(() => {
			this.flow.reset();
			this.hide();
			this.readPrice(selectWallet(clientStore.getState()));
		});
		this.sim.onRunExited(() => {
			this.flow.reset();
			this.hide();
		});
		this.janitor.Add(Events.wallet.connect((status) => this.onWallet(status)));
		this.janitor.Add(Events.continueResult.connect((reply) => this.onResult(reply)));
		this.janitor.Add(Events.continueAdResult.connect((reply) => this.onAdResult(reply)));
		this.janitor.Add(
			MarketplaceService.PromptProductPurchaseFinished.Connect((userId, productId, purchased) => {
				if (userId !== Players.LocalPlayer.UserId) return;
				if (productId !== selectWallet(clientStore.getState())?.continueProduct) return;
				this.onPromptFinished(purchased);
			}),
		);
	}

	/** The panel's Continue (see the class comment). */
	buy(): void {
		const now = os.clock();
		const status = selectWallet(clientStore.getState());
		const effect = this.flow.press(now, status?.continues ?? 0);
		if (effect === "use") {
			this.report("usedSaved");
			this.sendUse();
		} else if (effect === "prompt") {
			this.report("prompted");
			const product = status?.continueProduct;
			if (status?.continueFakePrice !== undefined) {
				logInfo("[Continue] fake buy (KV_FakeContinue)");
				// Studio's fake has no prompt: the press is the purchase.
				this.onPromptFinished(true);
				Events.continueFakeBuy.fire();
			} else if (product !== undefined) {
				logInfo(`[Continue] prompt (product ${product})`);
				MarketplaceService.PromptProductPurchase(Players.LocalPlayer, product);
			} else this.onPromptFinished(false);
		}
		this.refresh(now);
	}

	/** The panel's `Watch an ad`: the server shows one rewarded video ad (see the class comment). */
	watchAd(): void {
		const now = os.clock();
		const status = selectWallet(clientStore.getState());
		const runId = this.sim.getContext()?.runId;
		if (runId !== undefined && this.flow.pressAd(now, status?.continues ?? 0) === "ad") {
			this.report("adPressed");
			logInfo("[Continue] ad requested");
			Events.continueAd.fire({ requestId: this.flow.adRequestId, runId });
		}
		this.refresh(now);
	}

	/** The panel's Give up (also B / Esc): the run is over, as on any death. */
	giveUp(): void {
		if (this.flow.giveUp()) this.hide();
	}

	// --- SimController's gate ------------------------------------------------------------------

	/** Before a solo frame: the flow's clock; true while the world holds still. */
	private before(run: LiveRun): boolean {
		const flow = this.flow;
		if (!flow.holdsRun()) return false;
		const now = os.clock();
		const was = flow.phase;
		flow.tick(now);
		if (flow.phase !== was) {
			if (flow.phase === "offered") this.open(now);
			else if (flow.phase === "ended") this.hide();
		}
		this.refresh(now);
		const still = flow.freezesRun();
		// A pause toggled in the death's first moments would put the pause overlay under the offer.
		if (still && run.isPaused()) run.setPaused(false);
		return still;
	}

	/** After a solo frame whose run is dead and not submitted: true while the offer holds the death. */
	private death(ctx: RunContext, run: LiveRun): boolean {
		const flow = this.flow;
		if (flow.phase !== "idle") return flow.holdsRun();
		const kind = this.offerKind(ctx, run);
		this.adSerial++;
		this.adReported = false;
		const held = flow.death(os.clock(), kind !== "none", kind === "adOnly");
		if (!held) return false;
		this.askAd(this.adSerial);
		// An ad-only offer that already knows there is no ad never held the death: a plain run over, as before ads.
		if (!flow.holdsRun()) flow.acknowledge();
		return flow.holdsRun();
	}

	/**
	 * Asks once whether a rewarded video ad is available for the offer that just began (docs/REWARDED_ADS.md RVD6):
	 * only where ads are on and no continue is saved. Studio's fake answers at once; Roblox's answer is fed to the flow
	 * when it comes, unless another death has been handled since. A failed call is "no ad".
	 */
	private askAd(serial: number): void {
		const status = selectWallet(clientStore.getState());
		if (status?.continueAds !== true || (status.continues ?? 0) >= 1) {
			this.flow.adAvailability(false);
			return;
		}
		if (status.continueAdFake !== undefined) {
			this.flow.adAvailability(status.continueAdFake === "fill");
			return;
		}
		task.spawn(() => {
			const [ok, result] = pcall(() =>
				game.GetService("AdService").GetAdAvailabilityNowAsync(Enum.AdFormat.RewardedVideo),
			);
			const answer =
				ok && typeIs(result, "table")
					? (result as { AdAvailabilityResult?: unknown }).AdAvailabilityResult
					: undefined;
			const available = answer === Enum.AdAvailabilityResult.IsAvailable;
			if (!available) logInfo(`[Continue] no ad: ${ok ? tostring(answer) : tostring(result)}`);
			if (serial !== this.adSerial) return;
			this.flow.adAvailability(available);
			this.refresh(os.clock());
		});
	}

	/** The death's stat and which offer it gets (shared/view/hud continueOfferKind). */
	private offerKind(ctx: RunContext, run: LiveRun): ContinueOfferKind {
		const state = clientStore.getState();
		const status = selectWallet(state);
		const score = run.state.score?.total ?? 0;
		const floor = run.state.endless?.floor ?? 0;
		const baseline = state.records.baselineRun === ctx.counter ? state.records.baseline : undefined;
		const forced =
			RunService.IsStudio() && Workspace.GetAttribute(CONTINUE_VIEW.debugAttribute) === CONTINUE_VIEW.debugOffer;
		let stat = baseline !== undefined ? continueStat(baseline, score, floor) : undefined;
		if (stat === undefined && forced) stat = forcedContinueStat(score, floor);
		const kind = continueOfferKind(
			{
				stat,
				settingOn: selectJuice(state).continueOffer,
				rankedSolo: ctx.runId !== undefined && ctx.coop === undefined && !ctx.tutorial && !ctx.dev,
				continuesLeft: continuesLeftOf(run.state),
				walletLoaded: status?.loaded === true,
				saved: status?.continues ?? 0,
				price: this.priceFor(status),
				runsPaid: status?.runsPaid ?? 0,
				forced,
			},
			status?.continueAds === true,
		);
		// An ad-only offer shows the same honest numbers without the Robux offer's gates.
		this.stat = kind === "adOnly" ? adOnlyContinueStat(baseline, score, floor) : stat;
		return kind;
	}

	/** The run stepped its continue tick: the player is back. */
	private resumed(): void {
		this.flow.resumed();
		this.hide();
		this.report("resumed");
		logInfo("[Continue] the run continues");
	}

	/** The held death was submitted: the run is over now (the run-over panel, with the jingle the mapper held). */
	private released(): void {
		const why = this.flow.ending;
		const step = why !== undefined ? END_STEPS[why] : undefined;
		if (step !== undefined) this.report(step);
		this.flow.acknowledge();
		this.hide();
		// A restart or a leave starts something else at once: no game-over jingle over it.
		if (why === "restarted" || why === "cancelled") return;
		this.audio.playRunOverJingle();
		if (why !== "saved") return;
		this.toastSerial++;
		clientStore.pushToast(
			{ id: -this.toastSerial, key: CONTINUE_KEYS.saved, until: os.clock() + CONTINUE_VIEW.savedToastSec },
			PROGRESSION_VIEW.maxToasts,
		);
	}

	// --- the server and Roblox -----------------------------------------------------------------

	private onPromptFinished(purchased: boolean): void {
		const now = os.clock();
		const was = this.flow.phase;
		this.flow.promptFinished(now, purchased);
		if (this.flow.phase !== was) this.report(purchased ? "bought" : "cancelled");
		this.refresh(now);
	}

	private onWallet(status: WalletStatus): void {
		const now = os.clock();
		this.readPrice(status);
		if (this.flow.walletContinues(now, status.continues ?? 0) === "use") this.sendUse();
		this.refresh(now, status);
	}

	private sendUse(): void {
		const runId = this.sim.getContext()?.runId;
		if (runId === undefined) {
			this.flow.cancel("refused");
			return;
		}
		Events.continueRun.fire({ requestId: this.flow.requestId, runId });
	}

	/** `continueAdResult`: a watched ad waits for its receipt's wallet push; any other ending returns to the panel. */
	private onAdResult(reply: ContinueAdReply): void {
		const now = os.clock();
		const was = this.flow.phase;
		this.flow.adFinished(now, reply.requestId, reply.completed);
		if (was === "watching" && this.flow.phase !== was) this.report(reply.completed ? "adCompleted" : "adFailed");
		if (!reply.completed) logInfo(`[Continue] ad not watched: ${reply.result}`);
		this.refresh(now);
	}

	private onResult(reply: ContinueRunReply): void {
		const effect = this.flow.result(reply.requestId, reply.ok);
		if (!reply.ok) logWarn(`[Continue] refused: ${reply.code ?? "?"}`);
		if (effect === "resume") {
			const live = this.sim.getContext()?.live;
			if (live !== undefined && live.requestContinue()) this.audio.playUi(SFX.shopBuy);
			else this.flow.cancel("refused");
		}
		if (!this.flow.panelShown()) this.hide();
		else this.refresh(os.clock());
	}

	// --- the panel -----------------------------------------------------------------------------

	private open(now: number): void {
		const stat = this.stat;
		if (stat === undefined) return;
		this.shownArmed = false;
		this.shownWorking = false;
		clientStore.showContinueOffer(this.facts(stat, now, selectWallet(clientStore.getState())), now);
		this.report("shown");
	}

	/** The panel follows the flow and the wallet (a dispatch only when something it shows changed). */
	private refresh(now: number, status = selectWallet(clientStore.getState())): void {
		const stat = this.stat;
		const shown = clientStore.getState().continueOffer.facts;
		if (stat === undefined || shown === undefined || !this.flow.panelShown()) return;
		const facts = this.facts(stat, now, status);
		if (facts.ad.ready && !this.adReported) {
			this.adReported = true;
			this.report("adShown");
		}
		if (
			facts.armed === shown.armed &&
			facts.working === shown.working &&
			facts.saved === shown.saved &&
			facts.price === shown.price &&
			facts.ad.ready === shown.ad.ready &&
			facts.ad.spent === shown.ad.spent &&
			facts.ad.watching === shown.ad.watching
		)
			return;
		clientStore.setContinueOfferFacts(facts);
	}

	private facts(stat: ContinueStat, now: number, status: WalletStatus | undefined): ContinueOfferFacts {
		return {
			stat,
			saved: status?.continues ?? 0,
			price: this.priceFor(status),
			armed: this.flow.armed(now),
			working: this.flow.working(),
			ad: {
				adOnly: this.flow.isAdOnly(),
				ready: this.flow.adReady(),
				spent: this.flow.adSpent(),
				watching: this.flow.watching(),
			},
		};
	}

	private hide(): void {
		clientStore.hideContinueOffer();
	}

	// --- the price -----------------------------------------------------------------------------

	/** Studio's fake price, else Roblox's price as read for this universe's product (undefined: none, or not read). */
	private priceFor(status: WalletStatus | undefined): number | undefined {
		if (status === undefined || !status.loaded) return undefined;
		if (status.continueFakePrice !== undefined) return status.continueFakePrice;
		const product = status.continueProduct;
		return product !== undefined && product === this.pricedProduct ? this.price : undefined;
	}

	/** Reads Roblox's price for the continue's product once per session (again after a failed read). */
	private readPrice(status: WalletStatus | undefined): void {
		const product = status?.loaded === true ? status.continueProduct : undefined;
		if (product === undefined || this.reading || (this.pricedProduct === product && this.price !== undefined))
			return;
		this.reading = true;
		task.spawn(() => {
			const [ok, info] = pcall(() => MarketplaceService.GetProductInfoAsync(product, Enum.InfoType.Product));
			const robux = ok && typeIs(info, "table") ? (info as { PriceInRobux?: unknown }).PriceInRobux : undefined;
			this.reading = false;
			if (typeIs(robux, "number") && robux >= 0) {
				this.pricedProduct = product;
				this.price = robux;
			} else logWarn(`[Continue] no price (product ${product}): ${ok ? "no PriceInRobux" : info}`);
		});
	}

	private report(step: ContinueClientStep): void {
		const stat = this.stat;
		if (stat === undefined) return;
		const percent = continueStatPercent(stat);
		const seconds = this.flow.shownFor(os.clock());
		Events.continueReport.fire(
			percent !== undefined ? { step, stat: stat.kind, percent, seconds } : { step, stat: stat.kind, seconds },
		);
	}
}
