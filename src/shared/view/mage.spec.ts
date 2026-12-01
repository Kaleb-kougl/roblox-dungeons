// The Mage in the run's view (docs/MAGE.md MG8): her sprite input (the missile's throw, the Arcane Nova; the priority),
// the Nova ring, the ALT cooldown on the HUD and the touch ALT word, the missile's look and burst, the watch's edges,
// her sounds and the Nova's haptic. Pure helpers and real wand runs.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	ALL_EVENT_FIELDS,
	BULWARK,
	BULWARK_GUARDING,
	BulletKind,
	BulletPayload,
	Button,
	DEFAULT_BOUNDS,
	EMPTY_INPUT,
	NO_KIND,
	NO_WEAPON,
	PLAYER_BULLET_RADIUS,
	ROLL_TICKS,
	WAND_DATA,
	WAND_REFLECT_SOURCE,
	WAND_V_NOVA_CD,
	WAND_V_NOVA_TICK,
	WAND_WEAPON_ID,
	archetypeIndex,
	createSimState,
	eventDefault,
	step,
	weaponIndex,
	weaponsAt,
	type ActorState,
	type InputFrame,
	type SimConfig,
	type SimEvents,
	type SimState,
} from "shared/sim";
import { EMPTY_SNAPSHOT, takeSnapshot } from "shared/play";
import {
	BULLET_IDS,
	MAGE_AUDIO_IDS,
	MAGE_MISSILE_BULLET_ID,
	MAGE_TOUCH_ALT_KEY,
	PLACEHOLDER_MANIFEST,
	PORT_AUDIO_EVENTS,
	TOUCH_STRING_KEYS,
	type SpriteAnimationDef,
} from "shared/theme";
import { VALE_FX, VALE_SPRITE_LAYOUTS } from "shared/theme/packs/vale";
import { AudioCueList, AudioCueMapper, SFX, SFX_FALLBACK, type FxEventSource } from "./audio";
import { FxEventBuffer, PlayHapticsInputBuilder, newPlayHapticsFacts } from "./fx";
import { ALT_COOLDOWN_VIEW, HUD_VIEW, altCooldownShown, altGlyphBox, cooldownWipeKeys, touchAltLabelKey } from "./hud";
import {
	MAGE_SPRITE,
	MAGE_VIEW,
	MissileBursts,
	PLAYER_BULLET_LOOK_IDS,
	PlayerBulletLook,
	SPRITE_ANIM_MARKS,
	StateWatch,
	WAND_TIMING,
	altCooldownOf,
	choosePlayerAnim,
	isWandMissileShot,
	isWandShot,
	mageSpriteInput,
	missileBurstAt,
	novaRing,
	novaRingOf,
	playerBulletLookOf,
	playerSpriteInputFor,
	segmentFrame,
	wandCast,
	wandCastOf,
	wandTimingOf,
	wandWeaponIndex,
	type PlayerSpriteInput,
	type SpriteAnimSource,
	type WandCast,
} from ".";

const M = SPRITE_ANIM_MARKS.mage;
const WAND = weaponIndex(WAND_WEAPON_ID);
const SWORD = weaponIndex("weapon.sword");
const BOW = weaponIndex("weapon.bow");
const T = WAND_TIMING.missileTicks;
const CONFIG: SimConfig = { bounds: DEFAULT_BOUNDS, loadout: [WAND_WEAPON_ID, undefined] };

function anim(frames: number, fps: number, loop: boolean): SpriteAnimationDef {
	return { sheet: 0, start: 0, frames, fps, loop };
}

function source(anims: Readonly<Record<string, SpriteAnimationDef>>): SpriteAnimSource {
	return {
		animation(name: string) {
			return anims[name];
		},
	};
}

/** The Mage's set as built (art/atlases.json class.pyromancer: every animation 8 frames). */
const MAGE_ANIMS: Readonly<Record<string, SpriteAnimationDef>> = {
	idle: anim(8, 7, true),
	run: anim(8, 12, true),
	roll: anim(8, 14, false),
	hit: anim(8, 14, false),
	death: anim(8, 10, false),
	"attack.1": anim(8, 20, true),
	"attack.2": anim(8, 14, false),
};
const MAGE = source(MAGE_ANIMS);

function input(over: Partial<PlayerSpriteInput>): PlayerSpriteInput {
	return { dead: false, rollTicks: 0, hurtTicks: 0, swing: undefined, speed: 0, alpha: 0, ...over };
}

/** One tick's cast (wrapped: a roblox-ts array cannot hold undefined). */
interface Logged {
	readonly cast: WandCast | undefined;
}

function wandState(): SimState {
	return createSimState(1, 0, 0, CONFIG);
}

function press(s: SimState, buttons: number, ticks: number, log?: Array<Logged>): void {
	const frame: InputFrame = { ...EMPTY_INPUT, aimX: 100, buttons };
	for (let i = 0; i < ticks; i++) {
		step(s, frame, CONFIG);
		log?.push({ cast: playerSpriteInputFor(MAGE_SPRITE.visualId, s, 0, 0, SWORD, BOW, WAND).wand });
	}
}

function wandSlot(s: SimState) {
	return weaponsAt(s, 0).sets[0];
}

describe("the Mage's sprite: the wand's casts (MG8)", () => {
	it("a missile plays one whole throw per interval from the release; the release frame shows on the fire tick", () => {
		// the fire tick (cooldown just set to T): the release segment's first frame
		const fire = wandCast(10, 0, T, 0)!;
		expect([fire.kind, fire.progress, fire.segment.from, fire.segment.to]).toEqual([
			"missile",
			0,
			M.missileRelease,
			1,
		]);
		const frames = MAGE_ANIMS["attack.1"].frames;
		expect(segmentFrame(fire.progress, frames, fire.segment)).toBe(4); // kept index 4: the orb out in front [f7]
		// the release segment over the first half, then the gather and swing up to the next release
		const half = (1 - M.missileRelease) * T;
		const late = wandCast(10, 0, T - half, 0)!;
		expect([late.segment.from, late.segment.to, late.progress]).toEqual([0, M.missileRelease, 0]);
		const last = wandCast(10, 0.5, 1, 0)!;
		expect(last.segment.from).toBe(0);
		expect(segmentFrame(last.progress, frames, last.segment)).toBe(3); // the swing just before the next release
		// idle wand: nothing
		expect(wandCast(10, 0, 0, 0)).toBe(undefined);
	});

	it("the Nova plays [novaRelease, end) from the cast tick over MAGE_SPRITE.novaTicks and beats a missile", () => {
		// WAND_V_NOVA_TICK is the tick after the cast: state.tick on the frame after the cast tick
		const cast = wandCast(100, 0, T, 100)!;
		expect([cast.kind, cast.progress, cast.segment.from, cast.segment.to]).toEqual(["nova", 0, M.novaRelease, 1]);
		expect(segmentFrame(cast.progress, MAGE_ANIMS["attack.2"].frames, cast.segment)).toBe(2); // the white flash [f8]
		const settle = wandCast(100 + MAGE_SPRITE.novaTicks - 1, 0.99, T, 100)!;
		expect(settle.kind).toBe("nova");
		expect(segmentFrame(settle.progress, MAGE_ANIMS["attack.2"].frames, settle.segment)).toBe(7);
		// after the burst a missile's throw (or nothing) takes over
		expect(wandCast(100 + MAGE_SPRITE.novaTicks, 0, T, 100)?.kind).toBe("missile");
		expect(wandCast(100 + MAGE_SPRITE.novaTicks, 0, 0, 100)).toBe(undefined);
	});

	it("Swift Strikes' shorter interval is one throw per missile too (wandTimingOf)", () => {
		const fast = { missileTicks: 18, novaTicks: MAGE_SPRITE.novaTicks };
		expect(wandCast(1, 0, 18, 0, fast)?.progress).toBe(0);
		expect(wandCast(1, 0, 18 - 9, 0, fast)?.segment.from).toBe(0);
		expect(wandTimingOf(wandState(), 0)).toBe(WAND_TIMING);
	});

	it("priority: death > roll > Nova > hit > missile > run > idle; the throw yields to run, the Nova never", () => {
		const nova = wandCast(10, 0, 0, 10)!;
		const missile = wandCast(10, 0, T, 0)!;
		const moving = { speed: 6 };
		expect(choosePlayerAnim(input({ dead: true, wand: nova }), MAGE).anim).toBe("death");
		expect(choosePlayerAnim(input({ rollTicks: ROLL_TICKS, wand: nova }), MAGE).anim).toBe("roll");
		expect(choosePlayerAnim(input({ wand: nova, hurtTicks: 40 }), MAGE).anim).toBe("attack.2");
		expect(choosePlayerAnim(input({ wand: nova, ...moving }), MAGE).anim).toBe("attack.2");
		expect(choosePlayerAnim(input({ wand: missile, hurtTicks: 40 }), MAGE).anim).toBe("hit");
		expect(choosePlayerAnim(input({ wand: missile }), MAGE)).toEqual({
			anim: "attack.1",
			progress: 0,
			rate: 1,
			segment: { from: M.missileRelease, to: 1 },
		});
		expect(choosePlayerAnim(input({ wand: missile, ...moving }), MAGE).anim).toBe("run");
		expect(choosePlayerAnim(input({ ...moving }), MAGE).anim).toBe("run");
		expect(choosePlayerAnim(input({}), MAGE).anim).toBe("idle");
		// a set without the wand's animations (the placeholder capsule, the Knight's set) plays what it has
		const plain = source({ idle: MAGE_ANIMS.idle, run: MAGE_ANIMS.run, hit: MAGE_ANIMS.hit });
		expect(choosePlayerAnim(input({ wand: nova }), plain).anim).toBe("idle");
		expect(choosePlayerAnim(input({ wand: missile, ...moving }), plain).anim).toBe("run");
	});

	it("the built set has the two attacks the marks name, 8 frames each", () => {
		const set = VALE_SPRITE_LAYOUTS["class.pyromancer"];
		expect(set).never.toBe(undefined);
		for (const a of [MAGE_SPRITE.missileAnim, MAGE_SPRITE.novaAnim]) {
			expect([a, set.animations[a]?.frames]).toEqual([a, 8]);
		}
	});
});

describe("playerSpriteInputFor on a real wand run (MG8)", () => {
	it("the first missile's release on the press tick, one throw per missile after; the Nova on its cast tick", () => {
		const s = wandState();
		const log = new Array<Logged>();
		press(s, Button.FIRE, 3 * T, log);
		for (let i = 0; i < 3 * T; i++) {
			const cast = log[i].cast!;
			expect(cast.kind).toBe("missile");
			if (i % T === 0) expect([i, cast.progress, cast.segment.from]).toEqual([i, 0, M.missileRelease]);
		}
		const before = log.size();
		press(s, Button.ALT, 1, log);
		expect(log[before].cast).toEqual({ kind: "nova", progress: 0, segment: { from: M.novaRelease, to: 1 } });
		expect(wandSlot(s).v[WAND_V_NOVA_TICK]).toBe(s.tick);
	});

	it("the Mage's visual reads the wand; the Knight's and the Archer's never do", () => {
		const s = wandState();
		press(s, Button.FIRE, 3);
		const mage = playerSpriteInputFor(MAGE_SPRITE.visualId, s, 0, 0.5, SWORD, BOW, WAND);
		expect(mage).toEqual(mageSpriteInput(s.player, s.combat.weapons, s.tick, 0.5, WAND, wandTimingOf(s, 0)));
		expect(mage.wand?.kind).toBe("missile");
		expect(playerSpriteInputFor(MAGE_SPRITE.visualId, s, 0, 0.5, SWORD, BOW).wand).toBe(undefined); // no wand index
		expect(playerSpriteInputFor("class.vanguard", s, 0, 0.5, SWORD, BOW, WAND).wand).toBe(undefined);
		expect(playerSpriteInputFor("class.ranger", s, 0, 0.5, SWORD, BOW, WAND).wand).toBe(undefined);
		expect(wandCastOf(s.tick, 0, s.combat.weapons, NO_WEAPON)).toBe(undefined);
	});
});

describe("the Arcane Nova's ring and the ALT cooldown (MG8)", () => {
	it("expands to the Nova's reach in novaExpandTicks (0.2 s), then holds, then is gone", () => {
		const e = MAGE_VIEW.novaExpandTicks;
		expect(e).toBe(12);
		expect(novaRing(50, 0, 50)).toEqual({ radius: 0, expanding: true });
		expect(novaRing(50 + e / 2, 0, 50)).toEqual({ radius: WAND_DATA.novaRadius / 2, expanding: true });
		expect(novaRing(50 + e, 0, 50)).toEqual({ radius: WAND_DATA.novaRadius, expanding: false });
		expect(novaRing(50 + e + MAGE_VIEW.novaHoldTicks - 1, 0.99, 50)?.expanding).toBe(false);
		expect(novaRing(50 + e + MAGE_VIEW.novaHoldTicks, 0, 50)).toBe(undefined);
		expect(novaRing(49, 0.5, 50)).toBe(undefined);
		expect(novaRing(50, 0, 0)).toBe(undefined); // never cast
	});

	it("read from the merged wand slot: the ring on the cast, the cooldown 1 -> 0 over 4 s, ready again", () => {
		const s = wandState();
		expect(wandWeaponIndex()).toBe(WAND);
		expect(altCooldownOf(s, 0)).toBe(0);
		press(s, Button.ALT, 1);
		expect(novaRingOf(s, 0, 0, WAND)).toEqual({ radius: 0, expanding: true });
		expect(novaRingOf(s, 0, 0, NO_WEAPON)).toBe(undefined);
		expect(altCooldownOf(s, 0)).toBe(1);
		press(s, 0, WAND_DATA.novaCooldownTicks / 2);
		expect(altCooldownOf(s, 0)).toBe(0.5);
		press(s, 0, WAND_DATA.novaCooldownTicks / 2);
		expect(altCooldownOf(s, 0)).toBe(0);
		// the HUD snapshot carries it; a sword in hand has none
		const t = wandState();
		press(t, Button.ALT, 1);
		expect(takeSnapshot(t, { paused: false, outcome: "playing", recordedTicks: 0 }).altCooldown).toBe(1);
		expect(EMPTY_SNAPSHOT.altCooldown).toBe(0);
		const knight = createSimState(1, 0, 0);
		expect(altCooldownOf(knight, 0)).toBe(0);
	});

	it("the HUD sweep: the wand's slot only; the shade over the cooling share, top first; nothing when ready", () => {
		expect(altCooldownShown(WAND_WEAPON_ID)).toBe(true);
		for (const id of ["weapon.sword", "weapon.bow", ""]) expect([id, altCooldownShown(id)]).toEqual([id, false]);
		expect(cooldownWipeKeys(0)).toEqual([]);
		expect(cooldownWipeKeys(-1)).toEqual([]);
		const shade = ALT_COOLDOWN_VIEW.shadeTransparency;
		expect(cooldownWipeKeys(1)).toEqual([
			{ time: 0, value: shade },
			{ time: 1, value: shade },
		]);
		for (const f of [0.0001, 0.25, 0.5, 0.9, 0.998, 0.9995]) {
			const keys = cooldownWipeKeys(f);
			expect(keys[0].time).toBe(0);
			expect(keys[keys.size() - 1].time).toBe(1);
			for (let i = 1; i < keys.size(); i++) expect([f, i, keys[i].time > keys[i - 1].time]).toEqual([f, i, true]);
			expect(keys[0].value).toBe(shade);
		}
		const half = cooldownWipeKeys(0.5);
		expect([half[1].time, half[1].value, half[2].value]).toEqual([0.5, shade, 1]);
		// the glyph sits inside the slot, at its right end, past the weapon's name start
		const slot = HUD_VIEW.weaponSlotSize;
		const box = altGlyphBox(slot);
		expect(box.x + box.size).toBe(slot.x - ALT_COOLDOWN_VIEW.glyphInset);
		expect(box.y + box.size).toBe(slot.y - ALT_COOLDOWN_VIEW.glyphInset);
		expect(box.x > slot.x / 2).toBe(true);
	});

	it("the touch ALT reads `Nova` with the wand in hand, `Alt` otherwise (a string of the placeholder pack)", () => {
		expect(touchAltLabelKey(WAND_WEAPON_ID)).toBe(MAGE_TOUCH_ALT_KEY);
		expect(MAGE_TOUCH_ALT_KEY).toBe("touch.alt.nova");
		for (const id of ["weapon.sword", "weapon.bow", ""])
			expect([id, touchAltLabelKey(id)]).toEqual([id, "touch.alt"]);
		const strings = PLACEHOLDER_MANIFEST.strings as unknown as Record<string, string | undefined>;
		expect(strings[MAGE_TOUCH_ALT_KEY]).toBe("Nova");
		expect((TOUCH_STRING_KEYS as ReadonlyArray<string>).includes(MAGE_TOUCH_ALT_KEY)).toBe(true);
	});
});

describe("the missile's look and burst (MG8)", () => {
	const missile = BulletPayload.with(BulletPayload.with(0, "kind", BulletKind.PLAYER), "source", WAND + 1);
	const arrow = BulletPayload.with(BulletPayload.with(0, "kind", BulletKind.PLAYER), "source", BOW + 1);

	it("a wand shot draws as the missile (a contract bullet, trailed); every other player bullet as before", () => {
		expect(isWandShot(missile)).toBe(true);
		expect(isWandShot(arrow)).toBe(false);
		expect(isWandShot(BulletPayload.with(missile, "kind", BulletKind.SHARD))).toBe(false);
		expect(playerBulletLookOf(missile, 1)).toBe(PlayerBulletLook.MISSILE);
		expect(playerBulletLookOf(arrow, 1)).toBe(PlayerBulletLook.BASIC);
		expect(PLAYER_BULLET_LOOK_IDS[PlayerBulletLook.MISSILE]).toBe(MAGE_MISSILE_BULLET_ID);
		expect((BULLET_IDS as ReadonlyArray<string>).includes(MAGE_MISSILE_BULLET_ID)).toBe(true);
	});

	it("Mirror Cloak's returns off the Nova draw as the missile but never burst (their own source)", () => {
		const back = BulletPayload.with(missile, "source", WAND_REFLECT_SOURCE);
		expect([isWandShot(back), isWandMissileShot(back), playerBulletLookOf(back, 1)]).toEqual([
			true,
			false,
			PlayerBulletLook.MISSILE,
		]);
		expect([isWandMissileShot(missile), isWandMissileShot(arrow)]).toEqual([true, false]);
	});

	/** An actor stand-in for missileBurstAt: alive unless `deadTicks` is given. */
	function body(x: number, z: number, radius = 0.5, deadTicks?: number): ActorState {
		const alive = deadTicks === undefined ? 1 : 0;
		return { kind: 0, x, z, radius, alive, deadTicks: deadTicks ?? 0, v: [] } as unknown as ActorState;
	}

	it("a burst is a missile that vanished within a body's hit reach (radius + bullet radius + slack), never by a wall", () => {
		const free = { kind: NO_KIND, x: 0, z: 0, radius: 0.5, alive: 0, deadTicks: 0, v: [] } as unknown as ActorState;
		const near = 0.5 + PLAYER_BULLET_RADIUS + MAGE_VIEW.burstSlackTiles;
		expect(missileBurstAt([free, body(5, 5)], 5 + near - 0.001, 5)).toBe(true);
		expect(missileBurstAt([free, body(5, 5)], 5 + near + 0.01, 5)).toBe(false);
		expect(missileBurstAt([free], 0, 0)).toBe(false);
		// The old 0.4 of slack past the radius no longer counts (a wall a step beyond a body).
		expect(missileBurstAt([body(5, 5)], 5 + 0.5 + 0.39, 5)).toBe(false);
		// the flash spans the splash's diameter (fx.bullet.hit's drawn size, from the pack)
		expect(MAGE_VIEW.burstScale * VALE_FX["fx.bullet.hit"].sizeTiles).toBe(2 * WAND_DATA.splashRadius);
	});

	it("a corpse counts only on the frame it was killed (the killing missile bursts); an older one never", () => {
		expect(missileBurstAt([body(5, 5, 0.5, 0)], 5.6, 5)).toBe(true);
		expect(missileBurstAt([body(5, 5, 0.5, MAGE_VIEW.burstCorpseTicks)], 5.6, 5)).toBe(true);
		expect(missileBurstAt([body(5, 5, 0.5, MAGE_VIEW.burstCorpseTicks + 1)], 5.6, 5)).toBe(false);
	});

	it("a guarding Shieldwall's shield takes it from in front (no burst, the ally it covers included); its back bursts", () => {
		const v: number[] = [];
		for (let k = 0; k <= BULWARK_GUARDING; k++) v.push(0);
		v[BULWARK_GUARDING] = 1;
		// Facing -Z: its front is toward smaller z.
		const wall = {
			kind: archetypeIndex(BULWARK.id),
			x: 5,
			z: 5,
			radius: BULWARK.data.radius,
			alive: 1,
			deadTicks: 0,
			faceX: 0,
			faceZ: -1,
			v,
		} as unknown as ActorState;
		const ally = body(5, 4.2, 0.4);
		expect(missileBurstAt([wall], 5, 4.5)).toBe(false); // on the shield
		expect(missileBurstAt([wall, ally], 5, 4.3)).toBe(false); // the ally inside the cover: the shield took it
		expect(missileBurstAt([wall], 5, 5.6)).toBe(true); // its back
		v[BULWARK_GUARDING] = 0; // the shield down: a plain body
		expect(missileBurstAt([wall], 5, 4.5)).toBe(true);
		expect(missileBurstAt([wall, ally], 5, 4.3)).toBe(true);
	});

	it("MissileBursts counts only missiles that vanish beside a body (never an arrow or a Nova reflection)", () => {
		const live = new Array<boolean>();
		const pos = new Array<{ x: number; y: number; z: number }>();
		const pay = new Array<number>();
		// Methods: BulletImpacts calls its source's members with `:` (a BulletSimulation's methods).
		const sim = {
			stepCount: 0,
			highWater() {
				return live.size();
			},
			isLive(i: number) {
				return live[i];
			},
			positionAt(i: number) {
				return pos[i];
			},
			velocityAt() {
				return { x: 0, y: 0, z: 0 };
			},
			lifeAt() {
				return 1;
			},
			payloadAt(i: number) {
				return pay[i];
			},
			emitterIdAt() {
				return 0;
			},
		};

		const body = { kind: 0, x: 5, z: 5, radius: 0.5, alive: 1, deadTicks: 0, v: [] } as unknown as ActorState;
		const bursts = new MissileBursts();
		// slot 0: a missile at the body, slot 1: a missile at a wall, slot 2: an arrow at the body, slot 3: a Nova
		// reflection (Mirror Cloak) at the body
		live.push(true, true, true, true);
		pos.push({ x: 5, y: 0, z: 5 }, { x: 20, y: 0, z: 20 }, { x: 5, y: 0, z: 5 }, { x: 5, y: 0, z: 5 });
		pay.push(missile, missile, arrow, BulletPayload.with(missile, "source", WAND_REFLECT_SOURCE));
		expect(bursts.frame(sim as never, [body])).toBe(0);
		sim.stepCount = 1;
		live[0] = false;
		live[1] = false;
		live[2] = false;
		live[3] = false;
		expect(bursts.frame(sim as never, [body])).toBe(1);
	});
});

function noEvents(): SimEvents {
	const e = {} as SimEvents;
	for (const f of ALL_EVENT_FIELDS) e[f] = eventDefault(f);
	return e;
}
const NO_FX: FxEventSource = new FxEventBuffer(4);

describe("the watch's Nova edges and the Mage's sounds (MG8)", () => {
	it("StateWatch: a Nova per cast, the wand's shot, the Nova ready again once", () => {
		const s = wandState();
		const w = new StateWatch();
		w.update(s, 0);
		press(s, Button.ALT, 1);
		w.update(s, 0);
		expect([w.novaEdge[0], w.localWandShot, w.localNovaReady]).toEqual([true, false, false]);
		press(s, Button.FIRE, 1);
		w.update(s, 0);
		expect([w.novaEdge[0], w.localWandShot, w.localShot]).toEqual([false, true, true]);
		press(s, 0, WAND_DATA.novaCooldownTicks - 2);
		w.update(s, 0);
		expect(w.localNovaReady).toBe(false);
		press(s, 0, 1);
		w.update(s, 0);
		expect([wandSlot(s).v[WAND_V_NOVA_CD], w.localNovaReady]).toEqual([0, true]);
		press(s, 0, 1);
		w.update(s, 0);
		expect(w.localNovaReady).toBe(false);
	});

	it("solo: a wand shot is the cast (never the twang), a Nova its burst, ready its tick, bursts their sound", () => {
		const s = wandState();
		const m = new AudioCueMapper();
		const list = () => new AudioCueList();
		m.frame(0, noEvents(), NO_FX, s, 0, list());
		press(s, Button.FIRE, 1);
		const shot = noEvents();
		shot.shotsFired = 1;
		expect(m.frame(1, shot, NO_FX, s, 0, list()).toIds()).toEqual([SFX.mageMissile]);
		press(s, Button.ALT, 1);
		expect(m.frame(2, noEvents(), NO_FX, s, 0, list()).toIds()).toEqual([SFX.mageNova]);
		press(s, 0, WAND_DATA.novaCooldownTicks);
		expect(m.frame(3, noEvents(), NO_FX, s, 0, list()).toIds()).toEqual([SFX.mageReady]);
		// the Mage's bursts (MageCueSource), the mapper's last argument
		const u = undefined;
		const out = m.frame(5, noEvents(), NO_FX, s, 0, list(), u, u, u, u, u, u, u, u, u, u, u, u, u, u, {
			bursts: 2,
		});
		expect(out.toIds()).toEqual([SFX.mageBurst]);
	});

	it("while silent each falls back one step to an existing clip; ids are contract sounds", () => {
		expect([...MAGE_AUDIO_IDS]).toEqual([SFX.mageMissile, SFX.mageBurst, SFX.mageNova, SFX.mageReady]);
		for (const id of MAGE_AUDIO_IDS) {
			expect([id, (PORT_AUDIO_EVENTS as ReadonlyArray<string>).includes(id)]).toEqual([id, true]);
			expect([id, PLACEHOLDER_MANIFEST.assets[id]?.kind]).toEqual([id, "silent"]);
		}
		expect([
			SFX_FALLBACK[SFX.mageMissile],
			SFX_FALLBACK[SFX.mageBurst],
			SFX_FALLBACK[SFX.mageNova],
			SFX_FALLBACK[SFX.mageReady],
		]).toEqual([SFX.buildShard, SFX.buildBurst, SFX.buildNova, SFX.playerCharged]);
		const silent = new AudioCueMapper((id) => !(MAGE_AUDIO_IDS as ReadonlyArray<string>).includes(id));
		const s = wandState();
		silent.frame(0, noEvents(), NO_FX, s, 0, new AudioCueList());
		press(s, Button.ALT, 1);
		expect(silent.frame(1, noEvents(), NO_FX, s, 0, new AudioCueList()).toIds()).toEqual([SFX.buildNova]);
	});

	it("the haptic: the view player's own Nova thumps like a parry, erasing or not", () => {
		const b = new PlayHapticsInputBuilder();
		const f = newPlayHapticsFacts();
		f.inRun = true;
		f.nova = true;
		expect(b.build(f).parry?.count).toBe(1);
		f.parryCount = 4; // an erasing Nova arrives as the guard's parry cue: its count wins
		expect(b.build(f).parry?.count).toBe(4);
		f.parryCount = undefined;
		f.nova = false;
		expect(b.build(f).parry).toBe(undefined);
	});
});
