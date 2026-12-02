/**
 * The continue offer's funnel telemetry (docs/CONTINUE.md CN9). Pure.
 *
 * The client reports its steps on the remote `continueReport` (ContinueOfferReport); the server re-reads each with
 * `readContinueOfferReport`, rate limits it (SILVER_SHOP.reportRate) and logs `continueOfferReportEvent`. It is
 * analytics only: nothing saves, takes or returns a continue from it. The server logs `granted` itself, from the
 * receipt (`continueGrantedEvent`).
 *
 * Event `ContinueOffer` (WALLET_ANALYTICS_EVENT.continueOffer):
 *   field01  the step: shown / prompted / cancelled / bought / usedSaved / resumed / declined / restarted / saved /
 *            refused, and the ad's adShown / adPressed / adCompleted / adFailed (client; docs/REWARDED_ADS.md RV7);
 *            granted (server: a purchase's receipt), grantedAd (server: an ad reward's receipt)
 *   field02  the stat the offer showed: chasing / reach / passed / first / none (absent on `granted` / `grantedAd`)
 *   field03  the score as a share of the best, in tens: p0 .. p90, p100 (at or past the best), none (no best yet)
 *            (absent on `granted`)
 *   value    seconds the offer had been open at that step (0.1 s); `granted`: 1
 *
 * @module
 */
import type { AnalyticsEventSpec } from "shared/run";
import { SILVER_SHOP } from "./config";
import { WALLET_ANALYTICS_EVENT } from "./analytics";

/**
 * Which stat the continue offer showed: `chasing` (below the best), `reach` (within reach of it), `passed` (already
 * past it), `first` (no best yet) or `none` (an ad-only offer whose best is not known: no stat row at all,
 * docs/REWARDED_ADS.md).
 */
export type ContinueStatKind = "chasing" | "reach" | "passed" | "first" | "none";

/** Every stat kind (the report reader's list and field02's values). */
export const CONTINUE_STAT_KINDS: ReadonlyArray<ContinueStatKind> = ["chasing", "reach", "passed", "first", "none"];

/** The steps the client reports. */
export type ContinueClientStep =
	| "shown"
	| "prompted"
	| "cancelled"
	| "bought"
	| "usedSaved"
	| "resumed"
	| "declined"
	| "restarted"
	| "saved"
	| "refused"
	| "adShown"
	| "adPressed"
	| "adCompleted"
	| "adFailed";

/** Every step a client report may carry (`granted` is the server's own). */
export const CONTINUE_CLIENT_STEPS: ReadonlyArray<ContinueClientStep> = [
	"shown",
	"prompted",
	"cancelled",
	"bought",
	"usedSaved",
	"resumed",
	"declined",
	"restarted",
	"saved",
	"refused",
	"adShown",
	"adPressed",
	"adCompleted",
	"adFailed",
];

/** The step the server logs from a continue receipt that was a purchase. */
export const CONTINUE_GRANTED_STEP = "granted";

/** The step the server logs from a continue receipt that was an ad's reward (docs/REWARDED_ADS.md RV7). */
export const CONTINUE_GRANTED_AD_STEP = "grantedAd";

/** Every field01 value of `ContinueOffer`. */
export const CONTINUE_STEPS: ReadonlyArray<string> = [
	...CONTINUE_CLIENT_STEPS,
	CONTINUE_GRANTED_STEP,
	CONTINUE_GRANTED_AD_STEP,
];

/** field03's label for "no best yet". */
export const CONTINUE_NO_PERCENT = "none";

const PERCENT_STEP = 10;
const PERCENT_TOP = 100;

/** field03 of a score at `percent` of the best (undefined: no best): `p0` .. `p90` in tens, `p100` at or past it. */
export function continuePercentBucket(percent: number | undefined): string {
	if (percent === undefined || percent !== percent) return CONTINUE_NO_PERCENT;
	const p = math.clamp(math.floor(percent / PERCENT_STEP) * PERCENT_STEP, 0, PERCENT_TOP);
	return `p${p}`;
}

/** Every field03 value, in order. */
export function continuePercentBuckets(): string[] {
	const out: string[] = [];
	for (let p = 0; p <= PERCENT_TOP; p += PERCENT_STEP) out.push(`p${p}`);
	out.push(CONTINUE_NO_PERCENT);
	return out;
}

/** The `continueReport` payload (client -> server). */
export interface ContinueOfferReport {
	step: ContinueClientStep;
	stat: ContinueStatKind;
	/** The score as a percent of the best (absent: no best yet). */
	percent?: number;
	/** Seconds the offer had been open at this step. */
	seconds: number;
}

function isFinite(v: unknown): v is number {
	return typeIs(v, "number") && v === v && v !== math.huge && v !== -math.huge;
}

/** The report re-read on the server (undefined: refused whole). Seconds are clamped and rounded. */
export function readContinueOfferReport(v: unknown): ContinueOfferReport | undefined {
	if (!typeIs(v, "table")) return undefined;
	const t = v as Record<string, unknown>;
	const step = t.step;
	const stat = t.stat;
	if (!typeIs(step, "string") || !CONTINUE_CLIENT_STEPS.includes(step as ContinueClientStep)) return undefined;
	if (!typeIs(stat, "string") || !CONTINUE_STAT_KINDS.includes(stat as ContinueStatKind)) return undefined;
	const s = t.seconds;
	if (!isFinite(s) || s < 0) return undefined;
	const unit = SILVER_SHOP.reportSecondsStep;
	const out: ContinueOfferReport = {
		step: step as ContinueClientStep,
		stat: stat as ContinueStatKind,
		seconds: math.floor(math.min(s, SILVER_SHOP.maxReportSeconds) / unit + 0.5) * unit,
	};
	const p = t.percent;
	if (p !== undefined) {
		if (!isFinite(p) || p < 0) return undefined;
		out.percent = p;
	}
	return out;
}

/** The custom event of one client report (already re-read). */
export function continueOfferReportEvent(r: Readonly<ContinueOfferReport>): AnalyticsEventSpec {
	return {
		kind: "custom",
		name: WALLET_ANALYTICS_EVENT.continueOffer,
		value: r.seconds,
		fields: { field01: r.step, field02: r.stat, field03: continuePercentBucket(r.percent) },
	};
}

/** The server's event of one continue receipt: `granted` for a purchase, `grantedAd` for an ad's reward. */
export function continueGrantedEvent(channel?: "ad"): AnalyticsEventSpec {
	return {
		kind: "custom",
		name: WALLET_ANALYTICS_EVENT.continueOffer,
		value: 1,
		fields: { field01: channel === "ad" ? CONTINUE_GRANTED_AD_STEP : CONTINUE_GRANTED_STEP },
	};
}

/** ContinueOffer's field value sets (the analytics catalogue counts them). */
export function continueOfferFieldValues(): {
	readonly steps: ReadonlyArray<string>;
	readonly stats: ReadonlyArray<string>;
	readonly percents: ReadonlyArray<string>;
} {
	return { steps: CONTINUE_STEPS, stats: CONTINUE_STAT_KINDS, percents: continuePercentBuckets() };
}
