/**
 * The continue offer's flow (docs/CONTINUE.md CN4, decisions CND5 / CND8): what happens between a solo run's death and
 * either the run playing on or its run-over screen. Pure: the client's ContinueController feeds it the clock and the
 * events (a press, Roblox's prompt closing, the wallet's saved continues, the server's answer) and does what it
 * answers; SimController holds the death's submission while `holdsRun()`.
 *
 *   idle       no death is being handled (also: the run was continued and plays on)
 *   pending    the death plays; after `openDelaySec` the panel opens
 *   offered    the panel is up; Continue is armed `armSec` after it opened
 *   prompting  Roblox's purchase prompt is up (no saved continue: one must be bought)
 *   watching   a rewarded video ad is on screen (docs/REWARDED_ADS.md RV3): the server's answer to `continueAd` is awaited
 *   waiting    bought; the wallet's push with the saved continue has not arrived
 *   using      `continueRun` sent; waiting for the server's answer
 *   resuming   the server took the continue: the run steps its continue tick
 *   ended      the offer is over without a continue: the caller submits the death (`end` says why)
 *
 * Rules: one offer a run (a second death is final); a press before the arm does nothing; with a saved continue a press
 * goes straight to `using`, with no prompt (CND5); `waiting` and `using` together time out `grantTimeoutSec` after the
 * purchase into `ended` as `saved` (the bought continue stays in the wallet for the next offer; nothing is lost); Give
 * up / the restart key end it from `offered` (and from `waiting`, where the bought continue is likewise saved).
 *
 * The ad (docs/REWARDED_ADS.md RVD4 / RVD6): `adAvailability` feeds Roblox's answer for this death (one answer covers
 * one ad). An `adOnly` offer (a death the Robux offer does not cover) opens its panel only if an ad is available by
 * `openDelaySec`, and otherwise ends as `noAd`: a plain run over. `pressAd` starts `watching`; `adFinished` moves a
 * watched ad to `waiting` (its receipt saves the continue; from there everything is a purchase's path) and any other
 * ending back to `offered` with the ad spent; the wallet's push arriving first is used at once. Give up and the restart
 * key do nothing while the ad covers the screen.
 *
 * @module
 */

/** Where the offer is (see the file comment). */
export type ContinueOfferPhase =
	| "idle"
	| "pending"
	| "offered"
	| "prompting"
	| "watching"
	| "waiting"
	| "using"
	| "resuming"
	| "ended";

/**
 * Why an offer ended without a continue: `declined` (Give up), `restarted` (the restart key), `saved` (bought, not
 * delivered in time: kept for next time), `refused` (the server said no, or the run could not step its continue tick),
 * `cancelled` (the run was left), `noAd` (an ad-only offer and no ad was available: the panel never opened).
 */
export type ContinueOfferEnd = "declined" | "restarted" | "saved" | "refused" | "cancelled" | "noAd";

/**
 * What the caller does now: nothing, open Roblox's prompt, send `continueRun`, step the run's continue tick, or send
 * `continueAd` (with `adRequestId`).
 */
export type ContinueOfferEffect = "none" | "prompt" | "use" | "resume" | "ad";

/** The flow's timings (seconds). */
export interface ContinueOfferTimings {
	/** From the death to the panel. */
	readonly openDelaySec: number;
	/** From the panel's opening to Continue being armed. */
	readonly armSec: number;
	/** From the purchase (or the press on a saved continue) to giving up on the server's answer. */
	readonly grantTimeoutSec: number;
	/** From the press on the ad button to giving up on the server's answer to `continueAd` (the ad is then spent). */
	readonly watchTimeoutSec: number;
}

/** The game's timings (docs/CONTINUE.md "The offer"). */
export const CONTINUE_OFFER_TIMINGS: ContinueOfferTimings = table.freeze({
	openDelaySec: 0.8,
	armSec: 0.6,
	grantTimeoutSec: 20,
	watchTimeoutSec: 90,
});

/** One client's continue offer (see the file comment): reused across runs, `reset()` at each run start. */
export class ContinueOfferFlow {
	/** Where the offer is. */
	phase: ContinueOfferPhase = "idle";
	/** Why it ended (while `phase` is `ended`). */
	ending: ContinueOfferEnd | undefined;
	/** The `continueRun` request the flow waits for (each `use` effect has a new one). */
	requestId = 0;
	/** This run was offered a continue already (one a run). */
	private offered = false;
	private diedAt = 0;
	private openedAt = 0;
	private boughtAt = 0;
	/** The `continueAd` request the flow waits for (each `ad` effect has a new one). */
	adRequestId = 0;
	/** This death's offer exists only for the ad: no ad, no panel. */
	private adOnly = false;
	/** Roblox's answer for this death (undefined: not answered yet). */
	private adAvailable: boolean | undefined;
	/** This offer's one ad was started (watched, failed or timed out): it cannot be pressed again. */
	private adUsed = false;
	private watchAt = 0;

	constructor(private readonly timings: ContinueOfferTimings = CONTINUE_OFFER_TIMINGS) {}

	/** A new run: nothing offered yet. The request counter is kept (answers of an earlier run never match). */
	reset(): void {
		this.phase = "idle";
		this.ending = undefined;
		this.offered = false;
	}

	/** The death's submission must wait: the offer is running. */
	holdsRun(): boolean {
		return this.phase !== "idle" && this.phase !== "ended";
	}

	/** The panel is on screen. */
	panelShown(): boolean {
		const p = this.phase;
		return p === "offered" || p === "prompting" || p === "watching" || p === "waiting" || p === "using";
	}

	/** A rewarded video ad is on screen: the panel's buttons do nothing. */
	watching(): boolean {
		return this.phase === "watching";
	}

	/** An ad is available for this offer and has not been started: the ad button can be pressed. */
	adReady(): boolean {
		return this.adAvailable === true && !this.adUsed;
	}

	/** This offer's ad was started and is gone (a watched ad, a failed one, a timeout). */
	adSpent(): boolean {
		return this.adUsed;
	}

	/** This death's offer is for the ad alone (no Robux button). */
	isAdOnly(): boolean {
		return this.adOnly;
	}

	/** The world holds still: from the panel's opening until the run steps its continue tick. */
	freezesRun(): boolean {
		return this.panelShown() || this.phase === "resuming";
	}

	/** Continue reacts to a press. */
	armed(now: number): boolean {
		return this.phase === "offered" && now - this.openedAt >= this.timings.armSec;
	}

	/** Bought (or a saved continue pressed) and not delivered yet: the panel says so instead of its buttons. */
	working(): boolean {
		return this.phase === "waiting" || this.phase === "using";
	}

	/** Seconds since the panel opened (0 before it has). */
	shownFor(now: number): number {
		return this.phase === "idle" || this.phase === "pending" ? 0 : math.max(0, now - this.openedAt);
	}

	/** This run has had its offer (shown or not: a death that was not eligible uses it up too). */
	wasOffered(): boolean {
		return this.offered;
	}

	/**
	 * The run's player died (call it once per death, on the death's frame). `eligible`: this death gets an offer;
	 * `adOnly`: only if an ad is available (see the file comment). Returns true when the flow now holds the run. A
	 * run's second death, or one that is not eligible, never does.
	 */
	death(now: number, eligible: boolean, adOnly = false): boolean {
		if (this.phase !== "idle") return this.holdsRun();
		if (this.offered || !eligible) {
			this.offered = true;
			return false;
		}
		this.offered = true;
		this.phase = "pending";
		this.ending = undefined;
		this.diedAt = now;
		this.adOnly = adOnly;
		this.adAvailable = undefined;
		this.adUsed = false;
		return true;
	}

	/**
	 * Roblox's answer for this death: an ad is available, or not. Only the first answer of an offer counts. An ad-only
	 * offer that learns there is none before its panel opened ends at once as `noAd`.
	 */
	adAvailability(available: boolean): void {
		if (!this.holdsRun() || this.adAvailable !== undefined) return;
		this.adAvailable = available;
		if (!available && this.adOnly && this.phase === "pending") this.finish("noAd");
	}

	/**
	 * One frame: opens the panel after the delay (an ad-only offer without an available ad ends as `noAd` instead),
	 * times out a purchase that was never delivered and an ad the server never answered.
	 */
	tick(now: number): void {
		if (this.phase === "pending" && now - this.diedAt >= this.timings.openDelaySec) {
			if (this.adOnly && this.adAvailable !== true) {
				this.finish("noAd");
				return;
			}
			this.phase = "offered";
			this.openedAt = now;
		} else if (this.working() && now - this.boughtAt >= this.timings.grantTimeoutSec) {
			this.finish("saved");
		} else if (this.phase === "watching" && now - this.watchAt >= this.timings.watchTimeoutSec) {
			this.phase = "offered";
		}
	}

	/**
	 * The ad button pressed. `saved`: the wallet's saved continues. Before the arm, outside `offered`, with a continue
	 * saved (it is used instead), or without a ready ad: nothing. Otherwise `ad` (send `continueAd` with
	 * `adRequestId`), and this offer's ad is spent.
	 */
	pressAd(now: number, saved: number): ContinueOfferEffect {
		if (!this.armed(now) || saved >= 1 || !this.adReady()) return "none";
		this.phase = "watching";
		this.watchAt = now;
		this.adUsed = true;
		this.adRequestId += 1;
		return "ad";
	}

	/**
	 * The server's answer to `continueAd` request `adRequestId`. `completed`: the player watched the ad to its end, so
	 * its receipt is on its way (`waiting`, timed from now); otherwise back to the panel.
	 */
	adFinished(now: number, adRequestId: number, completed: boolean): void {
		if (this.phase !== "watching" || adRequestId !== this.adRequestId) return;
		if (completed) {
			this.phase = "waiting";
			this.boughtAt = now;
		} else this.phase = "offered";
	}

	/**
	 * Continue pressed. `saved`: the wallet's saved continues. Before the arm, or outside `offered`: nothing. With one
	 * saved: `use` (send `continueRun` with `requestId`). Otherwise `prompt` (Roblox's purchase prompt).
	 */
	press(now: number, saved: number): ContinueOfferEffect {
		if (!this.armed(now)) return "none";
		if (saved >= 1) return this.use(now);
		this.phase = "prompting";
		return "prompt";
	}

	/** Roblox's prompt closed: bought (the wallet's push follows) or not (back to the panel, armed at once). */
	promptFinished(now: number, purchased: boolean): void {
		if (this.phase !== "prompting") return;
		if (purchased) {
			this.phase = "waiting";
			this.boughtAt = now;
		} else this.phase = "offered";
	}

	/**
	 * The wallet's saved continues changed. While a purchase or an ad's reward is on its way (`waiting`, or `prompting`
	 * / `watching` when the push beat the prompt's close or the ad's answer) a saved continue is used at once: `use`.
	 */
	walletContinues(now: number, saved: number): ContinueOfferEffect {
		if (saved < 1) return "none";
		if (this.phase === "waiting") return this.use(this.boughtAt);
		if (this.phase === "prompting" || this.phase === "watching") return this.use(now);
		return "none";
	}

	/** The server's answer to request `requestId`: `resume` when it took the continue; a refusal ends the offer. */
	result(requestId: number, ok: boolean): ContinueOfferEffect {
		if (this.phase !== "using" || requestId !== this.requestId) return "none";
		if (!ok) {
			this.finish("refused");
			return "none";
		}
		this.phase = "resuming";
		return "resume";
	}

	/** The run stepped its continue tick: it plays on. */
	resumed(): void {
		if (this.phase === "resuming") this.phase = "idle";
	}

	/** Give up (also B / Esc): from the panel, or while a purchase waits (it stays saved). Returns true if it ended. */
	giveUp(): boolean {
		return this.endFromPanel("declined");
	}

	/** The restart key: as Give up, the caller then restarts. */
	restart(): boolean {
		return this.endFromPanel("restarted");
	}

	/** The run is being left or replaced, or could not step its continue tick: ends whatever phase it is in. */
	cancel(why: ContinueOfferEnd = "cancelled"): void {
		if (this.holdsRun()) this.finish(why);
	}

	/** The caller submitted the death: back to idle (the run's one offer stays used). */
	acknowledge(): void {
		if (this.phase === "ended") this.phase = "idle";
	}

	private use(boughtAt: number): ContinueOfferEffect {
		this.phase = "using";
		this.boughtAt = boughtAt;
		this.requestId += 1;
		return "use";
	}

	private endFromPanel(why: ContinueOfferEnd): boolean {
		const p = this.phase;
		if (p === "pending" || p === "offered") {
			this.finish(why);
			return true;
		}
		if (p === "waiting" || p === "using") {
			this.finish("saved");
			return true;
		}
		return false;
	}

	private finish(why: ContinueOfferEnd): void {
		this.phase = "ended";
		this.ending = why;
	}
}
