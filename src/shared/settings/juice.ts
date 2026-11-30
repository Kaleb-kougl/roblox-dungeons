/**
 * Juice settings schema (Roblox port of the web build's src/fx/settings.ts @ 42897e2: types, defaults,
 * `sanitizeJuiceSettings`). Presentation only: nothing here reaches the sim, replays never depend on it.
 *
 * Port change: the web build stored the full settings in localStorage with `reducedMotion` defaulting to the OS
 * setting. Here the server stores only what the player CHANGED (`JuiceOverrides`, a sanitized partial) in a
 * DataStore, and the client resolves it against its own defaults (`resolveJuiceSettings`), where reducedMotion
 * defaults to the player's Roblox "Reduce Motion" setting (GuiService.ReducedMotionEnabled, readable on the client
 * only). "Reset" clears the overrides, which again means "follow the system", exactly like the web build's reset().
 *
 * @module
 */

/** When enemy health bars show: always, only for a while after a hit, or never. */
export type HealthBarsMode = "always" | "onDamage" | "off";
/**
 * Death particle density, from none to the densest. Under reduced motion the level used is one step lower (high to
 * normal, normal to low; low and off stay).
 */
export type ParticlesLevel = "off" | "low" | "normal" | "high";

/** Every health bar mode, in the order the Options screen offers them; a stored value outside this list is dropped. */
export const HEALTH_BARS_MODES: ReadonlyArray<HealthBarsMode> = ["always", "onDamage", "off"];
/**
 * Every particles level, lowest to highest, in the order the Options screen offers them; a stored value outside this
 * list is dropped.
 */
export const PARTICLES_LEVELS: ReadonlyArray<ParticlesLevel> = ["off", "low", "normal", "high"];

/**
 * The game feel settings a client plays with: which hit and kill feedback is shown and how much motion there is.
 * Resolved on the client from the stored overrides on top of the defaults (`resolveJuiceSettings`). Presentation only.
 */
export interface JuiceSettings {
	/** Enemy health bars: always, only for a while after a hit, or never. */
	healthBars: HealthBarsMode;
	/** Floating damage numbers on hits ("CAP" on capped boss hits). */
	damageNumbers: boolean;
	/** A few ms of hitstop on kills. Off under reducedMotion regardless. */
	freezeFrame: boolean;
	/** Port: the camera nudges (hurt jolt, heavy-hit kick, boss phase / death). Off under reducedMotion regardless. */
	screenShake: boolean;
	/** Port (docs/ROOM_CLEAR.md RCD13): the room clear celebration. Off keeps only the room clear jingle. */
	roomClear: boolean;
	/** Death particle density. reducedMotion lowers it one step. */
	particles: ParticlesLevel;
	/** Less motion everywhere: no shake, no freeze, fewer particles, numbers fade in place. Default: the system. */
	reducedMotion: boolean;
	/**
	 * Port (docs/CONTINUE.md OC11): the continue offer at a death (a second life bought with Robux). Off: a death goes
	 * straight to the run-over screen. Stored with the juice group; it changes no feel.
	 */
	continueOffer: boolean;
}

/** What a player changed (stored per player; absent keys follow the defaults). */
export type JuiceOverrides = Partial<JuiceSettings>;

/**
 * Every juice setting key: the keys the comparison walks, and the ones that make a stored juice group non-empty
 * (doc.ts).
 */
export const JUICE_SETTING_KEYS: ReadonlyArray<keyof JuiceSettings> = [
	"healthBars",
	"damageNumbers",
	"freezeFrame",
	"screenShake",
	"roomClear",
	"particles",
	"reducedMotion",
	"continueOffer",
];

/**
 * The settings of a player who changed nothing: health bars after a hit, damage numbers, freeze frame, screen shake and
 * the room clear celebration on, normal particles, the continue offer on. `prefersReducedMotion` is the player's Roblox "Reduce Motion"
 * setting, readable on the client only; the server and specs leave it false.
 */
export function defaultJuiceSettings(prefersReducedMotion = false): JuiceSettings {
	return {
		healthBars: "onDamage",
		damageNumbers: true,
		freezeFrame: true,
		screenShake: true,
		roomClear: true,
		particles: "normal",
		reducedMotion: prefersReducedMotion,
		continueOffer: true,
	};
}

function readField(raw: Readonly<Record<string, unknown>>, out: JuiceOverrides): void {
	const hb = raw.healthBars;
	if (typeIs(hb, "string") && HEALTH_BARS_MODES.includes(hb as HealthBarsMode)) out.healthBars = hb as HealthBarsMode;
	const p = raw.particles;
	if (typeIs(p, "string") && PARTICLES_LEVELS.includes(p as ParticlesLevel)) out.particles = p as ParticlesLevel;
	if (typeIs(raw.damageNumbers, "boolean")) out.damageNumbers = raw.damageNumbers;
	if (typeIs(raw.freezeFrame, "boolean")) out.freezeFrame = raw.freezeFrame;
	if (typeIs(raw.screenShake, "boolean")) out.screenShake = raw.screenShake;
	if (typeIs(raw.roomClear, "boolean")) out.roomClear = raw.roomClear;
	if (typeIs(raw.reducedMotion, "boolean")) out.reducedMotion = raw.reducedMotion;
	if (typeIs(raw.continueOffer, "boolean")) out.continueOffer = raw.continueOffer;
}

/** Keeps only known keys with valid values from `raw` (anything else is dropped). Never throws. */
export function sanitizeJuiceOverrides(raw: unknown): JuiceOverrides {
	const out: JuiceOverrides = {};
	if (typeIs(raw, "table")) readField(raw as Record<string, unknown>, out);
	return out;
}

/** The web build's sanitizeJuiceSettings: valid known keys from `raw`, everything else from `defaults`. */
export function sanitizeJuiceSettings(raw: unknown, defaults: Readonly<JuiceSettings>): JuiceSettings {
	return { ...defaults, ...sanitizeJuiceOverrides(raw) };
}

/** The settings a client uses: overrides on top of the defaults (reducedMotion default = the system setting). */
export function resolveJuiceSettings(overrides: unknown, prefersReducedMotion = false): JuiceSettings {
	return sanitizeJuiceSettings(overrides, defaultJuiceSettings(prefersReducedMotion));
}

/** New overrides after a change: `current` plus the valid keys of `patch` (invalid keys / values are ignored). */
export function applyJuicePatch(current: Readonly<JuiceOverrides>, patch: unknown): JuiceOverrides {
	return { ...sanitizeJuiceOverrides(current), ...sanitizeJuiceOverrides(patch) };
}

/** True when two override sets hold the same keys and values. */
export function sameJuiceOverrides(a: Readonly<JuiceOverrides>, b: Readonly<JuiceOverrides>): boolean {
	for (const k of JUICE_SETTING_KEYS) if (a[k] !== b[k]) return false;
	return true;
}
