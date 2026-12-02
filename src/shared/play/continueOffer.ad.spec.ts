// docs/REWARDED_ADS.md RV3: the continue offer's ad. One availability answer per offer, an ad-only offer opens only
// for an available ad, a watched ad joins the purchase's path at `waiting`, any other ending returns to the panel with
// the ad spent, and the run is held throughout.
import { describe, expect, it } from "@rbxts/jest-globals";
import { CONTINUE_OFFER_TIMINGS, ContinueOfferFlow } from "shared/play";

const T = CONTINUE_OFFER_TIMINGS;
const EPS = 0.001;
const ARMED = T.openDelaySec + T.armSec + EPS;

/** A flow that died at 0 as `adOnly` or not, heard `available` (undefined: no answer) and ticked at the open delay. */
function opened(adOnly: boolean, available: boolean | undefined): ContinueOfferFlow {
	const flow = new ContinueOfferFlow();
	expect(flow.death(0, true, adOnly)).toBe(true);
	if (available !== undefined) flow.adAvailability(available);
	if (flow.holdsRun()) flow.tick(T.openDelaySec);
	return flow;
}

describe("an ad-only offer", () => {
	it("an available ad by the delay: the panel opens", () => {
		const flow = opened(true, true);
		expect([flow.phase, flow.isAdOnly(), flow.adReady(), flow.adSpent()]).toEqual(["offered", true, true, false]);
	});

	it("no ad: ends at once as noAd, before the panel, and the run's offer is used", () => {
		const flow = new ContinueOfferFlow();
		flow.death(0, true, true);
		flow.adAvailability(false);
		expect([flow.phase, flow.ending, flow.holdsRun(), flow.panelShown()]).toEqual(["ended", "noAd", false, false]);
		flow.acknowledge();
		expect([flow.phase, flow.wasOffered(), flow.death(5, true, true)]).toEqual(["idle", true, false]);
	});

	it("no answer by the delay: noAd; a late answer changes nothing", () => {
		const flow = opened(true, undefined);
		expect([flow.phase, flow.ending]).toEqual(["ended", "noAd"]);
		flow.adAvailability(true);
		expect([flow.phase, flow.adReady()]).toEqual(["ended", false]);
	});

	it("held, not frozen, until the panel opens", () => {
		const flow = new ContinueOfferFlow();
		flow.death(0, true, true);
		expect([flow.holdsRun(), flow.freezesRun()]).toEqual([true, false]);
		flow.adAvailability(true);
		flow.tick(T.openDelaySec - 0.01);
		expect(flow.phase).toBe("pending");
	});
});

describe("a full offer", () => {
	it("opens whatever the ad's answer; the ad is ready only on yes, and may answer late", () => {
		expect([opened(false, false).phase, opened(false, false).adReady()]).toEqual(["offered", false]);
		expect([opened(false, true).phase, opened(false, true).adReady()]).toEqual(["offered", true]);
		const late = opened(false, undefined);
		expect([late.phase, late.adReady()]).toEqual(["offered", false]);
		late.adAvailability(true);
		expect(late.adReady()).toBe(true);
	});

	it("only the offer's first answer counts", () => {
		const flow = opened(false, false);
		flow.adAvailability(true);
		expect(flow.adReady()).toBe(false);
	});

	it("an answer outside an offer is dropped, and a new death starts clean", () => {
		const flow = new ContinueOfferFlow();
		flow.adAvailability(true);
		flow.death(0, true);
		expect(flow.adReady()).toBe(false);
		const used = opened(false, true);
		used.pressAd(ARMED, 0);
		used.cancel();
		used.acknowledge();
		used.reset();
		used.death(100, true);
		expect([used.adReady(), used.adSpent()]).toEqual([false, false]);
	});
});

describe("pressAd", () => {
	it("before the arm, with a continue saved, or without a ready ad: nothing", () => {
		const early = opened(false, true);
		expect([early.pressAd(T.openDelaySec + 0.1, 0), early.phase]).toEqual(["none", "offered"]);
		const saved = opened(false, true);
		expect([saved.pressAd(ARMED, 1), saved.phase]).toEqual(["none", "offered"]);
		const none = opened(false, false);
		expect([none.pressAd(ARMED, 0), none.phase]).toEqual(["none", "offered"]);
	});

	it("armed with a ready ad: watching, a new request id, the ad spent, the run still held and frozen", () => {
		const flow = opened(false, true);
		const before = flow.adRequestId;
		expect(flow.pressAd(ARMED, 0)).toBe("ad");
		expect([flow.phase, flow.watching(), flow.adRequestId, flow.adReady(), flow.adSpent()]).toEqual([
			"watching",
			true,
			before + 1,
			false,
			true,
		]);
		expect([flow.holdsRun(), flow.panelShown(), flow.freezesRun(), flow.working(), flow.armed(ARMED)]).toEqual([
			true,
			true,
			true,
			false,
			false,
		]);
	});

	it("while the ad is up nothing else reacts: no second ad, no Continue, no Give up, no restart", () => {
		const flow = opened(false, true);
		flow.pressAd(ARMED, 0);
		expect([flow.pressAd(ARMED + 1, 0), flow.press(ARMED + 1, 0), flow.giveUp(), flow.restart()]).toEqual([
			"none",
			"none",
			false,
			false,
		]);
		expect(flow.phase).toBe("watching");
		flow.cancel();
		expect([flow.phase, flow.ending]).toEqual(["ended", "cancelled"]);
	});
});

describe("adFinished", () => {
	it("watched: waiting, then the wallet's push uses the continue as after a purchase", () => {
		const flow = opened(false, true);
		flow.pressAd(ARMED, 0);
		flow.adFinished(ARMED + 15, flow.adRequestId, true);
		expect([flow.phase, flow.working()]).toEqual(["waiting", true]);
		const request = flow.requestId;
		expect(flow.walletContinues(ARMED + 15.4, 1)).toBe("use");
		expect([flow.phase, flow.requestId]).toEqual(["using", request + 1]);
		expect(flow.result(flow.requestId, true)).toBe("resume");
		flow.resumed();
		expect(flow.phase).toBe("idle");
	});

	it("watched and never delivered: saved after the grant timeout, timed from the ad's end", () => {
		const flow = opened(true, true);
		flow.pressAd(ARMED, 0);
		const done = ARMED + 30;
		flow.adFinished(done, flow.adRequestId, true);
		flow.tick(done + T.grantTimeoutSec - 0.01);
		expect(flow.phase).toBe("waiting");
		flow.tick(done + T.grantTimeoutSec + EPS);
		expect([flow.phase, flow.ending]).toEqual(["ended", "saved"]);
	});

	it("not watched: back to the panel, armed, the ad gone for this offer", () => {
		const flow = opened(false, true);
		flow.pressAd(ARMED, 0);
		flow.adFinished(ARMED + 4, flow.adRequestId, false);
		expect([flow.phase, flow.adReady(), flow.adSpent(), flow.armed(ARMED + 4)]).toEqual([
			"offered",
			false,
			true,
			true,
		]);
		expect(flow.pressAd(ARMED + 5, 0)).toBe("none");
		expect(flow.press(ARMED + 5, 0)).toBe("prompt");
	});

	it("an ad-only offer whose ad failed keeps its panel: Give up ends it", () => {
		const flow = opened(true, true);
		flow.pressAd(ARMED, 0);
		flow.adFinished(ARMED + 4, flow.adRequestId, false);
		expect(flow.phase).toBe("offered");
		expect(flow.giveUp()).toBe(true);
		expect(flow.ending).toBe("declined");
	});

	it("another request's answer, or one outside watching, is ignored", () => {
		const flow = opened(false, true);
		flow.adFinished(ARMED, flow.adRequestId, true);
		expect(flow.phase).toBe("offered");
		flow.pressAd(ARMED, 0);
		flow.adFinished(ARMED + 1, flow.adRequestId - 1, true);
		expect(flow.phase).toBe("watching");
	});

	it("the wallet's push before the answer is used at once; the late answer changes nothing", () => {
		const flow = opened(false, true);
		flow.pressAd(ARMED, 0);
		expect(flow.walletContinues(ARMED + 10, 1)).toBe("use");
		expect(flow.phase).toBe("using");
		flow.adFinished(ARMED + 10.2, flow.adRequestId, true);
		expect(flow.phase).toBe("using");
	});

	it("no answer by the watch timeout: back to the panel with the ad spent", () => {
		const flow = opened(false, true);
		flow.pressAd(ARMED, 0);
		flow.tick(ARMED + T.watchTimeoutSec - 0.01);
		expect(flow.phase).toBe("watching");
		flow.tick(ARMED + T.watchTimeoutSec + EPS);
		expect([flow.phase, flow.adSpent(), flow.holdsRun()]).toEqual(["offered", true, true]);
		flow.adFinished(ARMED + T.watchTimeoutSec + 1, flow.adRequestId, true);
		expect(flow.phase).toBe("offered");
	});
});
