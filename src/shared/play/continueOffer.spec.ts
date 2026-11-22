// docs/CONTINUE.md CN4: the continue offer's flow. One offer a run, a press only after the arm, a saved continue skips
// the prompt, a purchase that is not delivered in time ends as `saved`, and the run is held exactly while it runs.
import { describe, expect, it } from "@rbxts/jest-globals";
import { CONTINUE_OFFER_TIMINGS, ContinueOfferFlow } from "shared/play";

const T = CONTINUE_OFFER_TIMINGS;
const EPS = 0.001;

/** A flow whose panel opened at `0 + openDelaySec` and is armed at the returned time. */
function offered(): { flow: ContinueOfferFlow; now: number } {
	const flow = new ContinueOfferFlow();
	expect(flow.death(0, true)).toBe(true);
	flow.tick(T.openDelaySec);
	expect(flow.phase).toBe("offered");
	// A hair past the arm: 0.8 + 0.6 - 0.8 is just under 0.6 in floating point.
	return { flow, now: T.openDelaySec + T.armSec + EPS };
}

describe("the death", () => {
	it("not eligible: nothing is held, and the run's one offer is used up", () => {
		const flow = new ContinueOfferFlow();
		expect(flow.death(0, false)).toBe(false);
		expect([flow.phase, flow.holdsRun(), flow.wasOffered()]).toEqual(["idle", false, true]);
		expect(flow.death(5, true)).toBe(false);
		flow.reset();
		expect(flow.death(9, true)).toBe(true);
	});

	it("eligible: held at once, the panel after the delay, armed after the arm", () => {
		const flow = new ContinueOfferFlow();
		expect(flow.death(10, true)).toBe(true);
		expect([flow.phase, flow.holdsRun(), flow.panelShown(), flow.freezesRun()]).toEqual([
			"pending",
			true,
			false,
			false,
		]);
		flow.tick(10 + T.openDelaySec - 0.01);
		expect(flow.phase).toBe("pending");
		const opened = 10 + T.openDelaySec + EPS;
		flow.tick(opened);
		expect([flow.phase, flow.panelShown(), flow.freezesRun()]).toEqual(["offered", true, true]);
		expect(flow.armed(opened + T.armSec - 0.01)).toBe(false);
		expect(flow.press(opened + T.armSec - 0.01, 0)).toBe("none");
		expect(flow.phase).toBe("offered");
		expect(flow.armed(opened + T.armSec + EPS)).toBe(true);
		expect(flow.shownFor(opened + 2)).toBe(2);
		// Called again while it runs (every dead frame): still held, nothing restarts.
		expect(flow.death(11, true)).toBe(true);
		expect(flow.phase).toBe("offered");
	});
});

describe("buying", () => {
	it("no saved continue: prompt -> bought -> the wallet's push -> use -> the server's yes -> resume -> idle", () => {
		const { flow, now } = offered();
		expect(flow.press(now, 0)).toBe("prompt");
		expect([flow.phase, flow.panelShown()]).toEqual(["prompting", true]);
		flow.promptFinished(now + 3, true);
		expect([flow.phase, flow.working()]).toEqual(["waiting", true]);
		expect(flow.walletContinues(now + 3.2, 0)).toBe("none");
		expect(flow.walletContinues(now + 3.4, 1)).toBe("use");
		const id = flow.requestId;
		expect([flow.phase, id]).toEqual(["using", 1]);
		expect(flow.result(id - 1, true)).toBe("none"); // a stale answer
		expect(flow.result(id, true)).toBe("resume");
		expect([flow.phase, flow.holdsRun(), flow.freezesRun(), flow.panelShown()]).toEqual([
			"resuming",
			true,
			true,
			false,
		]);
		flow.resumed();
		expect([flow.phase, flow.holdsRun()]).toEqual(["idle", false]);
		// The run's second death is final.
		expect(flow.death(now + 60, true)).toBe(false);
	});

	it("a cancelled prompt is back on the panel, armed at once", () => {
		const { flow, now } = offered();
		flow.press(now, 0);
		flow.promptFinished(now + 2, false);
		expect([flow.phase, flow.armed(now + 2)]).toEqual(["offered", true]);
		expect(flow.press(now + 2, 0)).toBe("prompt");
	});

	it("the push before the prompt's close still uses the continue; the late close changes nothing", () => {
		const { flow, now } = offered();
		flow.press(now, 0);
		expect(flow.walletContinues(now + 1, 1)).toBe("use");
		flow.promptFinished(now + 1.1, true);
		expect(flow.phase).toBe("using");
	});

	it("a saved continue skips the prompt", () => {
		const { flow, now } = offered();
		expect(flow.press(now, 1)).toBe("use");
		expect([flow.phase, flow.requestId]).toEqual(["using", 1]);
		// A wallet push while using changes nothing.
		expect(flow.walletContinues(now + 0.1, 0)).toBe("none");
	});

	it("the server's no ends the offer as refused", () => {
		const { flow, now } = offered();
		flow.press(now, 1);
		expect(flow.result(flow.requestId, false)).toBe("none");
		expect([flow.phase, flow.ending, flow.holdsRun()]).toEqual(["ended", "refused", false]);
		flow.acknowledge();
		expect(flow.phase).toBe("idle");
	});

	it("bought and never delivered: after the timeout it ends as saved", () => {
		const { flow, now } = offered();
		flow.press(now, 0);
		flow.promptFinished(now + 1, true);
		flow.tick(now + 1 + T.grantTimeoutSec - 0.01);
		expect(flow.phase).toBe("waiting");
		flow.tick(now + 1 + T.grantTimeoutSec + EPS);
		expect([flow.phase, flow.ending]).toEqual(["ended", "saved"]);
		// The timeout runs from the purchase, through `using` too.
		const again = offered();
		again.flow.press(again.now, 0);
		again.flow.promptFinished(again.now + 1, true);
		again.flow.walletContinues(again.now + 15, 1);
		again.flow.tick(again.now + 1 + T.grantTimeoutSec + EPS);
		expect([again.flow.phase, again.flow.ending]).toEqual(["ended", "saved"]);
		// A late yes after that is ignored.
		expect(again.flow.result(again.flow.requestId, true)).toBe("none");
	});
});

describe("leaving the offer", () => {
	it("Give up and the restart key end it from the panel; not while Roblox's prompt is up or while resuming", () => {
		const a = offered();
		expect(a.flow.giveUp()).toBe(true);
		expect([a.flow.phase, a.flow.ending]).toEqual(["ended", "declined"]);
		const b = offered();
		expect(b.flow.restart()).toBe(true);
		expect(b.flow.ending).toBe("restarted");
		const c = offered();
		c.flow.press(c.now, 0);
		expect([c.flow.giveUp(), c.flow.phase]).toEqual([false, "prompting"]);
		const d = offered();
		d.flow.press(d.now, 1);
		d.flow.result(d.flow.requestId, true);
		expect([d.flow.giveUp(), d.flow.restart(), d.flow.phase]).toEqual([false, false, "resuming"]);
	});

	it("before the panel opens it can be declined too; while a purchase waits, giving up keeps it saved", () => {
		const flow = new ContinueOfferFlow();
		flow.death(0, true);
		expect(flow.restart()).toBe(true);
		expect(flow.ending).toBe("restarted");
		const w = offered();
		w.flow.press(w.now, 0);
		w.flow.promptFinished(w.now + 1, true);
		expect(w.flow.giveUp()).toBe(true);
		expect(w.flow.ending).toBe("saved");
	});

	it("cancel ends any running phase; idle and ended stay as they are", () => {
		const flow = new ContinueOfferFlow();
		flow.cancel();
		expect(flow.phase).toBe("idle");
		const r = offered();
		r.flow.press(r.now, 1);
		r.flow.result(r.flow.requestId, true);
		r.flow.cancel("refused");
		expect([r.flow.phase, r.flow.ending]).toEqual(["ended", "refused"]);
		r.flow.cancel();
		expect(r.flow.ending).toBe("refused");
	});
});
