// docs/MAGE.md MG4: the builds for the Mage (the wand: missiles and the Arcane Nova). Riposte off the Nova (the wave on
// the cast tick, the cap, nothing for a Nova that erased nothing), Counterstrike's ring and returns (5 erased; 4: the
// crescent), Thunder Guard (a spark per erased bullet, THUNDER_GUARD_MAX a cast; never from a staggered Jackal's
// parry entry: the review fix 2), Stillwater (a Nova within 3 s of
// the cut gives it back, once; not after; not without an erased bullet; the Nova's cooldown against the window),
// Rebuke (a Nova that braces fires the ring instead of the forward wave; a roll brace fires it at once), Mirror Cloak
// (the Nova's erased bullets fly back as the Knight's guard's do, never missiles, not even at the missile's speed: the
// review fix 1), Flurry (every 6th missile a triple
// at the web (3, 0.12) shape: missiles that home and burst; none before level III), Storm Blade (every 5th missile hit
// sparks; a Mirror Cloak reflection's hit never counts), Full Heart (every Nova at full hearts strikes the beam along
// the facing; none below full hearts or on cooldown), Bastion (the pip; Nova and roll braces add up in the room's
// total; `braceCount` restarts with every Nova as with every guard; the Nova's reach is not widened), Citadel and Stone
// Heart from a Nova's brace, and determinism with all of it. The Knight's own specs (riposte, duos, legendaryDuos,
// bastion, evolutions) and the replay lock (run/mageLock) prove nothing changed for the Knight and the Archer.
import "shared/sim/testing";
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	BASTION_ARMOR_PIPS,
	BASTION_BRACE_BULLETS,
	BUILDS_CONFIG,
	Boon,
	BraceKind,
	BuildEffect,
	BulletKind,
	BulletPayload,
	Button,
	CITADEL_BRACE_COOLDOWN_TICKS,
	COUNTERSTRIKE_RING_ERASED,
	COUNTERSTRIKE_RING_HALF_ANGLE_COS,
	DEFAULT_BOUNDS,
	Duo,
	FLURRY_ARROW_COUNT,
	FLURRY_ARROW_EVERY,
	FLURRY_ARROW_SPREAD,
	FULL_HEART_RANGE,
	FlurryKind,
	JACKAL,
	JACKAL_ATTACK_LUNGE,
	JACKAL_DIR_X,
	JACKAL_DIR_Z,
	JACKAL_HIT_BITS,
	JACKAL_LUNGE,
	JACKAL_STAGGER,
	JACKAL_TARGET,
	MIRROR_BULLET_DAMAGE,
	RIPOSTE_MAX_COUNT,
	RIPOSTE_WAVE_HALF_ANGLE_COS,
	Relic,
	STILLWATER_TICKS,
	STILL_NONE,
	STONE_HEART_HEAL_HALF_HEARTS,
	STORM_BLADE_ARROW_HITS,
	SWORD_DATA,
	SimCtx,
	SparkFork,
	THUNDER_GUARD_MAX,
	V_AGGRO,
	WAND_DATA,
	WAND_FLURRY_MISSILES,
	WAND_MISSILE,
	WAND_REFLECT_SOURCE,
	WAND_V_NOVA_CD,
	WaveKind,
	arcTrig,
	buildSource,
	createSimState,
	duoCard,
	fireBurstRaw,
	grantCard,
	grantRelic,
	hashState,
	isWandMissile,
	packPayload,
	playerAt,
	playerHitDamage,
	step,
	stepParty,
	weaponIndex,
	weaponsAt,
	type ActorState,
	type EndlessFloorWorld,
	type InputFrame,
	type SimConfig,
	type SimState,
} from "shared/sim";
import { frame } from "shared/run/testing";

const SEED = 42;
const WAND = ["weapon.wand"];
/** Every frame aims along +Z (the Mage faces +Z). */
const IDLE = frame(0, 0, 0, 0, 1);
const NOVA = frame(0, 0, Button.ALT, 0, 1);
const FIRE = frame(0, 0, Button.FIRE, 0, 1);
const ROLL = frame(0, 0, Button.ROLL, 0, 1);
const CD = WAND_DATA.novaCooldownTicks;

function arena(loadout: ReadonlyArray<string>): (floor: number) => EndlessFloorWorld {
	const cache = new Map<number, EndlessFloorWorld>();
	return (floor) => {
		let w = cache.get(floor);
		if (w === undefined) {
			w = {
				floor,
				config: {
					bounds: DEFAULT_BOUNDS,
					loadout,
					encounter: { spawns: [], rooms: [], entranceRoom: -1, bossRoom: -1 },
				},
				bossFloor: false,
				spawnX: 0,
				spawnZ: 0,
				stairX: 1000,
				stairZ: 1000,
				roomSpawns: [],
				roomIdAt: () => -1,
			};
			cache.set(floor, w);
		}
		return w;
	};
}

function configOf(loadout: ReadonlyArray<string>, extra: Partial<SimConfig> = {}): SimConfig {
	return { endless: { runSeed: SEED, worldForFloor: arena(loadout) }, scoring: {}, builds: BUILDS_CONFIG, ...extra };
}

/** The Mage's arena (the wand only), builds and scoring on. */
const ARENA = configOf(WAND);
/** The Knight's arena (the sword only), for the Mirror Cloak comparison. */
const KNIGHT = configOf(["weapon.sword"]);
const PARTY2 = configOf(WAND, { scoring: { partySize: 2 }, party: { size: 2, loadouts: [WAND, WAND] } });

/** A fresh run whose players own each of `boons` once (in order), facing +Z after one idle tick. */
function fresh(boons: ReadonlyArray<number> = [], config: SimConfig = ARENA): SimState {
	const s = createSimState(SEED, 0, 0, config);
	for (let i = 0; i < (config.party?.size ?? 1); i++) for (const b of boons) grantCard(s, i, b);
	if (config.party !== undefined) stepParty(s, [IDLE, IDLE], config);
	else step(s, IDLE, config);
	return s;
}

/** Grants duo `duo` to player i (its two boons must be owned). */
function giveDuo(s: SimState, duo: number, i = 0): void {
	expect(grantCard(s, i, duoCard(duo))).toBeGreaterThanOrEqual(0);
}

function ctxOf(s: SimState, config: SimConfig = ARENA): SimCtx {
	return new SimCtx().bind(s, config.endless!.worldForFloor(s.endless!.floor).config, IDLE);
}

/** A stationary test.dummy (radius 0.5) at (x, z) with `hp`. */
function dummy(s: SimState, x: number, z: number, hp = 50, config: SimConfig = ARENA): ActorState {
	const a = ctxOf(s, config).spawnActor("test.dummy", x, z)!;
	a.hp = hp;
	a.hpMax = hp;
	a.spawnTick = -1;
	return a;
}

/** A stationary enemy bullet at (x, z). */
function enemyBullet(s: SimState, x: number, z: number): void {
	const c = s.combat;
	c.enemySpawned += fireBurstRaw(c.enemyBullets, 1, x, z, 0, 1, 1, 0, 0, 3, packPayload(1, BulletKind.ENEMY, 1));
}

/** `n` bullets flying at the Mage (-Z, speed 6) from 0.9 ahead, 4 a row: a reflection flies back +Z. */
function incoming(s: SimState, n: number): void {
	const c = s.combat;
	const p = playerAt(s, 0);
	for (let k = 0; k < n; k++) {
		const x = p.x - 0.6 + 0.4 * (k % 4);
		const z = p.z + 0.9 + 0.2 * math.floor(k / 4);
		c.enemySpawned += fireBurstRaw(c.enemyBullets, 1, x, z, 0, -1, 1, 0, 6, 3, packPayload(1, BulletKind.ENEMY, 1));
	}
}

/** Live enemy bullets. */
function enemyBullets(s: SimState): number {
	let n = 0;
	s.combat.enemyBullets.forEachActive(() => {
		n++;
		return false;
	});
	return n;
}

/** `n` stationary bullets in front of player i, 4 a row from 0.9 ahead by 0.2 (inside the Nova's 2.4 for up to 32). */
function volleyInFront(s: SimState, n: number, i = 0): void {
	const p = playerAt(s, i);
	for (let k = 0; k < n; k++) enemyBullet(s, p.x - 0.6 + 0.4 * (k % 4), p.z + 0.9 + 0.2 * math.floor(k / 4));
}

function bp(s: SimState, i = 0) {
	return s.builds!.players[i];
}

interface WaveLog {
	kind: number[];
	damage: number[];
	halfCos: number[];
	count: number[];
	tick: number[];
}

/** Steps `n` ticks of `input` (solo), collecting the spawned waves. */
function run(s: SimState, n: number, log?: WaveLog, input: InputFrame = IDLE, config: SimConfig = ARENA): WaveLog {
	const out = log ?? { kind: [], damage: [], halfCos: [], count: [], tick: [] };
	for (let t = 0; t < n; t++) {
		step(s, input, config);
		const e = s.builds!.events;
		for (let k = 0; k < e.waveKind.size(); k++) {
			out.kind.push(e.waveKind[k]);
			out.damage.push(e.waveDamage[k]);
			out.halfCos.push(e.waveHalfCos[k]);
			out.count.push(e.counterCount[k]);
			out.tick.push(s.tick - 1);
		}
	}
	return out;
}

/** A Nova (the ALT press) erasing `n` bullets in front, then `after` idle ticks; the waves it sent. */
function novaOf(s: SimState, n: number, after = 40): WaveLog {
	volleyInFront(s, n);
	const log = run(s, 1, undefined, NOVA);
	return run(s, after, log);
}

/** Live player bullets of kind SHARD whose source is Counterstrike's (BuildEffect.RIPOSTE, gen 0). */
function returns(s: SimState): number {
	const source = buildSource(BuildEffect.RIPOSTE, 0);
	let n = 0;
	s.combat.playerBullets.forEachActive((_i, _pos, payload) => {
		if (
			BulletPayload.get(payload, "kind") === BulletKind.SHARD &&
			BulletPayload.get(payload, "source") === source
		) {
			n++;
		}
		return false;
	});
	return n;
}

interface Shot {
	source: number;
	missile: boolean;
	x: number;
	z: number;
	vx: number;
	vz: number;
}

/** Every live player bullet of kind PLAYER (source, missile test, position, velocity). */
function playerShots(s: SimState): Shot[] {
	const out: Shot[] = [];
	const bullets = s.combat.playerBullets;
	bullets.forEachActive((i, pos, payload) => {
		if (BulletPayload.get(payload, "kind") !== BulletKind.PLAYER) return false;
		const v = bullets.velocityAt(i);
		out.push({
			source: BulletPayload.get(payload, "source"),
			missile: isWandMissile(payload, v.x, v.z),
			x: pos.x,
			z: pos.z,
			vx: v.x,
			vz: v.z,
		});
		return false;
	});
	return out;
}

describe("Riposte off the Arcane Nova (docs/MAGE.md MG4)", () => {
	it("a Nova that erases 4 sends the forward wave on its cast tick: 4 to an enemy 6 ahead, none behind", () => {
		const s = fresh([Boon.RIPOSTE]);
		const ahead = dummy(s, 0, 6);
		const behind = dummy(s, 0, -3.5);
		const castTick = s.tick;
		const log = novaOf(s, 4);
		expect([log.kind, log.damage, log.count, log.halfCos]).toEqual([
			[WaveKind.FORWARD],
			[4],
			[4],
			[RIPOSTE_WAVE_HALF_ANGLE_COS],
		]);
		expect(log.tick).toEqual([castTick]);
		expect([ahead.hp, behind.hp]).toEqual([46, 50]);
		expect([s.builds!.waves.size(), bp(s).riposteCount]).toEqual([0, 0]);
	});

	it("a Nova that erases nothing sends nothing; the cap is 6 at level I, 10 at II", () => {
		const s = fresh([Boon.RIPOSTE]);
		dummy(s, 0, 4);
		expect(novaOf(s, 0).kind).toEqual([]);
		const out: number[] = [];
		for (const level of [1, 2]) {
			const boons: number[] = [];
			for (let k = 0; k < level; k++) boons.push(Boon.RIPOSTE);
			const t = fresh(boons);
			const a = dummy(t, 0, 4, 100);
			const log = novaOf(t, 12);
			expect(log.count).toEqual([12]);
			out.push(log.damage[0], 100 - a.hp);
		}
		expect(out).toEqual([6, 6, 10, 10]);
	});

	it("each Nova is its own guard: the second's wave counts only its own erases", () => {
		const s = fresh([Boon.RIPOSTE]);
		dummy(s, 0, 6, 1000);
		let log = novaOf(s, 3, CD);
		volleyInFront(s, 2);
		log = run(s, 1, log, NOVA);
		expect([log.count, log.damage]).toEqual([
			[3, 2],
			[3, 2],
		]);
	});

	it("without Riposte a Nova sends no wave", () => {
		const s = fresh();
		dummy(s, 0, 4);
		expect(novaOf(s, 6).kind).toEqual([]);
	});
});

describe("Counterstrike (Riposte III) off the Nova", () => {
	it("5 erased: a full ring (the enemy behind struck) and 5 returns; 4: the forward wave, no returns", () => {
		for (const n of [COUNTERSTRIKE_RING_ERASED, COUNTERSTRIKE_RING_ERASED - 1]) {
			const s = fresh([Boon.RIPOSTE, Boon.RIPOSTE, Boon.RIPOSTE]);
			const behind = dummy(s, 0, -3.5);
			dummy(s, 3.5, 0);
			volleyInFront(s, n);
			const log = run(s, 1, undefined, NOVA);
			const ring = n >= COUNTERSTRIKE_RING_ERASED;
			expect(log.kind).toEqual([ring ? WaveKind.RING : WaveKind.FORWARD]);
			expect(log.halfCos).toEqual([ring ? COUNTERSTRIKE_RING_HALF_ANGLE_COS : RIPOSTE_WAVE_HALF_ANGLE_COS]);
			expect(returns(s)).toBe(ring ? n : 0);
			run(s, 20, log);
			expect(behind.hp < 50).toBe(ring);
		}
	});
});

describe("Thunder Guard (Riposte + Chain Spark) off the Nova", () => {
	it("each erased bullet sparks from where it was, at most THUNDER_GUARD_MAX a cast; none without the duo", () => {
		for (const duo of [true, false]) {
			const s = fresh([Boon.RIPOSTE, Boon.CHAIN_SPARK]);
			if (duo) giveDuo(s, Duo.THUNDER_GUARD);
			const a = dummy(s, 0, 3, 100);
			volleyInFront(s, 10);
			step(s, NOVA, ARENA);
			const e = s.builds!.events;
			const g = s.score!.events;
			expect(g.guardX.size()).toBe(10);
			const xs: number[] = [];
			const zs: number[] = [];
			for (let k = 0; k < e.sparkFork.size(); k++) {
				if (e.sparkFork[k] !== SparkFork.THUNDER) continue;
				xs.push(e.sparkX1[k]);
				zs.push(e.sparkZ1[k]);
			}
			const wantX: number[] = [];
			const wantZ: number[] = [];
			for (let k = 0; k < (duo ? THUNDER_GUARD_MAX : 0); k++) {
				wantX.push(g.guardX[k]);
				wantZ.push(g.guardZ[k]);
			}
			expect([xs, zs]).toEqual([wantX, wantZ]);
			// The Nova's ring (2.4) and the wave's first tick (0.4) never reach the dummy (3 away, radius 0.5).
			expect(a.hp).toBe(duo ? 100 - THUNDER_GUARD_MAX : 100);
		}
	});

	it("a Nova that staggers a lunging Jackal sparks from the erased bullets only, never the Jackal's parry entry", () => {
		// docs/MAGE.md "Review fixes (as built)" 2: the actor walk pushes the Jackal's entry before the erased bullets'.
		for (const n of [3, THUNDER_GUARD_MAX + 2]) {
			const s = fresh([Boon.RIPOSTE, Boon.CHAIN_SPARK]);
			giveDuo(s, Duo.THUNDER_GUARD);
			const j = ctxOf(s).spawnActor(JACKAL.id, 1.5, 0)!;
			j.hp = 100;
			j.hpMax = 100;
			j.v[V_AGGRO] = 1;
			j.aiState = JACKAL_LUNGE;
			j.attack = JACKAL_ATTACK_LUNGE;
			j.aiTicks = 5;
			j.v[JACKAL_DIR_X] = 0;
			j.v[JACKAL_DIR_Z] = 1;
			j.v[JACKAL_HIT_BITS] = 1;
			j.v[JACKAL_TARGET] = 0;
			j.spawnTick = s.tick; // held still this tick: the Nova meets it lunging (and no spark targets it)
			dummy(s, 0, 3, 100); // the sparks' target
			volleyInFront(s, n);
			step(s, NOVA, ARENA);
			expect(j.aiState).toBe(JACKAL_STAGGER);
			const e = s.builds!.events;
			const g = s.score!.events;
			// The Jackal's parry entry first (its rim toward the Mage), then one per erased bullet.
			expect(g.guardX.size()).toBe(n + 1);
			expect(g.guardX[0]).toBeCloseTo(1.5 - j.radius, 9);
			const xs: number[] = [];
			const zs: number[] = [];
			for (let k = 0; k < e.sparkFork.size(); k++) {
				if (e.sparkFork[k] !== SparkFork.THUNDER) continue;
				xs.push(e.sparkX1[k]);
				zs.push(e.sparkZ1[k]);
			}
			const wantX: number[] = [];
			const wantZ: number[] = [];
			for (let k = 1; k <= math.min(n, THUNDER_GUARD_MAX); k++) {
				wantX.push(g.guardX[k]);
				wantZ.push(g.guardZ[k]);
			}
			expect([xs, zs]).toEqual([wantX, wantZ]);
		}
	});
});

describe("Stillwater (Composure + Riposte) off the Nova", () => {
	function owner(): SimState {
		const s = fresh([Boon.RIPOSTE, Boon.COMPOSURE]);
		giveDuo(s, Duo.STILLWATER);
		return s;
	}

	/** A hit on the Mage at x3.0 (no i-frames): the cut. */
	function cut(s: SimState): void {
		s.score!.combo = 30;
		s.score!.comboTimer = 1000;
		s.player.iframeTicks = 0;
		enemyBullet(s, s.player.x, s.player.z);
		step(s, IDLE, ARENA);
	}

	it("an erasing Nova within 3 s of the cut gives it back, once", () => {
		const s = owner();
		cut(s);
		const b = s.builds!;
		expect([b.stillCombo, b.stillTick]).toEqual([30, s.tick - 1]);
		expect(s.score!.combo < 30).toBe(true);
		run(s, STILLWATER_TICKS - 2);
		volleyInFront(s, 1);
		step(s, NOVA, ARENA);
		expect([s.score!.combo, b.stillTick]).toEqual([30, STILL_NONE]);
		run(s, CD);
		s.score!.combo = 12;
		volleyInFront(s, 1);
		step(s, NOVA, ARENA);
		expect(s.score!.combo).toBe(12);
	});

	it("not after 3 s; not from a Nova that erased nothing (the record kept)", () => {
		const late = owner();
		cut(late);
		late.score!.comboTimer = 1000;
		run(late, STILLWATER_TICKS + 1);
		const before = late.score!.combo;
		volleyInFront(late, 1);
		step(late, NOVA, ARENA);
		expect([late.score!.combo, late.builds!.stillTick]).toEqual([before, STILL_NONE]);

		const empty = owner();
		cut(empty);
		step(empty, NOVA, ARENA);
		expect(empty.builds!.stillTick).never.toBe(STILL_NONE);
		expect(weaponsAt(empty, 0).sets[0].v[WAND_V_NOVA_CD]).toBe(CD); // the Nova was cast
	});

	it("the cooldown against the window: a Nova cast 60 ticks before the cut is ready on its last tick, 59 is not", () => {
		function restored(before: number): boolean {
			const s = owner();
			step(s, NOVA, ARENA); // a Nova with nothing to erase starts the cooldown
			run(s, before - 1);
			cut(s); // `before` ticks after the cast
			const b = s.builds!;
			const cutTick = b.stillTick;
			// Until the window closes: ALT pressed on the first tick the Nova can be cast (its countdown reaches 0).
			const v = weaponsAt(s, 0).sets[0].v;
			while (s.tick <= cutTick + STILLWATER_TICKS) {
				const ready = v[WAND_V_NOVA_CD] <= 1;
				if (ready) volleyInFront(s, 1);
				step(s, ready ? NOVA : IDLE, ARENA);
				if (ready) expect(v[WAND_V_NOVA_CD]).toBe(CD);
				if (b.stillTick === STILL_NONE) return true;
			}
			return false;
		}
		expect(CD - STILLWATER_TICKS).toBe(60);
		expect([restored(60), restored(59)]).toEqual([true, false]);
	});
});

describe("Rebuke (Bastion + Riposte) off the Nova and the roll", () => {
	function owner(duo = true): SimState {
		const s = fresh([Boon.RIPOSTE, Boon.BASTION]);
		if (duo) giveDuo(s, Duo.REBUKE);
		return s;
	}

	it("a Nova that braces fires the full ring on its cast tick instead of the forward wave", () => {
		for (const duo of [true, false]) {
			const s = owner(duo);
			s.player.armor = 0;
			const behind = dummy(s, 0, -3.5);
			const log = novaOf(s, BASTION_BRACE_BULLETS);
			expect(s.player.armor).toBe(1);
			expect(log.kind).toEqual([duo ? WaveKind.REBUKE : WaveKind.FORWARD]);
			expect(log.damage).toEqual([RIPOSTE_MAX_COUNT[0]]);
			expect(behind.hp).toBe(duo ? 50 - RIPOSTE_MAX_COUNT[0] : 50);
			expect(bp(s).rebukePending).toBe(0);
		}
	});

	it("a Mage's roll through BASTION_BRACE_BULLETS bullets that restores a pip fires the ring at once", () => {
		const s = owner();
		s.player.armor = 0;
		const behind = dummy(s, 0, -3.5);
		let log = run(s, 1, undefined, ROLL);
		s.player.rollDirX = 0;
		s.player.rollDirZ = 0;
		for (let k = 0; k < BASTION_BRACE_BULLETS; k++) enemyBullet(s, s.player.x, s.player.z);
		log = run(s, 1, log);
		expect(s.player.armor).toBe(1);
		expect([log.kind, log.damage, log.count]).toEqual([
			[WaveKind.REBUKE],
			[RIPOSTE_MAX_COUNT[0]],
			[BASTION_BRACE_BULLETS],
		]);
		run(s, 20, log);
		expect(behind.hp).toBe(50 - RIPOSTE_MAX_COUNT[0]);
	});
});

describe("Mirror Cloak off the Nova", () => {
	it("the Nova's erased bullets fly back as the Knight guard's do: one each, their own source, never missiles", () => {
		const mage = fresh();
		const knight = fresh([], KNIGHT);
		for (const s of [mage, knight]) {
			grantRelic(s, 0, Relic.MIRROR_CLOAK);
			incoming(s, 6);
		}
		step(mage, NOVA, ARENA);
		step(knight, NOVA, KNIGHT); // the Knight's ALT is the guard
		const m = playerShots(mage);
		const k = playerShots(knight);
		expect([m.size(), k.size()]).toEqual([6, 6]);
		for (const shot of m) {
			expect([shot.source, shot.missile]).toEqual([WAND_REFLECT_SOURCE, false]);
			// Flying back the way the volley came: +Z at its own speed, away from the Mage.
			expect([math.abs(shot.vx) < 1e-12, shot.vz]).toEqual([true, 6]);
		}
		const swordSource = weaponIndex("weapon.sword") + 1;
		for (const shot of k) expect(shot.source).toBe(swordSource);
	});

	it("a reflected bullet at the missile's own speed (the sniper's 9) never steers, bursts or counts for Storm Blade", () => {
		// docs/MAGE.md "Review fixes (as built)" 1: the reflection carries WAND_REFLECT_SOURCE, never the wand's.
		const s = fresh([Boon.CHAIN_SPARK, Boon.SWIFT_STRIKES]);
		giveDuo(s, Duo.STORM_BLADE);
		grantRelic(s, 0, Relic.MIRROR_CLOAK);
		const p = playerAt(s, 0);
		const struck = dummy(s, p.x, p.z + 4, 1000); // straight down the reflection's line
		const beside = dummy(s, p.x + 0.55, p.z + 4.2, 1000); // within the splash (0.6) of the struck one, off the line
		const aside = dummy(s, p.x + 3, p.z + 1.5, 1000); // within the seek range (7): a missile would turn toward it
		// A sniper's slow shot (BulletKind.SNIPER, speed 9 = WAND_DATA.missileSpeed) coming straight at the Mage.
		const c = s.combat;
		const payload = packPayload(1, BulletKind.SNIPER, 1);
		c.enemySpawned += fireBurstRaw(
			c.enemyBullets,
			1,
			p.x,
			p.z + 0.9,
			0,
			-1,
			1,
			0,
			WAND_DATA.missileSpeed,
			3,
			payload,
		);
		step(s, NOVA, ARENA);
		const back = playerShots(s);
		expect(back.size()).toBe(1);
		expect([back[0].source, back[0].missile, back[0].vz]).toEqual([
			WAND_REFLECT_SOURCE,
			false,
			WAND_DATA.missileSpeed,
		]);
		// It flies straight (no steering toward `aside`) until it strikes.
		for (let t = 0; t < 30 && playerShots(s).size() > 0; t++) {
			step(s, IDLE, ARENA);
			for (const shot of playerShots(s)) expect(math.abs(shot.vx) < 1e-12).toBe(true);
		}
		expect(playerShots(s).size()).toBe(0);
		// The struck one took the reflection (and the Nova never reached it); no burst, no Storm Blade count or spark.
		expect([1000 - struck.hp, beside.hp, aside.hp]).toEqual([
			playerHitDamage(s, 0, MIRROR_BULLET_DAMAGE),
			1000,
			1000,
		]);
		expect([bp(s).bigHits, s.builds!.events.sparkGen.size()]).toEqual([0, 0]);
	});

	it("without the relic nothing is reflected", () => {
		const s = fresh();
		incoming(s, 6);
		step(s, NOVA, ARENA);
		expect([s.score!.events.guardX.size(), playerShots(s).size()]).toEqual([6, 0]);
	});
});

describe("Flurry (Swift Strikes III): missiles in threes", () => {
	it("the triple's shape (3 @ 0.12) is in the web arc table: no port row", () => {
		const shape = arcTrig(WAND_FLURRY_MISSILES.count, WAND_FLURRY_MISSILES.spread);
		expect([shape.count, shape.spread, shape.full]).toEqual([3, 0.12, false]);
		expect([WAND_FLURRY_MISSILES.count, WAND_FLURRY_MISSILES.spread]).toEqual([
			FLURRY_ARROW_COUNT,
			FLURRY_ARROW_SPREAD,
		]);
		expect([WAND_FLURRY_MISSILES.speed, WAND_FLURRY_MISSILES.damage]).toEqual([
			WAND_MISSILE.speed,
			WAND_MISSILE.damage,
		]);
	});

	it("every FLURRY_ARROW_EVERY-th missile is three (a MISSILES Flurry event); none below level III", () => {
		for (const level of [3, 2]) {
			const boons: number[] = [];
			for (let k = 0; k < level; k++) boons.push(Boon.SWIFT_STRIKES);
			const s = fresh(boons);
			const fired: number[] = [];
			const kinds: number[] = [];
			let before = s.combat.playerSpawned;
			for (let t = 0; t < 400 && fired.size() < 2 * FLURRY_ARROW_EVERY; t++) {
				step(s, FIRE, ARENA);
				const n = s.combat.playerSpawned - before;
				before = s.combat.playerSpawned;
				if (n > 0) fired.push(n);
				const e = s.builds!.events;
				for (let k = 0; k < e.flurryKind.size(); k++) kinds.push(e.flurryKind[k], e.flurryFired[k]);
			}
			const want: number[] = [];
			for (let k = 1; k <= 2 * FLURRY_ARROW_EVERY; k++)
				want.push(level === 3 && k % FLURRY_ARROW_EVERY === 0 ? FLURRY_ARROW_COUNT : 1);
			expect(fired).toEqual(want);
			expect(kinds).toEqual(level === 3 ? [FlurryKind.MISSILES, 3, FlurryKind.MISSILES, 3] : []);
			for (const shot of playerShots(s)) expect(shot.missile).toBe(true);
		}
	});

	it("the triple's missiles home onto an enemy off the facing and each bursts", () => {
		const s = fresh([Boon.SWIFT_STRIKES, Boon.SWIFT_STRIKES, Boon.SWIFT_STRIKES]);
		const a = dummy(s, 2, 5, 100);
		const b = dummy(s, 2.5, 5, 100);
		bp(s).arrows = FLURRY_ARROW_EVERY - 1; // the next missile is the triple
		step(s, FIRE, ARENA);
		const shots = playerShots(s);
		expect(shots.size()).toBe(3);
		for (let t = 0; t < 120; t++) step(s, IDLE, ARENA);
		// Three hits: WAND_DATA.damage to the struck one and splashDamage to the other (0.5 apart), whichever was struck.
		expect(200 - a.hp - b.hp).toBe(3 * (WAND_DATA.damage + WAND_DATA.splashDamage));
		expect(playerShots(s).size()).toBe(0);
	});
});

describe("Storm Blade (Chain Spark + Swift Strikes): every 5th missile hit", () => {
	it("sparks from the enemy hit (Chain Spark I: 2 to the next enemy); bigHits counts the rest", () => {
		const s = fresh([Boon.CHAIN_SPARK, Boon.SWIFT_STRIKES]);
		giveDuo(s, Duo.STORM_BLADE);
		const a = dummy(s, 0, 3, 1000);
		const b = dummy(s, 3, 3, 1000);
		const sparkGens: number[] = [];
		for (let t = 0; t < 400; t++) {
			step(s, FIRE, ARENA);
			for (const g of s.builds!.events.sparkGen) sparkGens.push(g);
		}
		// The burst (0.6) never reaches b (3 away): a takes the missiles, b the sparks.
		const hits = (1000 - a.hp) / WAND_DATA.damage;
		expect(hits >= 2 * STORM_BLADE_ARROW_HITS).toBe(true);
		const sparks = math.floor(hits / STORM_BLADE_ARROW_HITS);
		expect([1000 - b.hp, sparkGens.size(), bp(s).bigHits]).toEqual([2 * sparks, sparks, hits % 5]);
		for (const g of sparkGens) expect(g).toBe(0);
	});

	it("without the duo nothing counts; a Mirror Cloak reflection's hit never counts", () => {
		const none = fresh([Boon.CHAIN_SPARK, Boon.SWIFT_STRIKES]);
		const a = dummy(none, 0, 3, 1000);
		for (let t = 0; t < 200; t++) step(none, FIRE, ARENA);
		expect([a.hp < 1000, bp(none).bigHits, none.builds!.events.sparkGen.size()]).toEqual([true, 0, 0]);

		const s = fresh([Boon.CHAIN_SPARK, Boon.SWIFT_STRIKES]);
		giveDuo(s, Duo.STORM_BLADE);
		grantRelic(s, 0, Relic.MIRROR_CLOAK);
		const target = dummy(s, 0, 4, 1000);
		incoming(s, 4);
		step(s, NOVA, ARENA);
		for (let t = 0; t < 60; t++) step(s, IDLE, ARENA);
		expect(target.hp < 1000).toBe(true); // the reflections struck it
		expect(bp(s).bigHits).toBe(0);
	});
});

describe("Full Heart (Hearty + Sharpened): the Nova's beam", () => {
	function owner(): SimState {
		const s = fresh([Boon.HEARTY, Boon.SHARPENED]);
		giveDuo(s, Duo.FULL_HEART);
		s.player.hearts = s.player.heartsMax;
		return s;
	}

	it("at full hearts every Nova strikes the beam along the facing (the finisher's damage); not below full", () => {
		for (const full of [true, false]) {
			const s = owner();
			if (!full) s.player.hearts = s.player.heartsMax - 1;
			const far = dummy(s, 0, FULL_HEART_RANGE - 0.5, 100); // beyond the Nova's ring, inside the beam
			const side = dummy(s, 3.5, 0, 100);
			step(s, NOVA, ARENA);
			const e = s.builds!.events;
			if (full) {
				const p = s.player;
				expect([e.beamOwner, e.beamStruck, e.beamX1, e.beamZ1]).toEqual([[0], [1], [p.x], [p.z]]);
				expect([e.beamX2[0], e.beamZ2[0]]).toEqual([
					p.x + p.faceX * FULL_HEART_RANGE,
					p.z + p.faceZ * FULL_HEART_RANGE,
				]);
				// The finisher's damage x Sharpened (playerHitDamage), as the Knight's beam.
				expect(far.hp).toBe(100 - playerHitDamage(s, 0, SWORD_DATA.finisherDamage));
			} else {
				expect(e.beamOwner).toEqual([]);
				expect(far.hp).toBe(100);
			}
			expect(side.hp).toBe(100);
		}
	});

	it("a press on cooldown casts nothing and strikes no beam", () => {
		const s = owner();
		step(s, NOVA, ARENA);
		step(s, IDLE, ARENA);
		step(s, NOVA, ARENA);
		expect(s.builds!.events.beamOwner).toEqual([]);
	});
});

describe("Bastion for the Mage: the pip, Nova and roll braces", () => {
	it("the pick adds BASTION_ARMOR_PIPS to armorMax and armor", () => {
		const s = fresh();
		const p = s.player;
		const before = [p.armor, p.armorMax];
		grantCard(s, 0, Boon.BASTION);
		expect([p.armor, p.armorMax]).toEqual([before[0] + BASTION_ARMOR_PIPS, before[1] + BASTION_ARMOR_PIPS]);
	});

	it("Novas and a roll add up to the room's brace; each Nova restarts braceCount as a guard does", () => {
		const s = fresh([Boon.BASTION]);
		s.player.armor = 0;
		const b = bp(s);
		volleyInFront(s, 4);
		step(s, NOVA, ARENA);
		expect([b.braceCount, b.braceTotal]).toEqual([4, 4]);
		run(s, CD);
		volleyInFront(s, 3);
		step(s, NOVA, ARENA);
		expect([b.braceCount, b.braceTotal, s.player.armor]).toEqual([3, 7, 0]);
		// A roll through the rest (BASTION_BRACE_BULLETS - 7) braces.
		step(s, ROLL, ARENA);
		s.player.rollDirX = 0;
		s.player.rollDirZ = 0;
		for (let k = 0; k < BASTION_BRACE_BULLETS - 7; k++) enemyBullet(s, s.player.x, s.player.z);
		step(s, IDLE, ARENA);
		expect([s.player.armor, b.braceReady, s.builds!.events.braceKind]).toEqual([1, 0, [BraceKind.PIP]]);
	});

	it("Bastion does not widen the Nova: a bullet just beyond its reach stays", () => {
		const s = fresh([Boon.BASTION]);
		enemyBullet(s, 0, WAND_DATA.novaRadius + 0.05);
		enemyBullet(s, 0, -(WAND_DATA.novaRadius - 0.05));
		step(s, NOVA, ARENA);
		expect([s.score!.events.guardX.size(), enemyBullets(s)]).toEqual([1, 1]);
	});
});

describe("Citadel and Stone Heart from a Nova's brace", () => {
	it("Citadel: no once per room; a second Nova brace after the 5 s cooldown restores again", () => {
		const s = fresh([Boon.BASTION, Boon.WARDING]);
		giveDuo(s, Duo.CITADEL);
		const p = s.player;
		const b = bp(s);
		p.armor = 0;
		volleyInFront(s, BASTION_BRACE_BULLETS);
		step(s, NOVA, ARENA);
		expect([p.armor, b.braceCooldown]).toEqual([1, CITADEL_BRACE_COOLDOWN_TICKS - 1]);
		// The Nova is ready again (240) before Citadel (300): that Nova's 10 count toward the next brace, held.
		p.armor = 0;
		run(s, CD);
		volleyInFront(s, BASTION_BRACE_BULLETS);
		step(s, NOVA, ARENA);
		expect([p.armor, b.braceCooldown > 0, b.braceTotal]).toEqual([0, true, BASTION_BRACE_BULLETS]);
		while (b.braceCooldown > 0) step(s, IDLE, ARENA);
		run(s, CD);
		volleyInFront(s, 1);
		step(s, NOVA, ARENA);
		expect([p.armor, b.braceTotal]).toEqual([1, 0]);
	});

	it("Stone Heart: a Nova brace at full armor heals half a heart", () => {
		const s = fresh([Boon.BASTION, Boon.HEARTY]);
		giveDuo(s, Duo.STONE_HEART);
		const p = s.player;
		p.hearts = p.heartsMax - 2;
		volleyInFront(s, BASTION_BRACE_BULLETS);
		step(s, NOVA, ARENA);
		expect([p.hearts, p.armor]).toEqual([p.heartsMax - 2 + STONE_HEART_HEAL_HALF_HEARTS, p.armorMax]);
		expect(s.builds!.events.braceKind).toEqual([BraceKind.HEAL]);
	});
});

describe("Mage builds determinism (MG4)", () => {
	it("a co-op Mage room with Counterstrike, the duos, Flurry, Full Heart and Mirror Cloak: two runs hash alike", () => {
		function once(): string[] {
			const s = fresh(
				[
					Boon.RIPOSTE,
					Boon.RIPOSTE,
					Boon.RIPOSTE,
					Boon.CHAIN_SPARK,
					Boon.COMPOSURE,
					Boon.BASTION,
					Boon.SWIFT_STRIKES,
					Boon.SWIFT_STRIKES,
					Boon.SWIFT_STRIKES,
					Boon.HEARTY,
					Boon.SHARPENED,
				],
				PARTY2,
			);
			for (let i = 0; i < 2; i++) {
				for (const d of [Duo.THUNDER_GUARD, Duo.STILLWATER, Duo.REBUKE, Duo.STORM_BLADE, Duo.FULL_HEART])
					giveDuo(s, d, i);
				grantRelic(s, i, Relic.MIRROR_CLOAK);
			}
			playerAt(s, 1).x = 2;
			for (let k = 0; k < 6; k++) dummy(s, -3 + 1.2 * k, 5, 60, PARTY2);
			const hashes: string[] = [];
			for (let t = 0; t < 600; t++) {
				if (t % 30 === 0) {
					volleyInFront(s, 8, 0);
					volleyInFront(s, 8, 1);
				}
				const a = t % 7 === 0 ? NOVA : FIRE;
				const b = t % 11 === 0 ? NOVA : t % 3 === 0 ? IDLE : FIRE;
				stepParty(s, [a, b], PARTY2);
				hashes.push(hashState(s));
			}
			return hashes;
		}
		expect(once()).toEqual(once());
	});
});
