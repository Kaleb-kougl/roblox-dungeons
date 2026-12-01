/**
 * The Mage's in-run view tunables (docs/MAGE.md MG8; presentation only): the Arcane Nova's ring and the missile
 * burst's flash. Logic in mage.ts.
 *
 * @module
 */
import { WAND_DATA } from "shared/sim";
import { VALE_FX } from "shared/theme/packs/vale";

/** The impact effect's drawn size, tiles: fx.bullet.hit's `sizeTiles` where the pack defines it (docs/PROJECTILE_ART.md PA7). */
const BULLET_HIT_TILES = VALE_FX["fx.bullet.hit"].sizeTiles;

/** The Nova ring's timing and the burst flash's size (sim ticks at 60 Hz; tiles). */
export const MAGE_VIEW = {
	/** Ticks the Nova's ring takes to expand from the Mage to WAND_DATA.novaRadius (0.2 s). */
	novaExpandTicks: 12,
	/** Ticks the ring then stays at its full radius (the reach of the cast, read after the burst). */
	novaHoldTicks: 10,
	/** Inner rings drawn inside the expanding ring, as fractions of its current radius (the guard fan's fill). */
	novaFill: [0.45, 0.75] as ReadonlyArray<number>,
	/**
	 * The burst flash: the player bullet impact effect (fx.bullet.hit, drawn BULLET_HIT_TILES across) scaled to the
	 * splash's diameter, 2 x WAND_DATA.splashRadius = 1.2 tiles.
	 */
	burstScale: (2 * WAND_DATA.splashRadius) / BULLET_HIT_TILES,
	/**
	 * A missile that vanished within this many tiles past a body's hit reach (its radius plus PLAYER_BULLET_RADIUS, the
	 * sim's hit test) burst on it (mage.ts missileBurstAt): the body's and the homing missile's motion between the
	 * vanish step and the frame (a tick's walk at the fastest enemy speeds, about 0.1).
	 */
	burstSlackTiles: 0.1,
	/**
	 * A dead actor's body still counts for a burst while its deadTicks is at most this (the missile that killed it
	 * burst on it; deadTicks is 0 on the kill tick and counts up while dead): a frame of a few ticks. Older corpses
	 * never: a missile on a wall beside one shows the plain impact.
	 */
	burstCorpseTicks: 3,
} as const;
