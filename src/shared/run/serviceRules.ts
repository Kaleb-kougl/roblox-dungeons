/**
 * Pure rules of the run services (server/services RunValidationService and RunSessionService) that decide something:
 * which limits a Studio session validates under, the verdict of a submission that was never replayed, and what one
 * recipient's copy of a run's verdict carries. Moved out of the services so they run headlessly (docs/SERVER_CENSUS.md);
 * the services keep the engine reads (RunService, Workspace attributes) and the remotes.
 *
 * @module
 */
import type { DailyRunResult } from "shared/daily";
import type { RunFinishVerdict, RunVerdict } from "shared/network";
import type { RunRecordsResult } from "shared/records";
import type { SilverGrantBreakdown } from "shared/wallet";
import { LIVE_RUN_LIMITS, type RunLimits, type RunWorld } from "./limits";

/** The worlds Studio's run-world attribute (RunValidationService RUN_WORLD_ATTRIBUTE) may select. */
export const STUDIO_RUN_WORLDS: ReadonlyArray<RunWorld> = ["game", "endless", "dungeonNoEncounter", "greybox"];

/**
 * The limits a STUDIO session validates under: LIVE_RUN_LIMITS, relaxed by the two Workspace attributes as read
 * (`allowDebugRuns` exactly `true`: debug input bits and boss-door starts; `world` one of STUDIO_RUN_WORLDS: that
 * world). Anything else changes nothing. A live server never calls this: it uses LIVE_RUN_LIMITS whatever the
 * attributes say (RunValidationService.limits).
 */
export function studioRunLimits(allowDebugRuns: unknown, world: unknown): RunLimits {
	let limits: RunLimits = LIVE_RUN_LIMITS;
	if (allowDebugRuns === true) {
		limits = { ...limits, allowDebugInput: true, allowBossDoorSpawn: true };
	}
	if (typeIs(world, "string") && STUDIO_RUN_WORLDS.includes(world as RunWorld)) {
		limits = { ...limits, world: world as RunWorld };
	}
	return limits;
}

/**
 * The verdict of a `submitRun` the server did not replay (`busy`: the player's earlier runs are still being checked;
 * `rate_limited`: over RUN_SUBMIT_RATE): refused, no server hash, an empty summary, the claimed hash echoed.
 */
export function gateVerdict(claimedHash: string, code: "rate_limited" | "busy", reason: string): RunVerdict {
	return {
		ok: false,
		claimedHash,
		code,
		reason,
		serverHash: "",
		summary: { ticks: 0, kills: 0, bossDefeated: false, died: false },
	};
}

/**
 * `verdict` with one recipient's personal records result, daily board result and predicted Silver grant (a copy; the
 * verdict itself when there is none of them).
 */
export function forRecipient(
	verdict: RunFinishVerdict,
	records: RunRecordsResult | undefined,
	daily: DailyRunResult | undefined,
	silver: SilverGrantBreakdown | undefined,
): RunFinishVerdict {
	if (records === undefined && daily === undefined && silver === undefined) return verdict;
	const out: RunFinishVerdict = { ...verdict };
	if (records !== undefined) out.records = records;
	if (daily !== undefined) out.daily = daily;
	if (silver !== undefined) out.silver = silver;
	return out;
}

/**
 * Why `continueRun` was refused (docs/CONTINUE.md CN6): `rate_limited`; `bad_request` (not a request); `unknown_run` (no
 * open session of that id for the player); `not_solo` (a party run); `no_continues` (the run's world has none); `maxed`
 * (the run was handed its maximum already); `busy` (an earlier request of this run is still in its transaction);
 * `none_saved` (the wallet holds no saved continue); `failed` (the wallet transaction failed or the run ended while it
 * ran: nothing was taken, or it was given back).
 */
export type ContinueRefusalCode =
	| "rate_limited"
	| "bad_request"
	| "unknown_run"
	| "not_solo"
	| "no_continues"
	| "maxed"
	| "busy"
	| "none_saved"
	| "failed";

/** What `continueRequestProblem` reads of the player's open session (undefined fields: no such session). */
export interface ContinueRequestState {
	/** The run id the client named. */
	readonly requestedRunId: string;
	/** The player's open session's run id (undefined: none). */
	readonly openRunId: string | undefined;
	/** That session's member count. */
	readonly members: number;
	/** That session's validator still takes segments. */
	readonly open: boolean;
	/** SimConfig.continues.max of its setup (undefined: the world has no continues). */
	readonly max: number | undefined;
	/** Continues the server handed out for it so far. */
	readonly granted: number;
	/** A request of this run is in its wallet transaction. */
	readonly busy: boolean;
}

/**
 * The pure half of `continueRun` (docs/CONTINUE.md CN6): why the request is refused before any wallet transaction, or
 * undefined when the server may take a saved continue for the run.
 */
export function continueRequestProblem(s: Readonly<ContinueRequestState>): ContinueRefusalCode | undefined {
	if (s.requestedRunId === "") return "bad_request";
	if (s.openRunId === undefined || s.openRunId !== s.requestedRunId || !s.open) return "unknown_run";
	if (s.members !== 1) return "not_solo";
	if (s.max === undefined) return "no_continues";
	if (s.granted >= s.max) return "maxed";
	if (s.busy) return "busy";
	return undefined;
}

/**
 * The use keys of the continues a concluded run was handed and never used (docs/CONTINUE.md CND5): the server gives
 * each back to the wallet. `keys` are in the order they were handed out; the first `used` were used.
 */
export function unusedContinueKeys(keys: ReadonlyArray<string>, used: number): string[] {
	const out: string[] = [];
	for (let i = math.max(0, used); i < keys.size(); i++) out.push(keys[i]);
	return out;
}
