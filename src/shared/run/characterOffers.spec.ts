// docs/ARCHER.md AR2: over 2,000 simulated builds runs per character (shared/run/testing buildOffers.ts, the real
// drawCardOffers / drawLegendaryOffers with the character's boon mask, to floor 21: drafts, boss double drafts and a
// Greed deal per checkpoint), a Knight is never dealt Piercing Arrows, Ballista or their duos, an Archer never Riposte
// or its duos, a Mage (docs/MAGE.md MG1: the wand) never the bow's; both weapons (no mask) deal every boon. docs/MAGE.md
// MG4: the guard-side items that ride the Mage's Nova ARE dealt to her (Riposte and its duos Thunder Guard, Stillwater
// and Rebuke in the drafts; Mirror Cloak on the first pedestal of 2,000 runs, as to the Knight, never to the Archer).
// Printed: the per-character New-card offer counts.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	BOONS,
	BOON_COUNT,
	Boon,
	DUOS,
	DUO_COUNT,
	Duo,
	RELIC_COUNT,
	RELICS,
	Relic,
	createRunState,
	createSimState,
	eligibleBoonMask,
	rngInt,
	unownedRelics,
} from "shared/sim";
import { characterLoadout, type CharacterId } from "shared/characters";
import { simulateOffers, type OfferCheckpoint } from "shared/run/testing";

const RUNS = 2000;
const CHECKPOINTS = [11, 21];

const NEVER: { readonly [K in CharacterId]: { boons: number[]; duos: number[] } } = {
	knight: {
		boons: [Boon.PIERCING_ARROWS, Boon.BALLISTA],
		duos: [Duo.FIRE_ARROWS, Duo.CONDUCTOR, Duo.SKEWER, Duo.DRAGON_BOLT],
	},
	archer: { boons: [Boon.RIPOSTE], duos: [Duo.THUNDER_GUARD, Duo.STILLWATER, Duo.REBUKE] },
	mage: {
		boons: [Boon.PIERCING_ARROWS, Boon.BALLISTA],
		duos: [Duo.FIRE_ARROWS, Duo.CONDUCTOR, Duo.SKEWER, Duo.DRAGON_BOLT],
	},
};

/** docs/MAGE.md MG4: the duos each character must be dealt (the guard-side items for the Knight and the Mage). */
const DEALT_DUOS: { readonly [K in CharacterId]: number[] } = {
	knight: [Duo.THUNDER_GUARD, Duo.STILLWATER, Duo.REBUKE],
	archer: [],
	mage: [Duo.THUNDER_GUARD, Duo.STILLWATER, Duo.REBUKE],
};

function maskOf(id: CharacterId): boolean[] {
	return eligibleBoonMask(createSimState(1, 0, 0, { loadout: characterLoadout(id) }), 0, []);
}

function last(checkpoints: ReadonlyArray<OfferCheckpoint>): OfferCheckpoint {
	return checkpoints[checkpoints.size() - 1];
}

describe(`character offers: ${RUNS} simulated builds runs per character (to floor 21)`, () => {
	for (const id of ["knight", "archer", "mage"] as const) {
		it(`${id}: never dealt its other weapon's boons or their duos; every other boon is dealt`, () => {
			for (const policy of ["greedy", "random"] as const) {
				const st = simulateOffers(policy, RUNS, CHECKPOINTS, undefined, maskOf(id));
				const t = last(st.checkpoints);
				expect(t.runs).toBe(RUNS);
				for (let b = 0; b < BOON_COUNT; b++) {
					const never = NEVER[id].boons.includes(b);
					expect([policy, BOONS[b].id, t.boonDealt[b] === 0]).toEqual([policy, BOONS[b].id, never]);
					if (never) expect([BOONS[b].id, t.ownedBoon[b]]).toEqual([BOONS[b].id, 0]);
				}
				for (let d = 0; d < DUO_COUNT; d++) {
					if (NEVER[id].duos.includes(d)) expect([DUOS[d].id, t.duoDealt[d]]).toEqual([DUOS[d].id, 0]);
					if (DEALT_DUOS[id].includes(d)) expect([DUOS[d].id, t.duoDealt[d] > 0]).toEqual([DUOS[d].id, true]);
				}
				const offered = BOONS.map((def, b) => `${def.id.sub(6)} ${t.draftsOfferingBoon[b]}`).join(", ");
				print(`[character offers] ${id} ${policy}, New cards dealt by floor 21: ${offered}`);
			}
		});
	}

	it("relics: Mirror Cloak is on the first pedestal of some of 2,000 runs for the Knight and the Mage, never the Archer", () => {
		for (const id of ["knight", "archer", "mage"] as const) {
			const dealt: number[] = [];
			for (let r = 0; r < RELIC_COUNT; r++) dealt.push(0);
			for (let seed = 1; seed <= RUNS; seed++) {
				// The pedestal's draw (progression.ts stepRun 4): one rngInt over the player's unowned eligible relics.
				const s = createSimState(seed, 0, 0, { loadout: characterLoadout(id) });
				s.run = createRunState(undefined, 1);
				const pool = unownedRelics(s, 0);
				dealt[pool[rngInt(s, 0, pool.size() - 1)]]++;
			}
			print(
				`[character offers] ${id} first relic: ${RELICS.map((def, r) => `${def.id} ${dealt[r]}`).join(", ")}`,
			);
			expect([id, dealt[Relic.MIRROR_CLOAK] > 0]).toEqual([id, id !== "archer"]);
			for (let r = 0; r < RELIC_COUNT; r++)
				if (r !== Relic.MIRROR_CLOAK)
					expect([id, RELICS[r].id, dealt[r] > 0]).toEqual([id, RELICS[r].id, true]);
		}
	});

	it("both weapons (no mask): every boon is dealt", () => {
		const t = last(simulateOffers("random", RUNS, CHECKPOINTS).checkpoints);
		for (let b = 0; b < BOON_COUNT; b++) expect([BOONS[b].id, t.boonDealt[b] > 0]).toEqual([BOONS[b].id, true]);
	});
});
