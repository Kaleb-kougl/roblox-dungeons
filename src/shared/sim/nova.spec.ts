// docs/MAGE.md MG3, the Arcane Nova (the wand's ALT): the cast and its cooldown (WAND_V_NOVA_CD / WAND_V_NOVA_TICK, a held
// ALT never recasts, a press on cooldown does nothing, the press on the tick the countdown reaches 0 casts, the view's
// cooldown fraction), the roll and death gates, its damage (every body reaching into the full ring, none beyond), the
// guard's erase rules (goo quietly, a STRIKE never, a HOOK as any bullet) through the parry feed with GUARD points, a
// Bastion brace, a Shieldwall's guard broken from in front, a lunging Jackal staggered as a parry, breakables broken
// (the Goldling's hiding piece releases it), a Mender's beam cut (by a missile too), co-op reach (each caster's own; a
// bullet two Novas reach counts once), Mirror Cloak's reflections (WAND_REFLECT_SOURCE, never missiles), no swing
// recorded, and two runs hashing alike every tick. The secret crack is secrets/openers.spec's.
import "shared/sim/testing";
import { describe, expect, it } from "@rbxts/jest-globals";
import { gridToWorld, worldToGrid, type BreakablePlacement } from "shared/dungeon";
import {
	BASTION_BRACE_BULLETS,
	BREAKABLES_CONFIG,
	BULWARK,
	BULWARK_GUARDING,
	BULWARK_STAGGER,
	BUILDS_CONFIG,
	Boon,
	BraceKind,
	BulletKind,
	BulletPayload,
	Button,
	DEFAULT_BOUNDS,
	DEFAULT_SIM_CONFIG,
	EMPTY_INPUT,
	ENDLESS_GOLDEN_CONFIG,
	GoldenStatus,
	HealEnd,
	JACKAL,
	JACKAL_ATTACK_LUNGE,
	JACKAL_DIR_X,
	JACKAL_DIR_Z,
	JACKAL_HIT_BITS,
	JACKAL_LUNGE,
	JACKAL_PHASE,
	JACKAL_STAGGER,
	JACKAL_TARGET,
	MENDER_CHANNEL,
	NOT_BROKEN,
	ROLL_TICKS,
	Relic,
	ScoreSource,
	SimCtx,
	V_AGGRO,
	WAND_DATA,
	WAND_REFLECT_SOURCE,
	WAND_V_NOVA_CD,
	WAND_V_NOVA_TICK,
	createSimState,
	fireBurstRaw,
	grantCard,
	grantRelic,
	hashState,
	isWandMissile,
	packPayload,
	playerAt,
	step,
	stepParty,
	wandNovaCooldown,
	wandNovaReady,
	weaponsAt,
	type ActorState,
	type EndlessFloorWorld,
	type InputFrame,
	type SimConfig,
	type SimState,
	type WeaponSlotState,
} from "shared/sim";

const SEED = 9;
const WAND = ["weapon.wand"];
const frame = (over: Partial<InputFrame> = {}): InputFrame => ({ ...EMPTY_INPUT, aimZ: 1000, ...over });
const IDLE = frame();
const ALT = frame({ buttons: Button.ALT });
const FIRE = frame({ buttons: Button.FIRE });
const ROLL = frame({ buttons: Button.ROLL, moveZ: 1000 });
const CD = WAND_DATA.novaCooldownTicks;

interface Arena {
	s: SimState;
	config: SimConfig;
	ctx: SimCtx;
}

/** An open endless arena (wand.spec's), scored, builds on unless `builds` is false; the Mage at (0, 0) facing +z. */
function arena(builds = true, extra: Partial<SimConfig> = {}): Arena {
	const world: EndlessFloorWorld = {
		floor: 1,
		config: {
			bounds: DEFAULT_BOUNDS,
			loadout: WAND,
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
		builds: builds ? BUILDS_CONFIG : undefined,
		...extra,
	};
	const s = createSimState(SEED, 0, 0, config);
	for (let i = 0; i < (config.party?.size ?? 1); i++) playerAt(s, i).hurtTicks = 1e6;
	return { s, config, ctx: new SimCtx().bind(s, world.config, EMPTY_INPUT) };
}

function put(s: SimState, i: number, x: number, z: number): void {
	const p = playerAt(s, i);
	p.x = x;
	p.z = z;
	p.prevX = x;
	p.prevZ = z;
}

function wand(s: SimState, i = 0): WeaponSlotState {
	return weaponsAt(s, i).sets[0];
}

/** A stationary 'test.dummy' (radius 0.5) with `hp`, a target from this tick on. */
function dummy(ctx: SimCtx, x: number, z: number, hp = 100): ActorState {
	const a = ctx.spawnActor("test.dummy", x, z)!;
	a.hp = hp;
	a.hpMax = hp;
	a.spawnTick = -1;
	return a;
}

/** A stationary enemy bullet at (x, z) of `kind` (`pierce`: a strike's hold), or moving at `speed` toward -z. */
function enemyBullet(s: SimState, x: number, z: number, kind: number = BulletKind.ENEMY, speed = 0, pierce = 0): void {
	const c = s.combat;
	c.enemySpawned += fireBurstRaw(c.enemyBullets, 1, x, z, 0, -1, 1, 0, speed, 3, packPayload(1, kind, 1, pierce));
}

function enemyBulletCount(s: SimState): number {
	let n = 0;
	s.combat.enemyBullets.forEachActive(() => {
		n++;
		return false;
	});
	return n;
}

describe("the Nova: the cast and its cooldown", () => {
	it("an ALT press casts: the cooldown set, the flash tick, a held ALT never recasts, the view's fraction", () => {
		const { s, config } = arena();
		const slot = wand(s);
		expect([wandNovaReady(slot), wandNovaCooldown(slot)]).toEqual([true, 0]);
		step(s, ALT, config);
		expect([slot.v[WAND_V_NOVA_CD], slot.v[WAND_V_NOVA_TICK]]).toEqual([CD, 1]);
		expect([wandNovaReady(slot), wandNovaCooldown(slot)]).toEqual([false, 1]);
		for (let t = 0; t < CD / 2; t++) step(s, ALT, config); // held: no edge
		expect(slot.v[WAND_V_NOVA_TICK]).toBe(1);
		expect(wandNovaCooldown(slot)).toBe(0.5);
		// No swing recorded (no sword fan): the view draws the Nova from WAND_V_NOVA_TICK.
		expect([s.combat.weapons.swingTick, s.events.meleeSwings]).toEqual([-1, 0]);
	});

	it("a press on cooldown does nothing (no erase, no feed, no damage, no flash); the press as it reaches 0 casts", () => {
		const { s, config, ctx } = arena();
		const slot = wand(s);
		step(s, ALT, config); // tick 0: cast
		for (let t = 1; t < CD - 1; t++) step(s, IDLE, config);
		const a = dummy(ctx, 0, 1.5);
		enemyBullet(s, 0, 1);
		step(s, ALT, config); // tick CD - 1: the countdown is at 1
		expect([s.events.bulletsDeleted, s.score!.events.guardX.size(), a.hp]).toEqual([0, 0, 100]);
		expect([slot.v[WAND_V_NOVA_CD], slot.v[WAND_V_NOVA_TICK]]).toEqual([1, 1]);
		// The other way: idle through tick CD - 1, press on tick CD (the countdown reaches 0 that tick).
		const b = arena();
		step(b.s, ALT, b.config);
		for (let t = 1; t < CD; t++) step(b.s, IDLE, b.config);
		enemyBullet(b.s, 0, 1);
		step(b.s, ALT, b.config);
		expect([b.s.events.bulletsDeleted, wand(b.s).v[WAND_V_NOVA_TICK], wand(b.s).v[WAND_V_NOVA_CD]]).toEqual([
			1,
			CD + 1,
			CD,
		]);
	});

	it("a roll blocks the cast (the press is lost); dead, nothing either", () => {
		const { s, config } = arena();
		const slot = wand(s);
		step(s, ROLL, config);
		expect(s.player.rollTicks > 0).toBe(true);
		step(s, frame({ buttons: Button.ALT + Button.ROLL }), config);
		expect(slot.v[WAND_V_NOVA_TICK]).toBe(0);
		for (let t = 0; t < ROLL_TICKS; t++) step(s, IDLE, config);
		expect(s.player.rollTicks).toBe(0);
		step(s, ALT, config);
		expect(slot.v[WAND_V_NOVA_TICK]).toBe(s.tick);
		const d = arena();
		d.s.player.dead = 1;
		enemyBullet(d.s, 0, 1);
		step(d.s, ALT, d.config);
		expect([wand(d.s).v[WAND_V_NOVA_TICK], wand(d.s).v[WAND_V_NOVA_CD], d.s.events.bulletsDeleted]).toEqual([
			0, 0, 0,
		]);
	});
});

describe("the Nova: what it hits", () => {
	it("every body reaching into the full ring takes novaDamage, whatever the facing; one beyond takes nothing", () => {
		const { s, config, ctx } = arena(false);
		const reach = WAND_DATA.novaRadius + 0.5; // the dummy's radius
		const front = dummy(ctx, 0, reach - 0.05);
		const behind = dummy(ctx, 0, -(reach - 0.05));
		const side = dummy(ctx, -2, 1.8);
		const beyond = dummy(ctx, reach + 0.05, 0);
		step(s, ALT, config);
		const hit = 100 - WAND_DATA.novaDamage;
		expect([front.hp, behind.hp, side.hp, beyond.hp]).toEqual([hit, hit, hit, 100]);
	});

	it("erases by the guard's rules (goo quietly, a STRIKE never, a HOOK counted) into the parry feed with GUARD points", () => {
		const { s, config } = arena();
		enemyBullet(s, 0, 1);
		enemyBullet(s, 0.5, -2.3); // behind, in reach
		enemyBullet(s, 2.5, 0); // beyond
		enemyBullet(s, 1, 1, BulletKind.GOO);
		enemyBullet(s, -1, 0, BulletKind.STRIKE, 0, 7);
		enemyBullet(s, 0, -1, BulletKind.HOOK);
		step(s, ALT, config);
		const e = s.score!.events;
		expect([s.events.bulletsDeleted, e.guardCancels, e.guardX.size(), e.guardPlayer]).toEqual([3, 3, 3, [0, 0, 0]]);
		expect(s.score!.counts[ScoreSource.GUARD]).toBe(3);
		expect(enemyBulletCount(s)).toBe(2); // the one beyond, the strike
	});

	it("its erases are a brace source (Bastion: BASTION_BRACE_BULLETS in a room restore a pip)", () => {
		const { s, config } = arena();
		grantCard(s, 0, Boon.BASTION);
		s.player.armor = 0;
		for (let k = 0; k < BASTION_BRACE_BULLETS; k++)
			enemyBullet(s, -1 + 0.5 * (k % 5), 0.8 + 0.4 * math.floor(k / 5));
		step(s, ALT, config);
		expect(s.events.bulletsDeleted).toBe(BASTION_BRACE_BULLETS);
		expect([s.player.armor, s.builds!.events.bracePlayer, s.builds!.events.braceKind]).toEqual([
			1,
			[0],
			[BraceKind.PIP],
		]);
	});

	it("a Shieldwall guarding toward the Mage has its guard broken and takes nothing; one facing away takes the damage", () => {
		for (const facing of [-1, 1]) {
			const { s, config, ctx } = arena(false);
			const a = ctx.spawnActor(BULWARK.id, 0, 2.2)!;
			a.spawnTick = -1;
			a.faceX = 0;
			a.faceZ = facing;
			a.cooldown = 1e6;
			expect(a.v[BULWARK_GUARDING]).toBe(1);
			step(s, ALT, config);
			if (facing < 0) {
				expect([s.events.guardBreaks, a.hp, a.aiState, a.v[BULWARK_GUARDING]]).toEqual([
					1,
					BULWARK.data.hp,
					BULWARK_STAGGER,
					0,
				]);
			} else {
				expect([s.events.guardBreaks, a.hp]).toEqual([0, BULWARK.data.hp - WAND_DATA.novaDamage]);
			}
		}
	});

	it("a lunging Jackal in reach is staggered as by a guard (one parry entry) and takes the damage; a circling one is not", () => {
		for (const lunging of [true, false]) {
			const { s, config, ctx } = arena();
			const a = ctx.spawnActor(JACKAL.id, 1.5, 0)!;
			a.hp = 100;
			a.hpMax = 100;
			a.v[V_AGGRO] = 1;
			if (lunging) {
				a.aiState = JACKAL_LUNGE;
				a.attack = JACKAL_ATTACK_LUNGE;
				a.aiTicks = 5;
				a.v[JACKAL_DIR_X] = 0;
				a.v[JACKAL_DIR_Z] = 1;
				a.v[JACKAL_HIT_BITS] = 1;
				a.v[JACKAL_TARGET] = 0;
			}
			a.spawnTick = s.tick; // held still this tick: the Nova meets it as set up
			const state = a.aiState;
			step(s, ALT, config);
			expect(a.hp).toBe(100 - WAND_DATA.novaDamage);
			const e = s.score!.events;
			if (lunging) {
				expect([a.aiState, a.v[JACKAL_PHASE], e.guardPlayer, e.guardCancels]).toEqual([
					JACKAL_STAGGER,
					JACKAL.data.staggerTicks,
					[0],
					0,
				]);
				// The parry's spark sits on the Jackal's rim toward the Mage.
				expect(e.guardX[0]).toBeCloseTo(1.5 - a.radius, 9);
			} else {
				expect([a.aiState, e.guardPlayer.size()]).toEqual([state, 0]);
			}
		}
	});

	it("breaks the barrels and crates in reach (a player's break: points), one beyond stays; the Goldling's piece releases it", () => {
		const at = (x: number, z: number, kind: "barrel" | "crate"): BreakablePlacement => ({
			x: worldToGrid(x),
			y: worldToGrid(z),
			kind,
		});
		const pieces = [at(1, 2, "crate"), at(-2, 0, "barrel"), at(0, -2, "crate"), at(4, 0, "crate")];
		const config: SimConfig = {
			...DEFAULT_SIM_CONFIG,
			loadout: WAND,
			breakables: { ...BREAKABLES_CONFIG, pieces },
			golden: ENDLESS_GOLDEN_CONFIG,
			scoring: { partySize: 1 },
		};
		const s = createSimState(SEED, 0, 0, config);
		// Surgery (bomber.spec's): the first crate hides a waiting Goldling.
		s.golden!.status = GoldenStatus.WAITING;
		s.golden!.piece = 0;
		step(s, ALT, config);
		const tick = s.tick - 1;
		expect(s.breakables!.pieces.map((p) => p.brokenTick)).toEqual([tick, tick, tick, NOT_BROKEN]);
		expect(s.score!.counts[ScoreSource.BREAKABLES]).toBe(3);
		expect(s.golden!.releaseTick).toBe(tick);
		expect(gridToWorld(pieces[3].x)).toBe(4);
	});

	it("cuts a channelling Mender's beam (a hit), and a missile does too", () => {
		for (const how of ["nova", "missile"]) {
			const { s, config, ctx } = arena(false);
			const m = ctx.spawnActor("mender", 0, 6)!;
			m.spawnTick = -1;
			m.hp = 100;
			m.hpMax = 100;
			m.v[V_AGGRO] = 1;
			m.cooldown = 0;
			const ally = ctx.spawnActor("bruiser", 3, 6)!;
			ally.hp = 1;
			let t = 0;
			while (m.aiState !== MENDER_CHANNEL && t < 400) {
				ally.spawnTick = s.tick; // frozen
				step(s, IDLE, config);
				t++;
			}
			expect(m.aiState).toBe(MENDER_CHANNEL);
			put(s, 0, m.x, m.z - (how === "nova" ? 2 : 4));
			let cuts = 0;
			for (let k = 0; k < 40 && cuts === 0; k++) {
				ally.spawnTick = s.tick;
				step(s, how === "nova" ? (k === 0 ? ALT : IDLE) : FIRE, config);
				const e = s.combat.healEvents;
				for (const r of e.endReason) if (r === HealEnd.DAMAGE) cuts++;
			}
			expect([how, cuts]).toEqual([how, 1]);
			expect(m.hp < 100).toBe(true);
		}
	});
});

describe("the Nova: co-op and Mirror Cloak", () => {
	const PARTY: Partial<SimConfig> = { scoring: { partySize: 2 }, party: { size: 2, loadouts: [WAND, WAND] } };

	function party(): Arena {
		const a = arena(true, PARTY);
		put(a.s, 0, 0, 0);
		put(a.s, 1, 4, 0);
		enemyBullet(a.s, 0, 1); // player 0's reach only
		enemyBullet(a.s, 4, 1); // player 1's reach only
		enemyBullet(a.s, 2, 0); // both reaches
		return a;
	}

	it("a Mage's Nova erases only in its own reach; a bullet two Novas reach is erased once (the first caster)", () => {
		const one = party();
		stepParty(one.s, [IDLE, ALT], one.config);
		expect([one.s.events.bulletsDeleted, one.s.score!.events.guardPlayer, enemyBulletCount(one.s)]).toEqual([
			2,
			[1, 1],
			1,
		]);
		const both = party();
		stepParty(both.s, [ALT, ALT], both.config);
		expect([both.s.events.bulletsDeleted, both.s.score!.events.guardPlayer, enemyBulletCount(both.s)]).toEqual([
			3,
			[0, 0, 1],
			0,
		]);
	});

	it("with Mirror Cloak each erased bullet flies back with WAND_REFLECT_SOURCE, never as a missile", () => {
		const { s, config } = arena();
		grantRelic(s, 0, Relic.MIRROR_CLOAK);
		for (let k = 0; k < 4; k++) enemyBullet(s, -0.9 + 0.6 * k, 2, BulletKind.ENEMY, 6);
		step(s, ALT, config);
		const sim = s.combat.playerBullets;
		const back: number[] = [];
		sim.forEachActive((i, _pos, payload) => {
			const v = sim.velocityAt(i);
			expect(BulletPayload.get(payload, "source")).toBe(WAND_REFLECT_SOURCE);
			expect(isWandMissile(payload, v.x, v.z)).toBe(false);
			back.push(v.z);
			return false;
		});
		expect(back.size()).toBe(s.events.bulletsDeleted);
		expect(back.size() > 0).toBe(true);
		for (const vz of back) expect(vz > 0).toBe(true);
	});
});

describe("the Nova: determinism", () => {
	it("two runs of the same inputs hash alike every tick (Novas, missiles, bullets, Bastion and Mirror Cloak)", () => {
		const run = (): string[] => {
			const { s, config, ctx } = arena();
			grantCard(s, 0, Boon.BASTION);
			grantRelic(s, 0, Relic.MIRROR_CLOAK);
			for (let k = 0; k < 5; k++) dummy(ctx, -3 + k * 1.5, 3 + (k % 2), 7);
			const out: string[] = [];
			for (let t = 0; t < 600; t++) {
				if (t % 7 === 0) enemyBullet(s, ((t * 13) % 50) / 10 - 2.5, 3, BulletKind.ENEMY, 5);
				const buttons = (t % 60 < 40 ? Button.FIRE : 0) + (t % 97 === 0 ? Button.ALT : 0);
				step(s, frame({ buttons, aimX: ((t * 41) % 2000) - 1000 }), config);
				out.push(hashState(s));
			}
			return out;
		};
		expect(run()).toEqual(run());
	});
});
