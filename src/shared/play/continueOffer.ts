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
 * @module
 */

/** Where the offer is (see the file comment). */
export type ContinueOfferPhase =
	| "idle"
	| "pending"
	| "offered"
	| "prompting"
	| "waiting"
	| "using"
	| "resuming"
	| "ended";

/**
 * Why an offer ended without a continue: `declined` (Give up), `restarted` (the restart key), `saved` (bought, not
 * delivered in time: kept for next time), `refused` (the server said no, or the run could not step its continue tick),
 * `cancelled` (the run was left).
 */
export type ContinueOfferEnd = "declined" | "restarted" | "saved" | "refused" | "cancelled";

/** What the caller does now: nothing, open Roblox's prompt, send `continueRun`, or step the run's continue tick. */
export type ContinueOfferEffect = "none" | "prompt" | "use" | "resume";

/** The flow's timings (seconds). */
export interface ContinueOfferTimings {
	/** From the death to the panel. */
	readonly openDelaySec: number;
	/** From the panel's opening to Continue being armed. */
	readonly armSec: number;
	/** From the purchase (or the press on a saved continue) to giving up on the server's answer. */
	readonly grantTimeoutSec: number;
}

/** The game's timings (docs/CONTINUE.md "The offer"). */
export const CONTINUE_OFFER_TIMINGS: ContinueOfferTimings = table.freeze({
	openDelaySec: 0.8,
	armSec: 0.6,
	grantTimeoutSec: 20,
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
		return p === "offered" || p === "prompting" || p === "waiting" || p === "using";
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
	 * The run's player died (call it once per death, on the death's frame). `eligible`: this death gets an offer.
	 * Returns true when the flow now holds the run. A run's second death, or one that is not eligible, never does.
	 */
	death(now: number, eligible: boolean): boolean {
		if (this.phase !== "idle") return this.holdsRun();
		if (this.offered || !eligible) {
			this.offered = true;
			return false;
		}
		this.offered = true;
		this.phase = "pending";
		this.ending = undefined;
		this.diedAt = now;
		return true;
	}

	/** One frame: opens the panel after the delay, times out a purchase that was never delivered. */
	tick(now: number): void {
		if (this.phase === "pending" && now - this.diedAt >= this.timings.openDelaySec) {
			this.phase = "offered";
			this.openedAt = now;
		} else if (this.working() && now - this.boughtAt >= this.timings.grantTimeoutSec) {
			this.finish("saved");
		}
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
	 * The wallet's saved continues changed. While a purchase is on its way (`waiting`, or `prompting` when the push
	 * beat the prompt's close) a saved continue is used at once: `use`.
	 */
	walletContinues(now: number, saved: number): ContinueOfferEffect {
		if (saved < 1) return "none";
		if (this.phase === "waiting") return this.use(this.boughtAt);
		if (this.phase === "prompting") return this.use(now);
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
