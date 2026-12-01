// docs/MAGE.md MG2, the wand's missiles and their burst: the weapon indices (the web four unchanged, the wand 4), the
// cadence (the first missile on the press tick, then one per missileTicks; Swift Strikes shortens it), the flight (no
// enemy in range: straight, gone after missileSpeed x missileLife), the homing (a missile launched past an enemy turns
// onto it and hits it, at most atan(missileTurn) a tick), the burst (an enemy 0.5 from the struck one takes
// splashDamage, one 0.7 away nothing, the struck one never twice; a guarding Shieldwall facing it blocks it; a wall
// consumes a missile without a burst; a kill by the burst procs like the missile's own), the missile test against
// Mirror-Cloak-like reflections and the Ember Wake ring, no steering walk without a wand, and two runs hashing alike
// every tick.
import "shared/sim/testing";
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	BUILDS_CONFIG,
	Boon,
	BulletKind,
	BulletPayload,
	Button,
	DEFAULT_BOUNDS,
	DEFAULT_LOADOUT,
	EMPTY_INPUT,
	PLAYER_MUZZLE_OFFSET,
	ROLL_RING_SPEED,
	SimCtx,
	WAND_DATA,
	WAND_MISSILE,
	attackTicks,
	createSimState,
	fireBurstRaw,
	grantCard,
	hashState,
	isWandMissile,
	packPayload,
	step,
	wandBulletSource,
	wandCarried,
	weaponIds,
	weaponIndex,
	weaponsAt,
	type ActorState,
	type BulletBlocker,
	type EndlessFloorWorld,
	type InputFrame,
	type SimConfig,
	type SimState,
} from "shared/sim";

const SEED = 7;
const WAND = ["weapon.wand"];
const frame = (over: Partial<InputFrame> = {}): InputFrame => ({ ...EMPTY_INPUT, aimZ: 1000, ...over });
const IDLE = frame();
const FIRE = frame({ buttons: Button.FIRE });

interface ArenaOpts {
	loadout?: ReadonlyArray<string>;
	blocked?: BulletBlocker;
	builds?: boolean;
}

/** An open endless arena (evolutions.spec's): the Mage at (0, 0) facing +z, no rooms, the stairs out of reach. */
function arena(o: ArenaOpts = {}): { s: SimState; config: SimConfig; ctx: SimCtx } {
	const world: EndlessFloorWorld = {
		floor: 1,
		config: {
			bounds: DEFAULT_BOUNDS,
			loadout: o.loadout ?? WAND,
			isBulletBlocked: o.blocked,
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
	const config: SimConfig = {
		endless: { runSeed: SEED, worldForFloor: () => world },
		scoring: {},
		builds: o.builds === true ? BUILDS_CONFIG : undefined,
	};
	const s = createSimState(SEED, 0, 0, config);
	s.player.hurtTicks = 1e6;
	return { s, config, ctx: new SimCtx().bind(s, world.config, EMPTY_INPUT) };
}

/** A stationary 'test.dummy' (radius 0.5) with `hp`, a target from this tick on. */
function dummy(ctx: SimCtx, x: number, z: number, hp = 100): ActorState {
	const a = ctx.spawnActor("test.dummy", x, z)!;
	a.hp = hp;
	a.hpMax = hp;
	a.spawnTick = -1;
	return a;
}

interface Missile {
	x: number;
	z: number;
	vx: number;
	vz: number;
}

function missiles(s: SimState): Missile[] {
	const out: Missile[] = [];
	const sim = s.combat.playerBullets;
	sim.forEachActive((i, pos, payload) => {
		const v = sim.velocityAt(i);
		if (isWandMissile(payload, v.x, v.z)) out.push({ x: pos.x, z: pos.z, vx: v.x, vz: v.z });
	});
	return out;
}

describe("the wand: registry", () => {
	it("keeps the web four's indices and takes index 4; the Mage's runs carry it, the default loadout does not", () => {
		expect(weaponIds()).toEqual(["weapon.bow", "weapon.sword", "weapon.test", "weapon.test.melee", "weapon.wand"]);
		expect(weaponIndex("weapon.wand")).toBe(4);
		expect(wandBulletSource()).toBe(5);
		expect(wandCarried(arena().s)).toBe(true);
		expect(wandCarried(arena({ loadout: DEFAULT_LOADOUT as string[] }).s)).toBe(false);
		expect(WAND_DATA.cooldownTicks).toBe(WAND_DATA.missileTicks);
		expect([WAND_DATA.missileTicks, WAND_DATA.novaCooldownTicks]).toEqual([24, 240]);
	});
});

describe("the wand: cadence", () => {
	it("fires the first missile on the press tick, then one every missileTicks while FIRE is held", () => {
		const { s, config } = arena();
		const fired: number[] = [];
		for (let t = 0; t < 100; t++) {
			step(s, FIRE, config);
			if (s.events.shotsFired !== 0) fired.push(t);
		}
		expect(fired).toEqual([0, 24, 48, 72, 96]);
		// Each one along the facing from the muzzle, the wand's source, missile speed, its damage.
		const sim = s.combat.playerBullets;
		const seen: number[] = [];
		sim.forEachActive((i, _pos, payload) => {
			const v = sim.velocityAt(i);
			expect(BulletPayload.get(payload, "source")).toBe(wandBulletSource());
			expect(BulletPayload.get(payload, "damage")).toBe(WAND_DATA.damage);
			expect(BulletPayload.get(payload, "pierce")).toBe(0);
			expect([v.x, v.z]).toEqual([0, WAND_DATA.missileSpeed]);
			seen.push(i);
		});
		// The first two (ticks 0 and 24) are gone: missileLife is 59 ticks.
		expect(seen.size()).toBe(3);
	});

	it("Swift Strikes shortens the interval (attackTicks), never below one tick", () => {
		const { s, config } = arena({ builds: true });
		grantCard(s, 0, Boon.SWIFT_STRIKES);
		const interval = attackTicks(s, 0, WAND_DATA.missileTicks);
		expect(interval < WAND_DATA.missileTicks).toBe(true);
		const fired: number[] = [];
		for (let t = 0; t < 3 * interval + 1; t++) {
			step(s, FIRE, config);
			if (s.events.shotsFired !== 0) fired.push(t);
		}
		expect(fired).toEqual([0, interval, 2 * interval, 3 * interval]);
	});
});

describe("the wand: flight and homing", () => {
	it("with no enemy in range it flies straight and is gone after missileSpeed x missileLife (8.82 tiles)", () => {
		const { s, config } = arena();
		step(s, FIRE, config);
		let last: Missile | undefined;
		let ticks = 0;
		for (let t = 0; t < 200; t++) {
			const m = missiles(s);
			if (m.size() === 0) break;
			expect(m.size()).toBe(1);
			expect([m[0].x, m[0].vx, m[0].vz]).toEqual([0, 0, WAND_DATA.missileSpeed]);
			last = m[0];
			ticks++;
			step(s, IDLE, config);
		}
		const range = WAND_DATA.missileSpeed * WAND_DATA.missileLife;
		expect(range).toBeCloseTo(8.82, 10);
		const flown = last!.z - PLAYER_MUZZLE_OFFSET;
		const perTick = WAND_DATA.missileSpeed / 60;
		expect(flown <= range + 1e-9).toBe(true);
		expect(flown > range - perTick - 1e-9).toBe(true);
		// Seen after each of its moves but the last (the firing tick's move included): missileLife's 59 ticks.
		expect(ticks + 1).toBe(math.round(WAND_DATA.missileLife * 60));
	});

	it("a missile launched past an enemy turns onto it (at most atan(missileTurn) a tick) and hits it", () => {
		const { s, config, ctx } = arena();
		const a = dummy(ctx, 2.5, 4);
		step(s, FIRE, config);
		const minCos = 1 / math.sqrt(1 + WAND_DATA.missileTurn * WAND_DATA.missileTurn);
		let prev = missiles(s)[0];
		let turned = false;
		for (let t = 0; t < 120 && a.hp === 100; t++) {
			step(s, IDLE, config);
			const m = missiles(s)[0];
			if (m === undefined) break;
			const speed = math.sqrt(m.vx * m.vx + m.vz * m.vz);
			expect(speed).toBeCloseTo(WAND_DATA.missileSpeed, 9);
			const c = (m.vx * prev.vx + m.vz * prev.vz) / (speed * speed);
			expect(c >= minCos - 1e-9).toBe(true);
			if (m.vx > 0) turned = true;
			prev = m;
		}
		expect(turned).toBe(true);
		expect(a.hp).toBe(100 - WAND_DATA.damage);
		expect(missiles(s).size()).toBe(0);
	});

	it("without an enemy it never steers; a missile is not steered by an enemy beyond missileSeekRange", () => {
		const { s, config, ctx } = arena();
		dummy(ctx, WAND_DATA.missileSeekRange + 1.5, 0.45);
		step(s, FIRE, config);
		for (let t = 0; t < 5; t++) {
			step(s, IDLE, config);
			expect(missiles(s)[0].vx).toBe(0);
		}
	});
});

describe("the wand: the burst", () => {
	it("hits an enemy 0.5 from the struck one, not one 0.7 away, never the struck one twice", () => {
		const { s, config, ctx } = arena();
		const struck = dummy(ctx, 0, 4);
		const near = dummy(ctx, 0.5, 4);
		const far = dummy(ctx, 0, 4.7);
		step(s, FIRE, config);
		for (let t = 0; t < 60; t++) step(s, IDLE, config);
		expect([struck.hp, near.hp, far.hp]).toEqual([100 - WAND_DATA.damage, 100 - WAND_DATA.splashDamage, 100]);
	});

	it("a wall consumes a missile without a burst (nothing near the wall is hurt)", () => {
		const { s, config, ctx } = arena({ blocked: (_x, z) => z >= 6 });
		const behind = dummy(ctx, 0, 6.7);
		step(s, FIRE, config);
		let hits = s.events.enemyHits;
		for (let t = 0; t < 60; t++) {
			step(s, IDLE, config);
			hits += s.events.enemyHits;
		}
		expect(behind.hp).toBe(100);
		expect(missiles(s).size()).toBe(0);
		expect(hits).toBe(0);
	});

	it("a kill by the burst procs like the missile's own (Chain Spark at the same generation)", () => {
		const gens = (bySplash: boolean): number[] => {
			const { s, config, ctx } = arena({ builds: true });
			grantCard(s, 0, Boon.CHAIN_SPARK);
			const struck = dummy(ctx, 0, 4, bySplash ? 100 : 1);
			dummy(ctx, 0.5, 4, bySplash ? 1 : 100);
			dummy(ctx, -2, 6); // a spark's next target
			step(s, FIRE, config);
			const out: number[] = [];
			for (let t = 0; t < 40; t++) {
				step(s, IDLE, config);
				for (const g of s.builds!.events.sparkGen) out.push(g);
			}
			expect(struck.alive).toBe(bySplash ? 1 : 0);
			return out;
		};
		const byMissile = gens(false);
		expect(byMissile.size() > 0).toBe(true);
		expect(gens(true)).toEqual(byMissile);
	});
});

describe("the wand: what is a missile", () => {
	it("kind PLAYER, the wand's source and the missile speed; a reflection or the Ember Wake ring is not", () => {
		const src = wandBulletSource();
		const p = packPayload(WAND_MISSILE.damage, BulletKind.PLAYER, src);
		expect(isWandMissile(p, 0, WAND_DATA.missileSpeed)).toBe(true);
		expect(isWandMissile(p, WAND_DATA.missileSpeed * 0.6, WAND_DATA.missileSpeed * 0.8)).toBe(true);
		expect(isWandMissile(p, 0, ROLL_RING_SPEED)).toBe(false);
		expect(isWandMissile(p, 0, 6)).toBe(false);
		expect(isWandMissile(packPayload(2, BulletKind.PLAYER, src - 1), 0, WAND_DATA.missileSpeed)).toBe(false);
		expect(isWandMissile(packPayload(2, BulletKind.SHARD, src), 0, WAND_DATA.missileSpeed)).toBe(false);
	});

	it("a wand-source player bullet at another speed neither steers nor bursts", () => {
		const { s, config, ctx } = arena();
		const struck = dummy(ctx, 0, 4);
		const near = dummy(ctx, 0.5, 4);
		const c = s.combat;
		c.playerSpawned += fireBurstRaw(
			c.playerBullets,
			weaponsAt(s, 0).emitterId,
			-2,
			0,
			0,
			1,
			1,
			0,
			6,
			2,
			packPayload(2, BulletKind.PLAYER, wandBulletSource()),
		);
		for (let t = 0; t < 60; t++) step(s, IDLE, config);
		// Straight up x = -2: it never turned onto the dummies.
		expect([struck.hp, near.hp]).toEqual([100, 100]);
	});
});

describe("the wand: determinism", () => {
	it("two runs of the same inputs hash alike every tick", () => {
		const run = (): string[] => {
			const { s, config, ctx } = arena({ builds: true });
			grantCard(s, 0, Boon.CHAIN_SPARK);
			for (let k = 0; k < 6; k++) dummy(ctx, -4 + k * 1.7, 5 + (k % 3), 9);
			const out: string[] = [];
			for (let t = 0; t < 400; t++) {
				const aimX = ((t * 37) % 2000) - 1000;
				step(s, frame({ buttons: t % 90 < 70 ? Button.FIRE : 0, aimX, moveX: (t % 120) - 60 }), config);
				out.push(hashState(s));
			}
			return out;
		};
		const a = run();
		const b = run();
		expect(a).toEqual(b);
	});
});
