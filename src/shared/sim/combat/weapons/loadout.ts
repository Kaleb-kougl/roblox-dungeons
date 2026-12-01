/**
 * The player's starting weapon sets (E1.8; source: `src/sim/weapons/loadout.ts`): one main weapon id per set, set 0
 * in hand at run start. SimConfig.loadout overrides it per run; live play and replays must use the same one.
 * An empty set is `undefined` (the source's `null`) or "".
 *
 * @module
 */

/** The sword's weapon id (defs/sword.ts SWORD.id): a loadout entry and a boon / relic's `requires` (docs/ARCHER.md). */
export const SWORD_WEAPON_ID = "weapon.sword";
/** The bow's weapon id (defs/bow.ts BOW.id). */
export const BOW_WEAPON_ID = "weapon.bow";
/**
 * The Mage's wand (docs/MAGE.md MGD2; defs/wand.ts): sorts after every web weapon id, so it takes index 4 and no
 * existing index moves.
 */
export const WAND_WEAPON_ID = "weapon.wand";

/**
 * The port's own weapons (no web source), in index order: they sort after every id of the web build's weapon table
 * (the golden fixtures' `weaponIds`), which keeps its indices 0..3. The golden specs check the registry is exactly the
 * fixture's ids followed by these.
 */
export const PORT_WEAPON_IDS: ReadonlyArray<string> = [WAND_WEAPON_ID];

/** Default loadout: the sword in hand (set 0), the bow on SWAP (set 1). */
export const DEFAULT_LOADOUT: ReadonlyArray<string | undefined> = [SWORD_WEAPON_ID, BOW_WEAPON_ID];
