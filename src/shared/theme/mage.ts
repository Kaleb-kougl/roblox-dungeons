/**
 * The Mage's theme ids (docs/MAGE.md MG8 / MG9; presentation only): the wand missile's bullet visual, the colour role
 * every spell of hers is drawn in, her four sounds and the touch ALT button's word while the wand is in hand. MGD14:
 * the spells are arcane blue, so the role is the class colour `class.pyromancer` (the Mage's visual, MGD1): a switch
 * to fire (open call 1) recolours them all with that one role.
 *
 * @module
 */
import type { ColorRole } from "./types";

/**
 * The wand missile's visual (contract BULLET_IDS): a player bolt in the spell colour (placeholder: a neon bolt in
 * MAGE_SPELL_ROLE; vale: the Player Bullets pack's yellow bolt recoloured into an arcane ramp, its own sheet
 * `bullets-3`, docs/PROJECTILE_ART.md), oriented along its flight like every bullet sprite.
 */
export const MAGE_MISSILE_BULLET_ID = "bullet.player.missile";

/**
 * The colour role of the Mage's spells: the missile's placeholder bolt, the Arcane Nova's ring (shared/view
 * MAGE_VIEW) and the missile burst's flash tint. The class colour (arcane blue, MGD14).
 */
export const MAGE_SPELL_ROLE: ColorRole = "class.pyromancer";

/**
 * The Mage's sounds (contract PORT_AUDIO_EVENTS, the same list): a missile cast (in place of the bow's twang for a
 * wand shot), a missile's burst on an enemy, the Arcane Nova's burst, the Nova ready again. Silent in both bundled
 * packs until clips are picked; each falls back one step to an existing clip (shared/view/audio SFX_FALLBACK).
 */
export const MAGE_AUDIO_IDS = ["sfx.mage.missile", "sfx.mage.burst", "sfx.mage.nova", "sfx.mage.ready"] as const;

/** The touch ALT button's word while the wand is in hand (contract TOUCH_STRING_KEYS): `Nova`. */
export const MAGE_TOUCH_ALT_KEY = "touch.alt.nova";
