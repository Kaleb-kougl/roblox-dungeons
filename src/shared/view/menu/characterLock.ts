/**
 * The Archer unlock on the client (docs/SILVER.md SV18, "The Archer unlock"), pure: the character screen's card states,
 * which cards it offers, whether Confirm may start a pick, and the one-time card for accounts that played before the
 * update (OC12). The server decides (startRun and the lobby Ready check ownership against the wallet); these only keep
 * the client from offering what the server would refuse. Headlessly tested (characterLock.spec.ts).
 *
 *   card state   open (the Knight, or owned) / locked: its unlock's price, the balance, buyable now or `Need N more` /
 *                unavailable (the wallet not loaded this session: only the Knight is offered, `Characters unavailable`)
 *   top-up       a locked card `Need N more` with the shop on also offers a Silver top-up (docs/SILVER_TOPUP.md:
 *                `Get N Silver`, a plain press; never a buy), on every opening of the screen but the tutorial outro
 *                (characterTopUpShown, OC2b)
 *   welcome      the returning-player card shows once (DisplaySettings.silverNoticeSeen), only with a loaded wallet that
 *                has never earned (no run of this account paid yet) and personal records that predate it (the server
 *                writes records only from accepted endless runs, and every such run since the update also pays, so
 *                records with an empty wallet mean runs from before the update); a new account has no records
 *
 * @module
 */
import { DEFAULT_CHARACTER, SHOWN_CHARACTERS, type CharacterId } from "shared/characters";
import type { RecordsStatus } from "shared/records";
import { SILVER_PACKS, characterUnlock, itemPrice, type SilverPack, type WalletStatus } from "shared/wallet";
import { statusBalance, statusOwns, walletShown } from "shared/view/silver";
import type { CharacterScreenOrigin } from "./character";
import { topUpOffer, type SilverTopUpOffer } from "./silverShop";

/**
 * A character card's lock on the character screen: `open` (the Knight, or an owned character), `locked` with the
 * unlock's price and how much Silver is still missing, or `unavailable` when the wallet did not load this session and
 * only the Knight is offered. Prices and `need` are in Silver.
 */
export type CharacterLockState =
	| { readonly kind: "open" }
	| {
			readonly kind: "locked";
			/** The unlock's catalogue id (what the hold buys). */
			readonly itemId: string;
			readonly price: number;
			/** The balance covers the price: the card's button buys it in place. */
			readonly canBuy: boolean;
			/** Silver still needed (0 when canBuy). */
			readonly need: number;
			/**
			 * The Silver top-up under `Need N more` (docs/SILVER_TOPUP.md; `from` characterCard, level 1): only with
			 * `need` above 0 and the shop on.
			 */
			readonly topUp?: SilverTopUpOffer;
	  }
	| { readonly kind: "unavailable" };

/**
 * Character `id`'s card on the character screen for `status`. `shopOn` (topUpShopOn, and characterTopUpShown for the
 * screen's origin) gives a locked card that is short its Silver top-up; off (the default), the card is exactly as
 * before the top-up. `packs`: the packs the top-up may offer (topUpOffer).
 */
export function characterLockState(
	id: CharacterId,
	status: Readonly<WalletStatus> | undefined,
	shopOn = false,
	packs: ReadonlyArray<SilverPack> = SILVER_PACKS,
): CharacterLockState {
	if (id === DEFAULT_CHARACTER || statusOwns(status, id)) return { kind: "open" };
	if (walletShown(status) !== "loaded") return { kind: "unavailable" };
	const unlock = characterUnlock(id);
	const price = unlock !== undefined ? itemPrice(unlock.id, 1) : undefined;
	if (unlock === undefined || price === undefined) return { kind: "unavailable" };
	const need = math.max(0, price - statusBalance(status));
	const topUp =
		shopOn && need > 0
			? topUpOffer(need, { itemId: unlock.id, level: 1, from: "characterCard" }, packs)
			: undefined;
	return { kind: "locked", itemId: unlock.id, price, canBuy: need === 0, need, topUp };
}

/**
 * The character screen opened from `origin` may show the Archer card's Silver top-up: every opening but the tutorial
 * outro's `Start my first run` (docs/SILVER_TOPUP.md OC2b, TUD5): Play solo, the Daily, a lobby's Ready, Again at run
 * over, the dev panel.
 */
export function characterTopUpShown(origin: CharacterScreenOrigin): boolean {
	return origin !== "outro";
}

/**
 * The character screen keeps the top-up's room in every card (shared/view/menu characterTopUpHeight;
 * docs/SILVER_TOPUP.md): a card offers a top-up (`locks`, built with the screen's `shopOn`), or `ready`: a top-up's
 * Silver just landed for a card and its `Silver added: hold to buy` shows. CharacterScreen keeps the room for the rest
 * of the visit once it was on, so the cards never shrink under the player's finger; with the shop off or from the
 * tutorial outro the cards are exactly as before.
 */
export function characterTopUpRoom(locks: ReadonlyArray<CharacterLockState>, ready: boolean): boolean {
	return ready || locks.some((l) => l.kind === "locked" && l.topUp !== undefined);
}

/** The characters the screen offers: every one with a loaded wallet; else the Knight alone (`Characters unavailable`). */
export function offeredCharacters(status: Readonly<WalletStatus> | undefined): ReadonlyArray<CharacterId> {
	// docs/MAGE.md MG1: the shown characters (SHOWN_CHARACTERS: not the Mage before MG7).
	if (walletShown(status) === "loaded") return SHOWN_CHARACTERS;
	const out: CharacterId[] = [];
	for (const id of SHOWN_CHARACTERS) if (statusOwns(status, id)) out.push(id);
	return out;
}

/** Confirm may start `id`: the player owns it (the Knight always). */
export function characterPickAllowed(id: CharacterId, status: Readonly<WalletStatus> | undefined): boolean {
	return statusOwns(status, id);
}

/** What the returning-player card reads (see the file comment). */
export interface SilverWelcomeFacts {
	readonly wallet: Readonly<WalletStatus> | undefined;
	readonly records: Readonly<RecordsStatus> | undefined;
	/** DisplaySettings.silverNoticeSeen. */
	readonly seen: boolean;
}

/**
 * The session's decision for the card, made ONCE, at the first moment both join pushes are in (WalletController latches
 * it): undefined while either payload is missing, else silverWelcomeShown's rule without the dismissal. Latched at
 * join, so a new player's first run (its records push racing its first grant) never turns the card on.
 */
export function silverWelcomeDecision(
	wallet: Readonly<WalletStatus> | undefined,
	records: Readonly<RecordsStatus> | undefined,
): boolean | undefined {
	if (wallet === undefined || records === undefined) return undefined;
	return silverWelcomeShown({ wallet, records, seen: false });
}

/** The one-time card shows now (see the file comment). */
export function silverWelcomeShown(f: Readonly<SilverWelcomeFacts>): boolean {
	if (f.seen) return false;
	const w = f.wallet;
	if (w === undefined || !w.loaded || (w.earned ?? 0) > 0) return false;
	const r = f.records;
	if (r === undefined || !r.loaded) return false;
	return r.solo !== undefined || r.coop !== undefined;
}
