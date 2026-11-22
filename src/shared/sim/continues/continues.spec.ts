// docs/CONTINUE.md CN1: CONTINUE_BUTTON in a solo tick's input brings a dead player back when the run's config has
// continues and one is left. It is in the recording, so a replay reproduces it bit for bit; without the config, on a
// living player or past the maximum it does nothing.
import { describe, expect, it } from "@rbxts/jest-globals";
import runFull from "shared/fixtures-generated/run-full-1337";
import { buildEndlessRunConfig, buildRunConfig } from "shared/run";
import { frame } from "shared/run/testing";
import {
	Button,
	CONTINUE_BUTTON,
	CONTINUES_SUBSYSTEM,
	ENDLESS_CONTINUES_CONFIG,
	FORFEIT_BUTTON,
	RECORDED_BUTTONS,
	SIM_BUTTONS,
	continueSoloRun,
	continuesLeftOf,
	continuesUsedOf,
	createSimState,
	decodeRecording,
	deserializeRecording,
	encodeRecording,
	hashLayout,
	hashState,
	isPartyWiped,
	runReplay,
	step,
	stepParty,
	type InputFrame,
	type Recording,
	type RunFixture,
	type SimConfig,
	type SimState,
} from "shared/sim";

const LIMITS = { maxTicks: 1e6, maxRecordingBytes: 1e7 };
const FORFEIT = frame(0, 0, FORFEIT_BUTTON);
const CONTINUE = frame(0, 0, CONTINUE_BUTTON);
const SEED = 42;

function endless(continues: boolean): { config: Readonly<SimConfig>; state: SimState } {
	const setup = buildEndlessRunConfig(SEED, 1, { continues });
	return { config: setup.config, state: createSimState(SEED, setup.spawn!.x, setup.spawn!.z, setup.config) };
}

/** A walk in a slow circle, firing now and then: `n` frames. */
function walk(n: number): InputFrame[] {
	const out: InputFrame[] = [];
	for (let i = 0; i < n; i++) out.push(frame(math.cos(i * 0.02), math.sin(i * 0.02), i % 30 === 0 ? Button.FIRE : 0));
	return out;
}

describe("CONTINUE_BUTTON: the bit", () => {
	it("is its own bit, outside SIM_BUTTONS (the relay refuses it from clients), inside RECORDED_BUTTONS", () => {
		expect(CONTINUE_BUTTON).toBe(131072);
		expect(bit32.band(SIM_BUTTONS, CONTINUE_BUTTON)).toBe(0);
		expect(bit32.band(FORFEIT_BUTTON, CONTINUE_BUTTON)).toBe(0);
		expect(bit32.band(RECORDED_BUTTONS, CONTINUE_BUTTON)).toBe(CONTINUE_BUTTON);
	});
});

describe("the config is opt-in", () => {
	it("no continues without the option, in a party, or by default; the solo endless option sets the game's config", () => {
		expect(buildEndlessRunConfig(SEED).config.continues).toBeUndefined();
		expect(buildEndlessRunConfig(SEED, 1, { continues: false }).config.continues).toBeUndefined();
		expect(buildEndlessRunConfig(SEED, 2, { continues: true }).config.continues).toBeUndefined();
		expect(buildEndlessRunConfig(SEED, 1, { continues: true }).config.continues).toBe(ENDLESS_CONTINUES_CONFIG);
		expect([ENDLESS_CONTINUES_CONFIG.max, ENDLESS_CONTINUES_CONFIG.invulnTicks]).toEqual([1, 120]);
	});

	it("without the config: no state, no hash group, and the bit never revives", () => {
		const { config, state } = endless(false);
		expect(state.continues).toBeUndefined();
		for (const g of hashLayout(state).groups) expect(g.name).never.toBe(CONTINUES_SUBSYSTEM);
		step(state, FORFEIT, config);
		for (let i = 0; i < 5; i++) step(state, CONTINUE, config);
		expect([state.player.dead, state.player.hearts]).toEqual([1, 0]);
		expect([continuesUsedOf(state), continuesLeftOf(state), continueSoloRun(state)]).toEqual([0, 0, false]);
	});

	it("with the config: the `continues` group is the last one", () => {
		const { state } = endless(true);
		const groups = hashLayout(state).groups;
		expect(groups[groups.size() - 1].name).toBe(CONTINUES_SUBSYSTEM);
		expect([continuesUsedOf(state), continuesLeftOf(state)]).toEqual([0, 1]);
	});

	it("a party state ignores the bit (stepParty never reads it)", () => {
		const setup = buildEndlessRunConfig(SEED, 2);
		const config = { ...setup.config, continues: ENDLESS_CONTINUES_CONFIG };
		const s = createSimState(SEED, setup.spawn!.x, setup.spawn!.z, config);
		stepParty(s, [FORFEIT, FORFEIT], config);
		stepParty(s, [CONTINUE, CONTINUE], config);
		expect([s.player.dead, s.continues!.used, s.continues!.events.continued]).toEqual([1, 0, 0]);
	});
});

describe("a continue in the sim", () => {
	it("on a living player it does nothing", () => {
		const a = endless(true);
		const b = endless(true);
		for (const f of walk(60)) {
			step(a.state, f, a.config);
			step(b.state, { ...f, buttons: bit32.bor(f.buttons, CONTINUE_BUTTON) }, b.config);
		}
		expect([b.state.continues!.used, b.state.continues!.lastTick]).toEqual([0, 0]);
		expect([b.state.player.x, b.state.player.z, b.state.player.hearts]).toEqual([
			a.state.player.x,
			a.state.player.z,
			a.state.player.hearts,
		]);
	});

	it("brings a dead player back where they fell: full vitals, facing kept, invulnerable, once", () => {
		const { config, state: s } = endless(true);
		for (const f of walk(90)) step(s, f, config);
		const p = s.player;
		p.flask = 0;
		step(s, FORFEIT, config);
		const fell = { x: p.x, z: p.z, faceX: p.faceX, faceZ: p.faceZ };
		expect([p.dead, isPartyWiped(s)]).toEqual([1, true]);
		for (let i = 0; i < 30; i++) step(s, frame(1, 0), config);
		expect([p.dead, p.x, p.z]).toEqual([1, fell.x, fell.z]);

		const tick = s.tick;
		step(s, CONTINUE, config);
		expect([p.dead, p.hearts, p.armor, p.flask, p.embers]).toEqual([
			0,
			p.heartsMax,
			p.armorMax,
			p.flaskMax,
			p.emberMax,
		]);
		expect([p.x, p.z, p.faceX, p.faceZ]).toEqual([fell.x, fell.z, fell.faceX, fell.faceZ]);
		// Set to invulnTicks, then counted down once by this tick's stepPlayer.
		expect(p.hurtTicks).toBe(ENDLESS_CONTINUES_CONFIG.invulnTicks - 1);
		expect([s.continues!.used, s.continues!.lastTick, s.continues!.events.continued]).toEqual([1, tick, 1]);
		expect([s.events.playerDied, isPartyWiped(s), continuesLeftOf(s)]).toEqual([0, false, 0]);

		// The event is one tick long; held, the bit does nothing more.
		step(s, CONTINUE, config);
		expect([s.continues!.used, s.continues!.events.continued]).toEqual([1, 0]);

		// A second death is final: the run had one continue.
		step(s, FORFEIT, config);
		for (let i = 0; i < 5; i++) step(s, CONTINUE, config);
		expect([p.dead, s.continues!.used, continueSoloRun(s)]).toEqual([1, 1, false]);
	});

	it("a forfeit and a continue on one tick: the forfeit wins", () => {
		const { config, state: s } = endless(true);
		step(s, frame(0, 0, bit32.bor(FORFEIT_BUTTON, CONTINUE_BUTTON)), config);
		expect([s.player.dead, s.continues!.used]).toEqual([1, 0]);
		// Dead already, both bits: the forfeit is a no-op and still wins the tick.
		step(s, frame(0, 0, bit32.bor(FORFEIT_BUTTON, CONTINUE_BUTTON)), config);
		expect([s.player.dead, s.continues!.used]).toEqual([1, 0]);
	});

	it("a real death (run-full-1337): the bullets in flight are erased, play goes on, and the recording replays", () => {
		const run = runFull as unknown as RunFixture;
		const recording = deserializeRecording(run.recording);
		const config: SimConfig = {
			...buildRunConfig(run.seed, { scoring: {} }).config,
			continues: ENDLESS_CONTINUES_CONFIG,
		};
		const s = createSimState(recording.seed, recording.spawn.x, recording.spawn.z, config);
		const frames: InputFrame[] = [];
		for (const f of recording.frames) {
			frames.push(f);
			step(s, f, config);
			if (s.player.dead !== 0) break;
		}
		expect(s.player.dead).toBe(1);
		const flying = s.combat.enemyBullets.activeCount;
		expect(flying).toBeGreaterThan(0);
		const score = s.score!.total;
		const deleted = s.events.bulletsDeleted;

		frames.push(CONTINUE);
		step(s, CONTINUE, config);
		expect([s.player.dead, s.continues!.events.erased, s.score!.total]).toEqual([0, flying, score]);
		expect(s.events.bulletsDeleted).toBeLessThanOrEqual(deleted);
		// Nothing can hurt the player while the invulnerability runs.
		for (const f of walk(ENDLESS_CONTINUES_CONFIG.invulnTicks - 2)) {
			frames.push(f);
			step(s, f, config);
			expect(s.events.playerHits).toBe(0);
		}
		for (const f of walk(600)) {
			frames.push(f);
			step(s, f, config);
		}
		expect(s.continues!.used).toBe(1);

		const continued: Recording = { seed: recording.seed, spawn: recording.spawn, frames };
		const decoded = decodeRecording(encodeRecording(continued), LIMITS);
		expect(decoded.ok).toBe(true);
		if (!decoded.ok) return;
		expect(decoded.recording.frames).toEqual(frames);
		const replayed = runReplay(decoded.recording, config);
		expect(hashState(replayed)).toBe(hashState(s));
		expect(replayed.continues!.used).toBe(1);
		// The same inputs without the config: the player stays dead, so the hashes differ.
		const plain = runReplay(decoded.recording, buildRunConfig(run.seed, { scoring: {} }).config);
		expect([plain.player.dead, plain.continues]).toEqual([1, undefined]);
	});
});
