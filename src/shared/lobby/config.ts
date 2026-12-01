/**
 * Lobby tunables and the preset vocabularies (visibility, phase, name ids). Data only: lobbies.ts and the server
 * service read these (CLAUDE.md "No magic numbers"). Display strings for the name ids come from shared/theme later.
 *
 * @module
 */
import { DAILY_WORLD_KIND } from "shared/daily";
import { ENDLESS_WORLD_KIND, MAX_PARTY_SIZE, isFiniteValue } from "shared/run";

/**
 * The shape of LOBBY: the limits and timings of the lobby rules (lobbies.ts). Times are in seconds. Specs pass their
 * own to `Lobbies` to shorten the timeouts.
 */
export interface LobbyConfig {
	/** Most members in one lobby: the largest party a run accepts (shared/run limits.ts, the sim's partyData.ts). */
	readonly maxSize: number;
	/** Pending (live) in-server invites one player may have sent at once, across lobbies (`invite`, source "server"). */
	readonly maxInvitesPerMember: number;
	/** An in-server invite expires this long after it was sent (as long as a platform invite: ID9). */
	readonly inviteTimeoutSeconds: number;
	/**
	 * Pending (live) platform invites (Roblox's invite prompt, `platformInvites`, source "platform") one player may
	 * have sent at once, counted apart from `maxInvitesPerMember`; also the longest recipient list one call takes
	 * (docs/INVITES.md ID3).
	 */
	readonly maxPlatformInvitesPerMember: number;
	/** A platform or party invite expires this long after it was sent (Roblox notifications are read late). */
	readonly platformInviteTimeoutSeconds: number;
	/** After a kick, no member may re-invite the kicked player (and they may not rejoin) for this long. */
	readonly kickCooldownSeconds: number;
	/** The host's start begins a countdown of this long before the run starts. */
	readonly countdownSeconds: number;
	/** Visibility of a new lobby when the create request names none. */
	readonly defaultVisibility: LobbyVisibility;
	/** World of a new lobby when the create request names none: the endless descent. */
	readonly defaultWorld: LobbyWorld;
	/** Longest lobby id accepted on the wire (server GUIDs are 36). */
	readonly maxIdChars: number;
}

/**
 * Who sees and may join a lobby (canAccess, lobbies.ts):
 *   open     listed for everyone, anyone may join
 *   friends  listed for and joinable by the HOST's friends only
 *   closed   never listed; the only way in is an invite
 */
export type LobbyVisibility = "open" | "friends" | "closed";
/** Every lobby visibility: the list a client-supplied value is checked against (`isLobbyVisibility`). */
export const LOBBY_VISIBILITIES: ReadonlyArray<LobbyVisibility> = ["open", "friends", "closed"];

/**
 * Where a lobby invite came from (docs/INVITES.md):
 *   server    `invite`: a member picked a player in this server (the lobby's invite list)
 *   platform  `platformInvites`: a member sent it through Roblox's invite prompt; the player may not be here yet
 *   party     `partyInvite`: the server made it for a Roblox Party mate (shared/invite arrival.ts)
 */
export type LobbyInviteSource = "server" | "platform" | "party";
/** Every invite source as a list, in the order documented above, for code that checks or walks them. */
export const LOBBY_INVITE_SOURCES: ReadonlyArray<LobbyInviteSource> = ["server", "platform", "party"];

/**
 * The world a lobby's run is played in (docs/DAILY.md "3. World, sessions, remotes"): the endless descent (Play solo's
 * world, shared/play RANKED_WORLD_KIND) or the Daily (shared/daily DAILY_WORLD_KIND: today's server seed, resolved when
 * the run starts). The host sets it while the lobby is forming (`setWorld`).
 */
export type LobbyWorld = typeof ENDLESS_WORLD_KIND | typeof DAILY_WORLD_KIND;
/** Every world a lobby may be set to: the list a client-supplied world kind is checked against (`isLobbyWorld`). */
export const LOBBY_WORLDS: ReadonlyArray<LobbyWorld> = [ENDLESS_WORLD_KIND, DAILY_WORLD_KIND];

/** forming: members join, ready up and leave. countdown: the host started. inRun: the members are in the run. */
export type LobbyPhase = "forming" | "countdown" | "inRun";

/** Preset lobby name ids (no free text). `hostDescent` reads "<Host>'s descent". */
export const LOBBY_NAMES = [
	"hostDescent",
	"chill",
	"pushingDeep",
	"bossPractice",
	"newPlayers",
	"scoreChasing",
	"friendsOnly",
	"quickRun",
] as const;
/**
 * One of the preset name ids in LOBBY_NAMES: what a lobby stores and the wire carries in place of free text. The client
 * turns it into the shown name.
 */
export type LobbyNameId = (typeof LOBBY_NAMES)[number];

/** A new lobby's name. */
export const DEFAULT_LOBBY_NAME: LobbyNameId = "hostDescent";

/**
 * The lobby rules' tunables (see LobbyConfig for each field): up to MAX_PARTY_SIZE members; 4 live in-server invites
 * per sender and 20 live platform invites per sender, each lasting 900 s (15 minutes, so an invite sent to a player
 * in a run can still be answered when the run ends, docs/INVITES.md ID9); a 60 s kick
 * cooldown; a 3 s start countdown; a new lobby is open and set to the endless descent.
 */
export const LOBBY: LobbyConfig = table.freeze({
	maxSize: MAX_PARTY_SIZE,
	maxInvitesPerMember: 4,
	inviteTimeoutSeconds: 900,
	maxPlatformInvitesPerMember: 20,
	platformInviteTimeoutSeconds: 900,
	kickCooldownSeconds: 60,
	countdownSeconds: 3,
	defaultVisibility: "open" as LobbyVisibility,
	defaultWorld: ENDLESS_WORLD_KIND as LobbyWorld,
	maxIdChars: 64,
});

/** LobbyService's pacing (server). */
export interface LobbyServiceConfig {
	/** `Lobbies.tick` cadence: countdowns end and invites expire within this of their time. */
	readonly tickSeconds: number;
	/** `lobbyList` pushes are coalesced: at most one round every this long (~2 per second) while lobbies change. */
	readonly listPushSeconds: number;
	/**
	 * A solo lobby run: after `lobbyRunStart` the client must start its ranked run (`startRun`) within this long, or
	 * the lobby goes back to `forming` (runTracker.ts).
	 */
	readonly soloStartTimeoutSeconds: number;
}

/**
 * LobbyService's pacing (see LobbyServiceConfig): the lobbies tick every 0.25 s, the browse list is pushed at most
 * every 0.5 s, and a solo lobby run must be started by the client within 30 s.
 */
export const LOBBY_SERVICE: LobbyServiceConfig = table.freeze({
	tickSeconds: 0.25,
	listPushSeconds: 0.5,
	soloStartTimeoutSeconds: 30,
});

/** Per player: every lobby request except invites and list requests (sliding window; over it: `rateLimited`). */
export const LOBBY_REQUEST_RATE = table.freeze({ count: 20, windowSeconds: 10 });
/** Per player: `lobbyInvite` calls (a budget of its own: invites reach other players). */
export const LOBBY_INVITE_RATE = table.freeze({ count: 10, windowSeconds: 60 });
/** Per player: `lobbyRequestList` calls (extra calls are dropped quietly: the list is pushed anyway). */
export const LOBBY_LIST_REQUEST_RATE = table.freeze({ count: 10, windowSeconds: 10 });

/** FriendCache tunables (friendCache.ts). */
export interface FriendCacheConfig {
	/** A known answer is fetched again (in the background; the old answer is served meanwhile) after this long. */
	readonly refreshSeconds: number;
	/** A failed fetch (the web call errored) counts as "not friends" and is retried after this long. */
	readonly retrySeconds: number;
	/** Fetches in flight at once (Player:IsFriendsWith is a web call). */
	readonly maxConcurrentFetches: number;
}

/**
 * The friend cache's tunables (see FriendCacheConfig): a known answer is refreshed after 300 s, a failed fetch retried
 * after 30 s, at most 4 fetches at once.
 */
export const FRIEND_CACHE: FriendCacheConfig = table.freeze({
	refreshSeconds: 300,
	retrySeconds: 30,
	maxConcurrentFetches: 4,
});

/** The UserId wire rule lives in shared/run (run sessions check party members with it too). */
export { MAX_USER_ID_MAGNITUDE, isWireUserId } from "shared/run";

/**
 * True when `v` is one of the preset lobby name ids (LOBBY_NAMES). Guards a client-supplied name: anything else is
 * refused as `badName`.
 */
export function isLobbyNameId(v: unknown): v is LobbyNameId {
	if (!typeIs(v, "string")) return false;
	for (const id of LOBBY_NAMES) if (id === v) return true;
	return false;
}

/**
 * True when `v` is a lobby visibility (LOBBY_VISIBILITIES). Guards a client-supplied value: anything else is refused as
 * a bad request.
 */
export function isLobbyVisibility(v: unknown): v is LobbyVisibility {
	if (!typeIs(v, "string")) return false;
	for (const vis of LOBBY_VISIBILITIES) if (vis === v) return true;
	return false;
}

/**
 * True when `v` is a world a lobby may run in (LOBBY_WORLDS: endless or the Daily). Guards a client-supplied world
 * kind: anything else is refused as a bad request.
 */
export function isLobbyWorld(v: unknown): v is LobbyWorld {
	if (!typeIs(v, "string")) return false;
	for (const w of LOBBY_WORLDS) if (w === v) return true;
	return false;
}
