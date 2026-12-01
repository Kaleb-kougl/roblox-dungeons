// docs/MAGE.md MG12: endless survival per character (shared/run/testing survivalBot.ts, AR13's census: an honest solo
// descent, every room with planned spawns fought, the boss fought without debug hits, greedy drafts) for the Knight, the
// Archer, the Mage (the fighter's `mage` mode: kites, FIRE held, the Nova on a volley or a body, the volley roll) and
// the old two-weapon player, the same run seeds for each, until death or floor 20. The Mage's runs are also read by
// mageTune.ts's MageProbe (missiles, the Nova) on real floors. OPT-IN CENSUS: without the runner's `--census` flag
// (npm run test:only -- --census run/mage.survival) it runs a smoke sample (2 seeds to floor 3); with it, CENSUS_SEEDS.
// Printed: the tables in the doc. Loose bounds only: every run ends (dies or reaches the cap).
import { describe, expect, it } from "@rbxts/jest-globals";
import { SIM_HZ, simWorldConfig } from "shared/sim";
import { buildEndlessRunConfig } from "shared/run";
import {
	MageProbe,
	SURVIVAL_BANDS,
	censusRequested,
	formatMissiles,
	missilesHeader,
	summarizeSurvival,
	survivalRun,
	type SurvivalRun,
	type TuneCharacter,
} from "shared/run/testing";

const FULL = censusRequested();
const CENSUS_SEEDS = 12;
const SEEDS: number[] = [];
for (let k = 1; k <= (FULL ? CENSUS_SEEDS : 2); k++) SEEDS.push(k);
const MAX_FLOOR = FULL ? 20 : 3;

const f1 = (x: number) => string.format("%.1f", x);
const f2 = (x: number) => string.format("%.2f", x);

describe(`MG12 endless survival per character (${
	FULL ? "census" : "smoke"
}: seeds 1-${SEEDS.size()}, to floor ${MAX_FLOOR})`, () => {
	for (const who of ["knight", "archer", "mage", "both"] as ReadonlyArray<TuneCharacter>) {
		it(`${who} (printed)`, () => {
			const t0 = os.clock();
			const runs: SurvivalRun[] = [];
			const probe = new MageProbe();
			for (const seed of SEEDS) {
				// The Mage's runs: survivalRun's own default setup, built here so the probe can read each floor's walls.
				const setup = who === "mage" ? buildEndlessRunConfig(seed, 1, { characters: [who] }) : undefined;
				if (setup !== undefined) probe.blocker = (s) => simWorldConfig(s, setup.config).isBulletBlocked;
				const r = survivalRun(seed, who, {
					maxFloor: MAX_FLOOR,
					setup,
					onStep: who === "mage" ? (s) => probe.observe(s) : undefined,
				});
				runs.push(r);
				print(
					`[mage survival] ${who} seed ${seed}: floor ${r.floorReached}${
						r.died ? ` (died in ${r.deathIn})` : ""
					}, rooms ${r.rooms.size()}, bosses ${r.bosses
						.filter((b) => b.killed)
						.size()} / ${r.bosses.size()}, ` +
						`stuck ${r.stuck}, boons ${r.boons}, duos ${r.duos}, ${f1(r.ticks / SIM_HZ)} s sim`,
				);
				expect(r.died || r.floorReached === MAX_FLOOR + 1).toBe(true);
			}
			const sum = summarizeSurvival(who, runs, MAX_FLOOR);
			const alive = [2, 5, 6, 10, 11, 15, 16, 20, 21]
				.filter((f) => f <= MAX_FLOOR + 1)
				.map((f) => `f${f} ${sum.aliveAt[f]}`)
				.join(", ");
			print(
				`[mage survival] ${who}: runs ${sum.runs}, floor reached mean ${f1(sum.meanFloor)} / median ${f1(
					sum.medianFloor,
				)}, deaths ${sum.deaths} (room ${sum.deathsIn.room}, boss ${sum.deathsIn.boss}, travel ${
					sum.deathsIn.travel
				}); alive entering ${alive}`,
			);
			const bands = SURVIVAL_BANDS.map(
				([a, b], i) =>
					`f${a}-${b}: ${sum.bandRooms[i]} rooms, hits / room ${
						sum.bandRooms[i] > 0 ? f2(sum.bandHits[i] / sum.bandRooms[i]) : "-"
					}, s / room ${sum.bandRooms[i] > 0 ? f1(sum.bandSeconds[i] / sum.bandRooms[i]) : "-"}, cleared ${
						sum.bandCleared[i]
					}`,
			).join("; ");
			print(`[mage survival] ${who} rooms: ${bands}`);
			let novas = 0;
			for (const r of runs) novas += r.mem.novas;
			print(
				`[mage survival] ${who} bosses: ${sum.bossKills} / ${sum.bossFights} killed, hits / fight ${
					sum.bossFights > 0 ? f1(sum.bossHits / sum.bossFights) : "-"
				}, s / fight ${sum.bossFights > 0 ? f1(sum.bossSeconds / sum.bossFights) : "-"}; rolls ${
					sum.rolls
				}, guards ${sum.guards}, novas ${novas}, heavy arrows ${sum.heavies}, stuck floors ${sum.stuck}; ${f1(
					sum.ticks / SIM_HZ,
				)} s sim in ${f1(os.clock() - t0)} s`,
			);
			if (who === "mage") {
				const t = probe.tally;
				print(`[mage survival] mage on real floors: ${missilesHeader()}`);
				print(`[mage survival] mage on real floors: ${formatMissiles(t)}`);
				print(
					`[mage survival] mage blocked missiles (${t.missilesBlocked}): on a wall tile fired into it at hand ${t.wallAtLaunch}, no enemy left in range ${t.wallLostTarget}, steering at an enemy out of sight ${t.wallTargetHidden} / in sight ${t.wallInFlight}; on a piece ${t.missilesOnPieces}; on a Shieldwall's shield ${t.missilesOnShields}; the rest none of these`,
				);
				print(
					`[mage survival] mage Novas: ${t.novas} cast, erased / cast ${
						t.novas > 0 ? f2(t.novaErased / t.novas) : "-"
					} (max ${t.novaErasedMax}), empty ${t.novasEmpty}, > cap ${t.novasOverCap}; parries / min ${f1(
						(60 * t.parries * SIM_HZ) / math.max(1, t.ticks),
					)}`,
				);
			}
			expect(sum.runs).toBe(SEEDS.size());
		});
	}
});
