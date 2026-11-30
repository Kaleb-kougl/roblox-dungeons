/**
 * The Silver top-up's offer as it stands now (docs/SILVER_TOPUP.md): re-derived from a button's target and the current
 * wallet status, so a press acts on the wallet as it is, not on the render that drew the button
 * (SilverShopController.topUp). Pure: shared by the controller and the specs.
 *
 * @module
 */
import { CHARACTER_IDS } from "shared/characters";
import { ARMORY_CATALOG, characterUnlockId, type SilverPack, type WalletStatus } from "shared/wallet";
import { armoryRow, armoryTopUp, dearestOwnedTier } from "./armory";
import { characterLockState } from "./characterLock";
import { sameTopUpTarget, topUpShopOn, type SilverTopUpOffer, type SilverTopUpTarget } from "./silverShop";

/**
 * The top-up `target` offers now (the shop on, the item still short at the target's level, its pack from `packs`), or
 * undefined: an Armory item (`armoryItem`: its row's armoryTopUp) or a character's unlock (`characterCard`: its lock's
 * topUp). The caller compares it with the pressed offer (same pack and target) and refuses a press that no longer
 * matches.
 */
export function topUpOfferNow(
	status: Readonly<WalletStatus> | undefined,
	target: Readonly<SilverTopUpTarget>,
	packs: ReadonlyArray<SilverPack>,
): SilverTopUpOffer | undefined {
	const shopOn = topUpShopOn(status);
	if (!shopOn) return undefined;
	let offer: SilverTopUpOffer | undefined;
	if (target.from === "armoryItem") {
		const it = ARMORY_CATALOG.find((i) => i.id === target.itemId);
		if (it === undefined) return undefined;
		offer = armoryTopUp(armoryRow(it, status, dearestOwnedTier(status), []), shopOn, packs);
	} else {
		const id = CHARACTER_IDS.find((c) => characterUnlockId(c) === target.itemId);
		if (id === undefined) return undefined;
		const lock = characterLockState(id, status, shopOn, packs);
		offer = lock.kind === "locked" ? lock.topUp : undefined;
	}
	return offer !== undefined && sameTopUpTarget(offer.target, target) ? offer : undefined;
}
