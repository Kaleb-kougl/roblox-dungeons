/**
 * A secret room's news on the HUD (docs/SECRET_ROOMS.md SR9, Design 9): the SECRET! floor shout, the co-op toast and
 * the chest's reward cards. Pure (no Instances), tested headlessly; the client's SecretRenderController / toast path
 * (Track V2) shows them.
 *
 *   secretShout        SECRET! (`fx.secret.text`) on the combo shout's slot at FLOOR_SHOUT_PRIORITY.secret (over the
 *                      new best, under the Goldling's appearance), in the chest tier's floor colour, for the VIEW player
 *                      when they opened it (credited or the toast's finder) or stand within SECRET_VIEW.shout.nearTiles
 *                      of the crack; a far teammate's open asks for nothing (the toast says it)
 *   secretToast        `Secret found by {name}` (`hud.toast.secret`) in a party run, for every member but the finder
 *                      (the finder has the shout), `{name}` the finder's display name (the caller's lookup); none
 *                      solo, without a finder (a Charger with nobody alive) or a name
 *   secretRewardTexts  the chest's reward cards (the vault's rewardCardTexts: relic, bonus draft, boosts, points) for
 *                      the view player, under the line `Secret cache` (`treasure.secret.title`, where a vault shows its
 *                      kept / near-miss line)
 *   secretOpenLogLine  Design 12's KV_Debug line at an open, and secretDebugLabel KV_SecretLabel's text (developer
 *                      English, never translated)
 *
 * @module
 */
import type { FloorSecret } from "shared/dungeon";
import { treasureFloorRole } from "shared/theme";
import { partySize, type SimState } from "shared/sim";
import type { FloorShoutRequest } from "../fx/buildsV2Fx";
import { FLOOR_SHOUT_PRIORITY } from "../hud/dailyRankConfig";
import { rewardCardTexts, type RewardCardText, type TreasureStr } from "../treasure/text";
import { playerNear } from "./cues";
import { SECRET_VIEW } from "./config";
import type { SecretOpenedEvent, SecretTakenEvent } from "./events";

/** The theme strings these helpers read (shared/theme secrets.ts SECRET_STRING_KEYS, by name). */
export const SECRET_TEXT_KEYS = {
	shout: "fx.secret.text",
	toast: "hud.toast.secret",
	cacheTitle: "treasure.secret.title",
} as const;

/** The SECRET! shout for view player `viewIndex` (see the file comment), or undefined. */
export function secretShout(
	o: Readonly<SecretOpenedEvent>,
	state: Readonly<SimState>,
	viewIndex: number,
): FloorShoutRequest | undefined {
	const mine = o.player === viewIndex || o.finder === viewIndex;
	if (!mine && !playerNear(state, viewIndex, o.x, o.z, SECRET_VIEW.shout.nearTiles)) return undefined;
	return {
		key: SECRET_TEXT_KEYS.shout,
		vars: undefined,
		role: treasureFloorRole(o.tier),
		lifeSec: SECRET_VIEW.shout.lifeSec,
		priority: FLOOR_SHOUT_PRIORITY.secret,
		player: o.finder,
	};
}

/** One toast to push: its key and args (`name`) and how long it shows (seconds). */
export interface SecretToast {
	readonly key: string;
	readonly args: Readonly<Record<string, string>>;
	readonly seconds: number;
}

/**
 * The co-op toast for local player `localIndex` (see the file comment), or undefined. `nameOf(player)`: that party
 * member's display name (undefined: unknown, no toast).
 */
export function secretToast(
	o: Readonly<SecretOpenedEvent>,
	state: Readonly<SimState>,
	localIndex: number,
	nameOf: (player: number) => string | undefined,
): SecretToast | undefined {
	if (partySize(state) < 2 || o.finder < 0 || o.finder === localIndex) return undefined;
	const name = nameOf(o.finder);
	if (name === undefined) return undefined;
	return { key: SECRET_TEXT_KEYS.toast, args: { name }, seconds: SECRET_VIEW.toast.seconds };
}

/** The chest's cards and their line (see the file comment). */
export interface SecretRewardTexts {
	/** `Secret cache`: drawn where a vault's open line goes. */
	readonly title: string;
	readonly cards: ReadonlyArray<RewardCardText>;
}

/** The reward cards of a taken secret chest for view player `player` (a spectator: the watched player's share). */
export function secretRewardTexts(s: TreasureStr, t: Readonly<SecretTakenEvent>, player: number): SecretRewardTexts {
	return { title: s(SECRET_TEXT_KEYS.cacheTitle), cards: rewardCardTexts(s, t, player) };
}

/** shared/sim SecretHow -> its log name. */
const HOW_NAMES = ["finisher", "roll", "heavy", "charger", "nova"];

/** "+x" / "+z": the crack's facing into its room. */
function facingName(fx: number, fz: number): string {
	return fx !== 0 ? (fx > 0 ? "+x" : "-x") : fz > 0 ? "+z" : "-z";
}

/**
 * The KV_Debug line at an open (docs/SECRET_ROOMS.md Design 12): `[Secret] floor 6: room 4 crack (31,12)+x opened by
 * heavy (player 1)`; a Charger's: `... opened by charger (nobody)`.
 */
export function secretOpenLogLine(
	floor: number,
	plan: Readonly<Pick<FloorSecret, "room" | "x" | "y" | "fx" | "fz">>,
	o: Readonly<Pick<SecretOpenedEvent, "how" | "player">>,
): string {
	const how = HOW_NAMES[o.how] ?? `${o.how}`;
	const who = o.player >= 0 ? `player ${o.player}` : "nobody";
	return `[Secret] floor ${floor}: room ${plan.room} crack (${plan.x},${plan.y})${facingName(
		plan.fx,
		plan.fz,
	)} opened by ${how} (${who})`;
}

const STATUS_NAMES = ["none", "hidden", "open", "taken"];
const TIER_NAMES = ["common", "rare", "legendary"];

/** KV_SecretLabel's text over a crack: `<tier> <status> <along>x<depth>` (e.g. "legendary hidden 5x4"). */
export function secretDebugLabel(
	plan: Readonly<Pick<FloorSecret, "tier" | "along" | "depth">>,
	status: number,
): string {
	return `${TIER_NAMES[plan.tier] ?? plan.tier} ${STATUS_NAMES[status] ?? status} ${plan.along}x${plan.depth}`;
}
