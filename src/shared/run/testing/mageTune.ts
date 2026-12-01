/**
 * Test support for specs (never imported by the game): docs/MAGE.md MG12's tuning measurements, on top of
 * ./characterTune.ts (the fighter's `mage` mode, characterFight, the rooms) and ./survivalBot.ts. Measurements only:
 * nothing here changes a rule or a number, and the probe only reads the state.
 *
 * MAGE_BUILD_CASES: the build rows of the MG12 tables (AR13's rows a Mage may be dealt, plus Flurry and Mirror Cloak).
 * MAGE_NOVA_CASES: the builds of the Nova table (Bastion / Citadel braces, Mirror Cloak, Thunder Guard, Stillwater).
 *
 * The probe (MageProbe.observe, called after every step: characterFight's `observe`, survivalRun's `onStep`) reads the
 * state after each tick and compares it with the state after the tick before. What it counts for player 0:
 *   player bullets  each live player bullet is tracked from the tick it appears (a slot not tracked, or holding a bullet
 *              of another class or with more life left than the tracked one) to the tick it is gone. Class: a wand
 *              missile (isWandMissile) or "other" (Mirror Cloak's reflections in a relic fight, a build's bullets,
 *              arrows). A bullet gone with no life left expired; otherwise its position one move on (position +
 *              velocity / SIM_HZ, the sim's move) is tested against the actors in slot order as the player bullet walk
 *              does (centre distance < radius + PLAYER_BULLET_RADIUS, live or died this tick): the first one is the
 *              struck actor (a hit), none means a wall, a piece, a shield or the bounds took it (blocked; a piece when
 *              one in the cell it moved into was hit this tick, BreakablesState.hitSlots; with `blocker` set, a wall tile
 *              is told apart: fired into a wall at hand, a missile with no enemy left in range, one steering at an enemy
 *              out of its sight, one steering at an enemy in sight; neither a wall tile nor a piece on a tick a
 *              Shieldwall's shield blocked a hit: its shield). The flight
 *              time of a hit is the ticks since it appeared. An "other" hit adds its payload damage (no Sharpened in
 *              those fights).
 *   kills      every actor alive after the tick before and dead (or its slot reused) after this one, credited in this
 *              order: struck by a missile this tick, struck by another player bullet, inside a Nova cast this tick
 *              (centre within novaRadius + its radius of the Mage), within splashRadius of an actor a missile struck this
 *              tick (the burst), else other (a Bomber's own blast, a build's wave or spark, contact).
 *   the Nova   a cast is a change of the wand slot's WAND_V_NOVA_TICK; its erases are that tick's events.bulletsDeleted
 *              (melee arcs: only the Nova for a Mage without the builds novas); the Thunder Guard sparks it would queue
 *              are min(erased, THUNDER_GUARD_MAX) (riposte.ts, per guard tick).
 *   the guard  (the Knight) a guard tick is a tick with SWORD_V_GUARD > 0 after the tick before or after it; its erases
 *              are that tick's guardPlayer entries (the guard's erase sink; a Jackal stop adds one, rare); sparks as
 *              above, per guard tick. Guards: SWORD_V_GUARD rising.
 *   parries    the score events' guardPlayer entries per tick (the parry feed: guard / Nova erases, Jackal stops).
 *   braces     Bastion's braceTotal falling (a brace fired, whatever it restored), braceReady 1 -> 0 (the room's).
 *   Stillwater a cut recorded (builds stillTick set to a new tick) and, with it, the wand's Nova cooldown left at that
 *              moment (a cut while it is above STILLWATER_TICKS can never be given back by a Nova); a restore is
 *              stillTick cleared within STILLWATER_TICKS of the cut.
 * A floor change (survival) drops every track without counting it. A tick that did not advance is skipped.
 *
 * @module
 */
import { lineOfSight, worldToGrid, type BulletBlocker } from "shared/dungeon";
import {
	BulletPayload,
	Duo,
	NO_KIND,
	PLAYER_BULLET_RADIUS,
	Boon,
	Relic,
	SIM_HZ,
	STILL_NONE,
	STILLWATER_TICKS,
	SWORD_V_GUARD,
	SWORD_WEAPON_ID,
	THUNDER_GUARD_MAX,
	WAND_DATA,
	WAND_V_NOVA_CD,
	WAND_V_NOVA_TICK,
	WAND_WEAPON_ID,
	boonCard,
	duoCard,
	isWandMissile,
	weaponIndex,
	weaponsAt,
	type SimState,
	type WeaponSlotState,
} from "shared/sim";
import { boonLevels } from "./buildTune";
import { CHARACTER_BUILD_CASES, type CharacterBuildCase } from "./characterTune";

// ---------------------------------------------------------------------------------------------
// Build rows

/**
 * The MG12 build rows (docs/MAGE.md MG12, "Builds per character"): no build, Storm Blade, Soul Swarm, Executioner
 * (AR13's), Counterstrike (Riposte III: the Knight's guard, the Mage's Nova), Flurry (Swift Strikes III: the sword's
 * crescent, the bow's and the wand's triples) and Mirror Cloak (the relic: the guard's and the Nova's reflections).
 * AR13's Archer-only rows (Fire Arrows, Siege Bolt) are left out: a Mage is never dealt them.
 */
export const MAGE_BUILD_CASES: ReadonlyArray<CharacterBuildCase> = [
	CHARACTER_BUILD_CASES[0],
	CHARACTER_BUILD_CASES[1],
	CHARACTER_BUILD_CASES[2],
	CHARACTER_BUILD_CASES[3],
	{ ...CHARACTER_BUILD_CASES[6], only: ["knight", "mage", "both"] },
	{ label: "Flurry (Swift Strikes III)", cards: boonLevels(Boon.SWIFT_STRIKES, 3) },
	{ label: "Mirror Cloak (relic)", cards: [], relics: [Relic.MIRROR_CLOAK], only: ["knight", "mage", "both"] },
];

/**
 * The Nova table's builds (docs/MAGE.md MG12 item 5), for the Mage and the Knight: none; Bastion (the room's brace);
 * Citadel (Bastion + Warding: a brace every BASTION_BRACE_BULLETS with a cooldown, so braces per room count); Mirror
 * Cloak; Thunder Guard (Riposte + Chain Spark); Stillwater (Composure + Riposte).
 */
export const MAGE_NOVA_CASES: ReadonlyArray<CharacterBuildCase> = [
	{ label: "no build", cards: [] },
	{ label: "Bastion", cards: [boonCard(Boon.BASTION)] },
	{
		label: "Citadel (Bastion + Warding)",
		cards: [boonCard(Boon.BASTION), boonCard(Boon.WARDING), duoCard(Duo.CITADEL)],
	},
	{ label: "Mirror Cloak", cards: [], relics: [Relic.MIRROR_CLOAK] },
	{
		label: "Thunder Guard (Riposte + Chain Spark)",
		cards: [boonCard(Boon.RIPOSTE), boonCard(Boon.CHAIN_SPARK), duoCard(Duo.THUNDER_GUARD)],
	},
	{
		label: "Stillwater (Composure + Riposte)",
		cards: [boonCard(Boon.COMPOSURE), boonCard(Boon.RIPOSTE), duoCard(Duo.STILLWATER)],
	},
];

// ---------------------------------------------------------------------------------------------
// The probe

/** What the probe counted (file comment); every field a sum over the observed ticks. */
export interface MageTally {
	/** Ticks observed. */
	ticks: number;
	missilesFired: number;
	missileHits: number;
	missilesBlocked: number;
	/** Of missilesBlocked: the ones a breakable piece took (a piece hit this tick in the cell it moved into). */
	missilesOnPieces: number;
	/**
	 * Of missilesBlocked, with MageProbe.blocker set (a real floor), the ones whose next position is a wall tile: within
	 * MISSILE_LAUNCH_TICKS of launch and MISSILE_LAUNCH_RANGE of the Mage (fired into a wall at hand); with no living
	 * enemy within missileSeekRange (a missile that lost its target flying on); steering at an enemy out of its line
	 * of sight; steering at one in sight (curving into a corner). The rest of missilesBlocked is a piece, a shield or none.
	 */
	wallAtLaunch: number;
	wallLostTarget: number;
	wallTargetHidden: number;
	wallInFlight: number;
	/**
	 * Of missilesBlocked: neither a wall tile nor a piece, on a tick a Shieldwall's shield blocked a hit
	 * (events.shieldBlocks; combat/shield.ts consumes a missile on a guarding front before any actor).
	 */
	missilesOnShields: number;
	missilesExpired: number;
	/** Flight ticks summed over the missiles that hit. */
	missileHitTicks: number;
	otherFired: number;
	otherHits: number;
	/** Payload damage of the other bullets that hit. */
	otherDamage: number;
	kills: number;
	killsMissile: number;
	killsOther: number;
	killsNova: number;
	killsSplash: number;
	killsElse: number;
	novas: number;
	novaErased: number;
	/** Novas that erased nothing / more than THUNDER_GUARD_MAX. */
	novasEmpty: number;
	novasOverCap: number;
	novaErasedMax: number;
	/** Thunder Guard's sparks by its rule: min(erased, THUNDER_GUARD_MAX) per Nova / per guard tick. */
	novaSparks: number;
	guards: number;
	guardErased: number;
	guardSparks: number;
	/** Guard ticks that erased more than THUNDER_GUARD_MAX, and the most one guard tick erased. */
	guardTicksOverCap: number;
	guardTickMax: number;
	parries: number;
	braces: number;
	braceRoomsSpent: number;
	cuts: number;
	/** Cuts recorded while the Nova's cooldown left was above STILLWATER_TICKS. */
	cutsNovaLate: number;
	restores: number;
}

/** A zero tally. */
export function newMageTally(): MageTally {
	return {
		ticks: 0,
		missilesFired: 0,
		missileHits: 0,
		missilesBlocked: 0,
		missilesOnPieces: 0,
		wallAtLaunch: 0,
		wallLostTarget: 0,
		wallTargetHidden: 0,
		wallInFlight: 0,
		missilesOnShields: 0,
		missilesExpired: 0,
		missileHitTicks: 0,
		otherFired: 0,
		otherHits: 0,
		otherDamage: 0,
		kills: 0,
		killsMissile: 0,
		killsOther: 0,
		killsNova: 0,
		killsSplash: 0,
		killsElse: 0,
		novas: 0,
		novaErased: 0,
		novasEmpty: 0,
		novasOverCap: 0,
		novaErasedMax: 0,
		novaSparks: 0,
		guards: 0,
		guardErased: 0,
		guardSparks: 0,
		guardTicksOverCap: 0,
		guardTickMax: 0,
		parries: 0,
		braces: 0,
		braceRoomsSpent: 0,
		cuts: 0,
		cutsNovaLate: 0,
		restores: 0,
	};
}

/** Adds every field of `b` into `a`. */
export function addMageTally(a: MageTally, b: Readonly<MageTally>): void {
	const am = a as unknown as Map<string, number>;
	for (const [k, v] of b as unknown as ReadonlyMap<string, number>) {
		if (k === "novaErasedMax" || k === "guardTickMax") am.set(k, math.max(am.get(k) ?? 0, v));
		else am.set(k, (am.get(k) ?? 0) + v);
	}
}

interface Track {
	missile: boolean;
	born: number;
	life: number;
	x: number;
	z: number;
	vx: number;
	vz: number;
	damage: number;
}

const DT = 1 / SIM_HZ;
/** A missile on a wall this young (ticks) and this close to the Mage (world units) was fired into it (MageTally). */
export const MISSILE_LAUNCH_TICKS = 10;
/** Spec support. See MISSILE_LAUNCH_TICKS: the distance from the Mage, world units. */
export const MISSILE_LAUNCH_RANGE = 1.5;
const EPS = 1e-9;

/** True when a breakable piece in the cell of (x, z) was hit this tick (BreakablesState.hitSlots). */
function pieceHitAt(s: SimState, x: number, z: number): boolean {
	const b = s.breakables;
	if (b === undefined) return false;
	const gx = worldToGrid(x);
	const gy = worldToGrid(z);
	for (const slot of b.hitSlots) {
		const piece = b.pieces[slot];
		if (piece !== undefined && piece.x === gx && piece.y === gy) return true;
	}
	return false;
}

let wandIdx = -1;
let swordIdx = -1;

function slotOf(s: SimState, weapon: number): WeaponSlotState | undefined {
	for (const set of weaponsAt(s, 0).sets) if (set.weapon === weapon) return set;
	return undefined;
}

/** The probe of the file comment. One per fight or run; `observe` after every step. */
export class MageProbe {
	/** The tallies so far. */
	readonly tally: MageTally = newMageTally();
	/**
	 * A real floor's bullet blocker for the state (a survival run: the current floor world's isBulletBlocked), so a
	 * blocked missile is told by what it was steering at (MageTally.blockedTargetHidden / Seen / NoTarget).
	 */
	blocker?: (s: SimState) => BulletBlocker | undefined;
	private tracks = new Map<number, Track>();
	private aliveIds = new Map<number, number>();
	private lastTick = -1;
	private novaTick = 0;
	private guard = 0;
	private braceTotal = 0;
	private braceReady = 0;
	private stillTick = STILL_NONE;

	/** Reads `s` after a step (file comment). */
	observe(s: SimState): void {
		if (s.tick === this.lastTick) return;
		this.lastTick = s.tick;
		if (wandIdx < 0) {
			wandIdx = weaponIndex(WAND_WEAPON_ID);
			swordIdx = weaponIndex(SWORD_WEAPON_ID);
		}
		const t = this.tally;
		if (s.events.floorChanged !== 0) {
			this.tracks.clear();
			this.aliveIds.clear();
			this.snapshotActors(s);
			this.snapshotBullets(s, false);
			return;
		}
		t.ticks++;
		const actors = s.combat.actors;
		const pb = s.combat.playerBullets;
		// Bullets that are gone: hit, blocked or expired.
		const struckMissile = new Set<number>();
		const struckOther = new Set<number>();
		for (const [i, tr] of this.tracks) {
			const live = pb.isLive(i);
			if (live) {
				const v = pb.velocityAt(i);
				const missile = isWandMissile(pb.payloadAt(i), v.x, v.z);
				const life = pb.lifeAt(i);
				if (missile === tr.missile && life <= tr.life + EPS && life >= tr.life - 2 * DT - EPS) continue;
			}
			this.tracks.delete(i);
			if (tr.life - DT <= EPS) {
				if (tr.missile) t.missilesExpired++;
				continue;
			}
			const nx = tr.x + tr.vx * DT;
			const nz = tr.z + tr.vz * DT;
			let hit = -1;
			for (let k = 0; k < actors.size() && hit < 0; k++) {
				const a = actors[k];
				if (a.kind === NO_KIND || (a.alive === 0 && this.aliveIds.get(k) !== a.id)) continue;
				const r = a.radius + PLAYER_BULLET_RADIUS;
				if ((nx - a.x) * (nx - a.x) + (nz - a.z) * (nz - a.z) < r * r) hit = k;
			}
			if (tr.missile) {
				if (hit >= 0) {
					t.missileHits++;
					t.missileHitTicks += s.tick - tr.born;
					struckMissile.add(hit);
				} else {
					t.missilesBlocked++;
					const wall = this.blocker?.(s)?.(nx, nz) === true;
					if (pieceHitAt(s, nx, nz)) t.missilesOnPieces++;
					else if (!wall && s.events.shieldBlocks > 0) t.missilesOnShields++;
					if (this.blocker !== undefined) this.blockedWhy(s, tr, nx, nz, this.blocker(s));
				}
			} else if (hit >= 0) {
				t.otherHits++;
				t.otherDamage += tr.damage;
				struckOther.add(hit);
			}
		}
		// The Nova, the guard, parries.
		const p = s.player;
		const wand = slotOf(s, wandIdx);
		let cast = false;
		if (wand !== undefined && wand.v[WAND_V_NOVA_TICK] !== this.novaTick) {
			this.novaTick = wand.v[WAND_V_NOVA_TICK];
			cast = true;
			const c = s.events.bulletsDeleted;
			t.novas++;
			t.novaErased += c;
			t.novaErasedMax = math.max(t.novaErasedMax, c);
			t.novaSparks += math.min(c, THUNDER_GUARD_MAX);
			if (c === 0) t.novasEmpty++;
			if (c > THUNDER_GUARD_MAX) t.novasOverCap++;
		}
		const parries = s.score?.events.guardPlayer.size() ?? 0;
		t.parries += parries;
		const sword = slotOf(s, swordIdx);
		if (sword !== undefined) {
			const g = sword.v[SWORD_V_GUARD];
			if (g > this.guard) t.guards++;
			if ((g > 0 || this.guard > 0) && parries > 0) {
				t.guardErased += parries;
				t.guardSparks += math.min(parries, THUNDER_GUARD_MAX);
				if (parries > THUNDER_GUARD_MAX) t.guardTicksOverCap++;
				t.guardTickMax = math.max(t.guardTickMax, parries);
			}
			this.guard = g;
		}
		// Kills.
		const reach = WAND_DATA.novaRadius;
		const splash2 = WAND_DATA.splashRadius * WAND_DATA.splashRadius;
		for (const [k, id] of this.aliveIds) {
			const a = actors[k];
			if (a !== undefined && a.id === id && a.alive !== 0) continue;
			t.kills++;
			if (struckMissile.has(k)) t.killsMissile++;
			else if (struckOther.has(k)) t.killsOther++;
			else if (
				cast &&
				a !== undefined &&
				a.id === id &&
				math.sqrt((a.x - p.x) * (a.x - p.x) + (a.z - p.z) * (a.z - p.z)) <= reach + a.radius
			)
				t.killsNova++;
			else {
				let splash = false;
				if (a !== undefined && a.id === id)
					for (const m of struckMissile) {
						const b = actors[m];
						if (m !== k && (b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z) <= splash2) splash = true;
					}
				if (splash) t.killsSplash++;
				else t.killsElse++;
			}
		}
		// Braces and Stillwater.
		const bs = s.builds;
		const bp = bs?.players[0];
		if (bs !== undefined && bp !== undefined) {
			if (bp.braceTotal < this.braceTotal) t.braces++;
			if (bp.braceReady === 0 && this.braceReady !== 0) t.braceRoomsSpent++;
			this.braceTotal = bp.braceTotal;
			this.braceReady = bp.braceReady;
			if (bs.stillTick !== this.stillTick) {
				if (bs.stillTick !== STILL_NONE) {
					t.cuts++;
					if (wand !== undefined && wand.v[WAND_V_NOVA_CD] > STILLWATER_TICKS) t.cutsNovaLate++;
				} else if (s.tick - this.stillTick <= STILLWATER_TICKS + 1) t.restores++;
				this.stillTick = bs.stillTick;
			}
		}
		this.snapshotActors(s);
		this.snapshotBullets(s, true);
	}

	/** A blocked missile on a wall tile, by when, where and what it was steering at (MageTally.wallAtLaunch ...). */
	private blockedWhy(s: SimState, tr: Track, nx: number, nz: number, blocked: BulletBlocker | undefined): void {
		const t = this.tally;
		if (blocked === undefined || !blocked(nx, nz)) return;
		const p = s.player;
		const pd2 = (nx - p.x) * (nx - p.x) + (nz - p.z) * (nz - p.z);
		if (s.tick - tr.born <= MISSILE_LAUNCH_TICKS && pd2 <= MISSILE_LAUNCH_RANGE * MISSILE_LAUNCH_RANGE) {
			t.wallAtLaunch++;
			return;
		}
		let best: { x: number; z: number } | undefined;
		let bestD = WAND_DATA.missileSeekRange * WAND_DATA.missileSeekRange;
		for (const a of s.combat.actors) {
			if (a.kind === NO_KIND || a.alive === 0) continue;
			const d = (a.x - tr.x) * (a.x - tr.x) + (a.z - tr.z) * (a.z - tr.z);
			if (d <= bestD) {
				bestD = d;
				best = a;
			}
		}
		if (best === undefined) t.wallLostTarget++;
		else if (lineOfSight(blocked, tr.x, tr.z, best.x, best.z)) t.wallInFlight++;
		else t.wallTargetHidden++;
	}

	private snapshotActors(s: SimState): void {
		this.aliveIds.clear();
		const actors = s.combat.actors;
		for (let k = 0; k < actors.size(); k++) {
			const a = actors[k];
			if (a.kind !== NO_KIND && a.alive !== 0) this.aliveIds.set(k, a.id);
		}
	}

	private snapshotBullets(s: SimState, count: boolean): void {
		const pb = s.combat.playerBullets;
		const t = this.tally;
		pb.forEachActive((i, pos, payload) => {
			const v = pb.velocityAt(i);
			let tr = this.tracks.get(i);
			if (tr === undefined) {
				const missile = isWandMissile(payload, v.x, v.z);
				tr = { missile, born: s.tick, life: 0, x: 0, z: 0, vx: 0, vz: 0, damage: 0 };
				tr.damage = BulletPayload.get(payload, "damage");
				this.tracks.set(i, tr);
				if (count) {
					if (missile) t.missilesFired++;
					else t.otherFired++;
				}
			}
			tr.life = pb.lifeAt(i);
			tr.x = pos.x;
			tr.z = pos.z;
			tr.vx = v.x;
			tr.vz = v.z;
		});
	}
}

// ---------------------------------------------------------------------------------------------
// Formatting

const pct = (a: number, b: number) => (b > 0 ? string.format("%.0f%%", (100 * a) / b) : "-");
const per = (a: number, b: number, fmt = "%.2f") => (b > 0 ? string.format(fmt, a / b) : "-");

/**
 * Spec support. The missile columns of a tally: fired, hit / blocked (pieces) / expired as shares of the missiles that ended,
 * the mean flight time of a hit (s), and the kills by missile / splash / Nova / other as shares of every kill.
 */
export function formatMissiles(t: Readonly<MageTally>): string {
	const ended = t.missileHits + t.missilesBlocked + t.missilesExpired;
	return (
		`${t.missilesFired} | ${pct(t.missileHits, ended)} / ${pct(t.missilesBlocked, ended)} ` +
		`(${pct(t.missilesOnPieces, ended)}) / ${pct(t.missilesExpired, ended)} | ${per(
			t.missileHitTicks / SIM_HZ,
			t.missileHits,
		)} | ${t.kills}: ` +
		`${pct(t.killsMissile, t.kills)} / ${pct(t.killsSplash, t.kills)} / ${pct(t.killsNova, t.kills)} / ` +
		`${pct(t.killsElse + t.killsOther, t.kills)}`
	);
}

/** Spec support. The header of formatMissiles' columns. */
export function missilesHeader(): string {
	return "missiles fired | hit / blocked (of which pieces) / expired | s to hit | kills: missile / splash / Nova / other";
}
