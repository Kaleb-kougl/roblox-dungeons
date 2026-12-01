/**
 * 'weapon.wand' (docs/MAGE.md "The wand", "Arcane Nova's rules", MG2 / MG3; a Roblox-port weapon, no web source): the
 * Mage's one weapon. `weapon.wand` sorts after every web id, so it takes index 4 and no existing index moves (MGD2).
 *
 *   FIRE held  an arcane missile every missileTicks (the first on the press tick; Swift Strikes / Frenzy scale it through
 *              the generic trigger's attackTicks), launched along the facing from the muzzle at missileSpeed (with
 *              Flurry, Swift Strikes III, every FLURRY_ARROW_EVERY-th is three: WAND_FLURRY_MISSILES; MG4). It homes
 *              (combat/steer.ts, Soul Swarm's rule: missileTurn a tick toward the nearest living enemy within
 *              missileSeekRange of it) and expires after missileLife; no pierce. On an enemy hit it deals `damage` and
 *              bursts: every OTHER living enemy within splashRadius of the struck one takes splashDamage. A wall, a piece
 *              or a Shieldwall's shield consumes it without a burst. The homing and the burst run in stepCombat's
 *              missile phase (../../missiles.ts), right after the player bullet walk.
 *   ALT press  the Arcane Nova (player-facing name, MGD14; code `nova`), in `step`, before the generic trigger (so it
 *              precedes a missile fired the same tick): first WAND_V_NOVA_CD counts down, then, not rolling, an ALT
 *              press edge with WAND_V_NOVA_CD 0 casts (a press on the tick the countdown reaches 0 casts). The cast is
 *              ONE melee.ts sweepArc around the Mage: the full circle (NOVA_HALF_ANGLE_COS), reach novaRadius,
 *              `record` false (no swing fan, no meleeSwings). It sets WAND_V_NOVA_CD = novaCooldownTicks and
 *              WAND_V_NOVA_TICK = tick + 1 (the view's flash). A cast on cooldown, while rolling or dead does nothing.
 *              What it does (docs/MAGE.md "Arcane Nova's rules"):
 *                actors     every live actor whose body reaches into the ring: a guarding Shieldwall facing the Mage
 *                           has its guard broken and takes nothing (shieldStopsMelee(..., finisher = true), the
 *                           finisher's rule); a lunging Jackal is staggered as by a guard (jackal.ts jackalNovaStop, one
 *                           parry entry); then every one of them (the staggered Jackal too) takes
 *                           playerHitDamage(novaDamage) (Sharpened scales it). Any hit cuts a Mender's channel.
 *                breakables every intact piece in reach takes novaPieceDamage (breaks every barrel and crate: Silver,
 *                           loot, a Goldling's hiding piece, Wrecker's splinters, as any player break); a secret's
 *                           cracked wall in reach opens as SecretHow.NOVA (the finisher flag).
 *                bullets    the guard's erase rules: every enemy bullet whose centre is in reach is erased, goo quietly,
 *                           a STRIKE never, a HOOK as any bullet; each erase is reported through the guard's erase sink
 *                           (ScoreEvents.guardX / guardZ, one guardPlayer each: the parry feed), scores GUARD points
 *                           (scoreGuardCancels) and reaches the tutorial's block hook. With the Mirror Cloak relic each
 *                           erased bullet comes back as a player bullet (sweepArc's reflectSource: WAND_REFLECT_SOURCE,
 *                           never the wand's own, so a reflection is never a missile, docs/MAGE.md review fix 1).
 *                builds     as a guard that starts and ends on the cast tick (docs/MAGE.md MG0 finding 4):
 *                           buildsOnGuardCancels(..., starting = true) (Bastion's brace count, Citadel, Stone Heart),
 *                           buildsOnRiposteGuard (Riposte's count, Rebuke's mark, Thunder Guard, Stillwater) and at
 *                           once buildsOnGuardEnd (the counter-wave); then Full Heart's beam along the facing
 *                           (builds/fullHeart.ts fullHeartBeam: at full hearts, every cast; MG4).
 *              Co-op: the weapons phase binds each player in index order, so a Nova erases only in its caster's reach,
 *              and a bullet two Novas reach the same tick is erased (and counted) by the first.
 *
 * Data, scratch slots and the missile test: ./wandData.ts.
 *
 * @module
 */

import { PLAYER_MUZZLE_OFFSET } from "../../combatData";
import { registerWeapon } from "../registry";
import { WAND_WEAPON_ID } from "../loadout";
import { sweepArc, type ArcActorHit, type ArcEraseSink } from "../melee";
import { altPressed } from "./altButton";
import { shieldStopsMelee } from "../../shield";
import { jackalNovaStop } from "../../actors/archetypes/jackal";
import { scoreGuardCancels } from "../../../score/score";
import { tutorialOnGuardCancels } from "../../../tutorial/tutorial";
import { playerHitDamage, runMods } from "../../../progression/runMods";
import { buildsFlurryArrow, buildsFlurryArrowsFired, buildsOnGuardCancels } from "../../../builds/hooks";
import { buildsOnGuardEnd, buildsOnRiposteGuard } from "../../../builds/riposte";
import { fullHeartBeam } from "../../../builds/fullHeart";
import { FlurryKind, NOVA_HALF_ANGLE_COS } from "../../../builds/effectsData";
import { SecretHow } from "../../../secrets/secretsData";
import type { SimCtx } from "../../ctx";
import type { WeaponSlotState } from "../types";
import {
	WAND_DATA,
	WAND_FLURRY_MISSILES,
	WAND_MISSILE,
	WAND_REFLECT_SOURCE,
	WAND_V_NOVA_CD,
	WAND_V_NOVA_TICK,
	type WandData,
} from "./wandData";

// The Nova's per-actor callback (module level: no closure per cast; see the file comment, "actors").
const hitNova: ArcActorHit = (ctx, actor) => {
	if (shieldStopsMelee(ctx, actor, true)) return;
	jackalNovaStop(ctx, actor);
	ctx.damageActor(actor, playerHitDamage(ctx.state, ctx.playerIndex, WAND_DATA.novaDamage));
};

/**
 * The Nova's erase sink (the guard's, sword.ts): pointed at the scored state's ScoreEvents.guardX / guardZ for the
 * cast's sweep and back at NO_SINK_ROW after it, so it never keeps a state's arrays alive.
 */
const NO_SINK_ROW: number[] = [];
const novaSink: ArcEraseSink = { x: NO_SINK_ROW, z: NO_SINK_ROW };

/** One Arcane Nova by the bound player from the wand in `slot` (file comment, "ALT press"). */
function castNova(ctx: SimCtx, slot: WeaponSlotState): void {
	const p = ctx.player;
	const v = slot.v;
	v[WAND_V_NOVA_CD] = WAND_DATA.novaCooldownTicks;
	v[WAND_V_NOVA_TICK] = ctx.tick + 1;
	const deletedBefore = ctx.events.bulletsDeleted;
	const score = ctx.state.score;
	let sink: ArcEraseSink | undefined;
	if (score !== undefined) {
		novaSink.x = score.events.guardX;
		novaSink.z = score.events.guardZ;
		sink = novaSink;
	}
	sweepArc(
		ctx,
		p.x,
		p.z,
		p.faceX,
		p.faceZ,
		WAND_DATA.novaRadius,
		NOVA_HALF_ANGLE_COS,
		hitNova,
		true,
		false, // no swing fan: the view draws the Nova from WAND_V_NOVA_TICK
		runMods(ctx.state, ctx.playerIndex).mirror ? WAND_REFLECT_SOURCE : undefined, // never a missile's source
		WAND_DATA.novaPieceDamage,
		sink,
		true, // goo erased quietly (the guard's rule)
		true, // a secret's crack in reach opens ...
		SecretHow.NOVA, // ... as the Nova
	);
	// The guard's block: GUARD points and the parry feed per erased bullet; the tutorial's block hook.
	const cancels = ctx.events.bulletsDeleted - deletedBefore;
	// Riposte's duos (docs/BUILDS_V2.md BV6): where the cast's erased positions start in guardX / guardZ. The bullet walk
	// is the sweep's last pass, so they are its last `cancels` entries: a lunging Jackal the actor walk staggered pushed
	// its parry entry before them (docs/MAGE.md "Review fixes (as built)" 2).
	const guardFrom = score !== undefined ? score.events.guardX.size() - cancels : 0;
	if (score !== undefined) {
		novaSink.x = NO_SINK_ROW;
		novaSink.z = NO_SINK_ROW;
		const players = score.events.guardPlayer;
		for (let k = 0; k < cancels; k++) players.push(ctx.playerIndex);
		scoreGuardCancels(ctx.state, cancels);
	}
	if (ctx.state.tutorial !== undefined) tutorialOnGuardCancels(ctx.state, cancels);
	// Builds (opt-in): a guard that starts and ends on this tick (braces, Riposte and its duos, the counter-wave).
	const builds = ctx.state.builds;
	if (builds !== undefined) {
		const braces = builds.events.bracePlayer.size();
		buildsOnGuardCancels(ctx.state, ctx.playerIndex, cancels, true);
		const braced = builds.events.bracePlayer.size() > braces;
		buildsOnRiposteGuard(ctx, cancels, true, guardFrom, braced);
		buildsOnGuardEnd(ctx);
		// Full Heart (docs/MAGE.md MG4): at full hearts the cast also strikes the beam along the facing.
		fullHeartBeam(ctx, p.faceX, p.faceZ);
	}
}

/**
 * The registered `weapon.wand` def. Trigger `hold`: `fire` launches one missile along the facing; `step` counts the
 * Nova's cooldown down and casts it on an ALT press. Never slows the walk (no `moveMultiplier`), never braked (no
 * `spacing`).
 */
export const WAND = registerWeapon<WandData>({
	id: WAND_WEAPON_ID,
	data: WAND_DATA,
	trigger: "hold",
	step(ctx, slot) {
		const v = slot.v;
		if (v[WAND_V_NOVA_CD] > 0) v[WAND_V_NOVA_CD]--;
		if (ctx.player.rollTicks > 0 || v[WAND_V_NOVA_CD] !== 0 || !altPressed(ctx)) return;
		castNova(ctx, slot);
	},
	fire(ctx, slot) {
		const p = ctx.player;
		const fx = p.faceX;
		const fz = p.faceZ;
		// Builds (docs/MAGE.md MG4, opt-in): Flurry makes every 6th missile a triple (the bow's count, `arrows`).
		const flurry = ctx.state.builds !== undefined && buildsFlurryArrow(ctx);
		const spec = flurry ? WAND_FLURRY_MISSILES : WAND_MISSILE;
		const n = ctx.firePlayer(slot, p.x + fx * PLAYER_MUZZLE_OFFSET, p.z + fz * PLAYER_MUZZLE_OFFSET, fx, fz, spec);
		if (flurry) buildsFlurryArrowsFired(ctx, p.x, p.z, n, FlurryKind.MISSILES);
		return true;
	},
});
