/**
 * The Mage's in-run view tunables (docs/MAGE.md MG8; presentation only): the Arcane Nova's ring and the missile
 * burst's flash. Logic in mage.ts.
 *
 * @module
 */
import { WAND_DATA } from "shared/sim";

/** The Nova ring's timing and the burst flash's size (sim ticks at 60 Hz; tiles). */
export const MAGE_VIEW = {
	/** Ticks the Nova's ring takes to expand from the Mage to WAND_DATA.novaRadius (0.2 s). */
	novaExpandTicks: 12,
	/** Ticks the ring then stays at its full radius (the reach of the cast, read after the burst). */
	novaHoldTicks: 10,
	/** Inner rings drawn inside the expanding ring, as fractions of its current radius (the guard fan's fill). */
	novaFill: [0.45, 0.75] as ReadonlyArray<number>,
	/**
	 * The burst flash: the player bullet impact effect (fx.bullet.hit, a 15 px cell at the bullets' 29.6 px a tile,
	 * about 0.5 tiles) scaled to the splash's diameter, 2 x WAND_DATA.splashRadius = 1.2 tiles.
	 */
	burstScale: (2 * WAND_DATA.splashRadius) / 0.5,
	/**
	 * A wand missile that vanished within this many tiles of an actor's body (its radius plus this) burst on it; farther
	 * from every body it met a wall, a piece or a shield, and shows the plain impact. The missile's own radius (0.15)
	 * plus its travel over a frame of several ticks.
	 */
	burstSlackTiles: 0.4,
} as const;
