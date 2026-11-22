// docs/CONTINUE.md CN3 / CN6, the halves that stay pure: LiveRun.requestContinue() makes the next frame() step one tick
// with CONTINUE_BUTTON, the death's latch clears and the run plays on; the ranked SegmentedValidator accepts the run
// only when the server handed the continue out (grantContinue) and reports the score at the first death; a whole-run
// submission may not carry one.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	DEFAULT_SEGMENT_LIMITS,
	LIVE_RUN_LIMITS,
	SegmentedValidator,
	buildRunConfig,
	buildWorldSetup,
	validateRun,
	type SegmentedRunResult,
} from "shared/run";
import {
	CONTINUE_BUTTON,
	DEFAULT_SIM_CONFIG,
	EMPTY_INPUT,
	ENDLESS_CONTINUES_CONFIG,
	SIM_DT,
	hashState,
	quantizeInput,
	type InputFrame,
} from "shared/sim";
import { DAILY_WORLD_KIND } from "shared/daily";
import { LiveRun, RANKED_WORLD_KIND } from "shared/play";

const LATE = 1e9;
const SEED = 1337;

function rankedRun(runId: string | undefined, worldKind = RANKED_WORLD_KIND): LiveRun {
	const setup = buildWorldSetup(worldKind, SEED, { atBossDoor: false });
	return new LiveRun({
		seed: SEED,
		spawnX: setup.spawn!.x,
		spawnZ: setup.spawn!.z,
		config: setup.config,
		atBossDoor: false,
		runId,
		segmentFallbackTicks: 250,
	});
}

/** Walks in a slow circle, one tick per frame. */
function walk(run: LiveRun, frames: number): void {
	const input: InputFrame = { ...EMPTY_INPUT };
	for (let n = 0; n < frames; n++) {
		quantizeInput(math.cos(n * 0.01), math.sin(n * 0.01), 0, 0, 0, input);
		run.frame(SIM_DT, input);
	}
}

function die(run: LiveRun): void {
	run.requestForfeit();
	run.frame(SIM_DT, EMPTY_INPUT);
}

/** The run through a fresh validator that handed out `granted` continues. */
function validate(run: LiveRun, runId: string, granted: number): SegmentedRunResult | undefined {
	const final = run.final()!;
	const v = new SegmentedValidator({
		runId,
		seed: SEED,
		worldKind: RANKED_WORLD_KIND,
		setup: buildWorldSetup(RANKED_WORLD_KIND, SEED, { atBossDoor: false }),
		createdAt: 0,
		limits: DEFAULT_SEGMENT_LIMITS,
	});
	for (let i = 0; i < granted; i++) v.grantContinue();
	let result: SegmentedRunResult | undefined;
	for (const seg of run.takeSegments()) {
		const offer = v.offer(seg, LATE);
		if (!offer.ok) return v.getResult();
	}
	result = v.finish(final, LATE);
	while (v.hasWork()) result = v.advance(500).result ?? result;
	result = result ?? v.getResult();
	expect(v.continues()).toEqual({ granted, used: result?.code === "continue_unpaid" ? 1 : run.continuesUsed() });
	return result;
}

describe("the worlds", () => {
	it("the ranked endless world's solo run has continues; the Daily and a party do not", () => {
		expect(buildWorldSetup(RANKED_WORLD_KIND, SEED, { atBossDoor: false }).config.continues).toBe(
			ENDLESS_CONTINUES_CONFIG,
		);
		expect(buildWorldSetup(DAILY_WORLD_KIND, SEED, { atBossDoor: false }).config.continues).toBeUndefined();
		expect(
			buildWorldSetup(RANKED_WORLD_KIND, SEED, { atBossDoor: false, partySize: 2 }).config.continues,
		).toBeUndefined();
	});
});

describe("LiveRun.requestContinue", () => {
	it("refused while playing, on a run without continues, and once none is left", () => {
		const run = rankedRun(undefined);
		walk(run, 30);
		expect(run.requestContinue()).toBe(false);
		const plain = new LiveRun({ seed: 9, spawnX: 0, spawnZ: 0, config: DEFAULT_SIM_CONFIG, atBossDoor: false });
		walk(plain, 30);
		die(plain);
		expect([plain.outcome(), plain.requestContinue(), plain.continuesUsed()]).toEqual(["dead", false, 0]);
	});

	it("the next frame steps one tick with the bit alone; the run is playing again until its final death", () => {
		const run = rankedRun(undefined);
		walk(run, 90);
		die(run);
		expect([run.outcome(), run.endTick(), run.summary().died]).toEqual(["dead", 91, true]);
		// A dead run still steps (the world goes on behind the run-over panel); the offer pauses it.
		run.setPaused(true);
		expect(run.frame(SIM_DT, EMPTY_INPUT)).toBe(0);

		expect(run.requestContinue()).toBe(true);
		expect(run.isContinuePending()).toBe(true);
		expect(run.requestContinue()).toBe(true); // again before the frame: still one continue tick
		const input = quantizeInput(1, 0, 0, 1, 0);
		expect(run.frame(SIM_DT * 4, input)).toBe(1);
		expect([run.isContinuePending(), run.continuedThisFrame, run.continuesUsed()]).toEqual([false, true, 1]);
		expect([run.state.tick, run.state.player.dead, run.outcome(), run.endTick()]).toEqual([
			92,
			0,
			"playing",
			undefined,
		]);
		expect(run.isPaused()).toBe(true); // the continue tick runs paused, like a forfeit's; the caller resumes
		run.setPaused(false);
		// The continue tick is neutral: the caller's input is not in it.
		expect(run.recorder.frames[91]).toEqual({ ...EMPTY_INPUT, buttons: CONTINUE_BUTTON });

		walk(run, 60);
		expect([run.continuedThisFrame, run.outcome()]).toEqual([false, "playing"]);
		expect(run.replayCheck().match).toBe(true);
		die(run);
		expect([run.outcome(), run.endTick(), run.requestContinue()]).toEqual(["dead", run.state.tick, false]);
		expect(run.replayCheck().match).toBe(true);
	});
});

describe("a continued run on the server", () => {
	it("handed out: accepted, the final death's summary, the score at the first death beside the final score", () => {
		const run = rankedRun("continue-run");
		walk(run, 600);
		die(run);
		const atDeath = { score: run.state.score!.total, floor: run.state.endless!.floor };
		expect(run.requestContinue()).toBe(true);
		run.frame(SIM_DT, EMPTY_INPUT);
		walk(run, 400);
		die(run);
		const result = validate(run, "continue-run", 1);
		expect(result?.reason).toBe(undefined);
		expect(result?.ok).toBe(true);
		expect(result?.serverHash).toBe(hashState(run.state));
		expect(result?.summary).toEqual(run.summary());
		expect(result?.summary.died).toBe(true);
		expect(result?.firstDeathScore).toEqual(atDeath);
	});

	it("never handed out: the run is rejected as continue_unpaid", () => {
		const run = rankedRun("unpaid-run");
		walk(run, 300);
		die(run);
		run.requestContinue();
		run.frame(SIM_DT, EMPTY_INPUT);
		walk(run, 100);
		die(run);
		const result = validate(run, "unpaid-run", 0);
		expect([result?.ok, result?.code]).toEqual([false, "continue_unpaid"]);
		expect(result?.firstDeathScore).toBeUndefined();
	});

	it("handed out and never used: accepted, no first-death score, the validator reports 1 granted / 0 used", () => {
		const run = rankedRun("unused-run");
		walk(run, 300);
		die(run);
		const result = validate(run, "unused-run", 1);
		expect([result?.ok, result?.firstDeathScore]).toEqual([true, undefined]);
	});

	it("a whole-run submission (unranked) may not carry a continue", () => {
		// validateRun's own config (buildRunConfig in the live world), as an unranked client run is built.
		const setup = buildRunConfig(SEED, { world: LIVE_RUN_LIMITS.world });
		expect(setup.config.continues).toBe(ENDLESS_CONTINUES_CONFIG);
		const run = new LiveRun({
			seed: SEED,
			spawnX: setup.spawn!.x,
			spawnZ: setup.spawn!.z,
			config: setup.config,
			atBossDoor: false,
		});
		walk(run, 200);
		die(run);
		const dead = validateRun(run.submission(), LIVE_RUN_LIMITS);
		expect(dead.reason).toBe(undefined);
		expect(dead.ok).toBe(true);
		run.requestContinue();
		run.frame(SIM_DT, EMPTY_INPUT);
		walk(run, 50);
		const v = validateRun(run.submission(), LIVE_RUN_LIMITS);
		expect([v.ok, v.code]).toEqual([false, "continue_unpaid"]);
	});
});
