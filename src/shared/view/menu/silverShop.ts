/**
 * The Silver shop's client half, pure (docs/SILVER_SHOP.md SH5 / SH6: Silver for Robux through developer products).
 * client/ui/menu GetSilverPanel draws it, client SilverShopController drives it:
 *
 *   entry       the two entry points, a quiet `+` beside the Silver balance in the Armory's header and on the main menu
 *               (SILVER_SHOP_ENTRY_POINTS, owner OC3); shown only while the wallet is loaded and the server says the
 *               shop is on (silverShopEntryShown). Nothing else opens the panel (SHD5: no prompt in a run, at run
 *               over, on a lock card, ...); scripts/check-silver-shop-entry.test.js holds the importers to the two.
 *   flow        the purchase's pending state (SilverShopFlow): idle -> prompted (Roblox's prompt is up) -> bought
 *               (PromptProductPurchaseFinished said purchased: waiting for the grant) -> settled (the `wallet` push's
 *               `purchase`). PromptProductPurchaseFinished is never a grant (fact 4): it only moves the pending state;
 *               the push settles it, before or after the prompt closed, the panel open or not (a toast then).
 *   cards       one equal card per shown pack (silverShopCards): the Silver, then Roblox's price, `Unavailable`, the
 *               pending `Adding Silver...` or, for a moment, `+450 Silver`. Same size and look for every card: no
 *               ribbon, no "best value", no crossed-out price (SHD5).
 *   layout      the panel's widths, columns and rows (silverShopLayout / silverShopRows), shared with fit.spec.ts.
 *   top-up      docs/SILVER_TOPUP.md: a `Get N Silver` button on an item the player is short for (an Armory item's
 *               detail, the character screen's locked Archer card): the offer (topUpOffer: shared/wallet topUpPack's
 *               pack and the item it buys toward), the packs it may offer here (topUpPacks: the ones with a product
 *               in this universe, or Studio's fake ones), whether the buttons show at all (topUpShopOn), the purchase
 *               (shopTopUp: the same one-at-a-time pending purchase as a card's, with its target), the button
 *               (topUpButton) and the moment its Silver lands for the item on screen (topUpReadyShown). The button
 *               never buys the item (TUD3): the Silver lands, the item's own hold buys it.
 *
 * @module
 */
import type { StringVars } from "shared/theme";
import { SILVER_SHOP_KEYS } from "shared/theme";
import {
	SILVER_PACKS,
	SILVER_PRODUCTS,
	SILVER_SHOP,
	SILVER_SHOP_PANEL_FROMS,
	SILVER_TOPUP,
	shownSilverPacks,
	shownSilverProducts,
	topUpPack,
	type SilverPack,
	type SilverProductTable,
	type SilverPackId,
	type SilverShopFrom,
	type SilverShopPanelFrom,
	type SilverTopUpFrom,
	type SilverTopUpTunables,
	type WalletPurchaseNotice,
	type WalletStatus,
} from "shared/wallet";
import { HUD_VIEW } from "shared/view/hud";
import { MENU_VIEW } from "./config";

/** The panel's tunables (reference px, seconds). */
export const SILVER_SHOP_VIEW = {
	/** Wide (desktop, a landscape phone): two columns of cards. */
	width: 440,
	wideColumns: 2,
	/** Narrow (a portrait phone): one column. */
	narrowWidth: 300,
	narrowColumns: 1,
	/** A card's height; its width fills its column. */
	cardHeight: 76,
	/** The price button's height inside a card. */
	cardButtonHeight: 30,
	/** The footnote's lines (wraps once wide, twice narrow). */
	wideFootnoteLines: 2,
	narrowFootnoteLines: 3,
	/**
	 * The `+` beside a Silver balance: a small square button as tall as the Armory's title line (HUD_VIEW.titleText +
	 * 4), so neither the Armory's header nor the phone main menu's Silver line (MENU_VIEW.smallButton.y) grows.
	 */
	plus: { x: HUD_VIEW.titleText + 4, y: HUD_VIEW.titleText + 4 },
	/** `+450 Silver` stays on its card this long after the grant lands. */
	addedShowSec: 2.5,
	/**
	 * A top-up's grant landing for the item on screen: `Silver added: hold to buy` shows under the item's hold this
	 * long (docs/SILVER_TOPUP.md; *(tune)*), unless the player buys it first or a new purchase starts.
	 */
	topUpReadySec: 10,
	/** A purchase landing with the panel closed: a notice toast (MENU_VIEW notices) this long. */
	toastSec: 4,
	/**
	 * A pending purchase Roblox's prompt never answered (PromptProductPurchaseFinished did not come) is dropped after
	 * this many seconds, so the cards and top-up buttons are not busy for the rest of the session (shopPendingTimeout;
	 * *(tune)*). A grant that still arrives later lands as usual (a toast, or `+N Silver` on its card).
	 */
	promptTimeoutSec: 120,
	/**
	 * A bought purchase whose grant has not been pushed after this many seconds (well past SILVER_SHOP.pendingNoticeSec)
	 * is dropped too, with a `Your Silver is on its way` toast: the receipt still grants it (SHD4) (*(tune)*).
	 */
	boughtTimeoutSec: 60,
	/** Over the menu shell's pointer sink (MENU_VIEW.pointerSinkZIndex) in its Sibling layering. */
	zIndex: MENU_VIEW.pointerSinkZIndex + 1,
	/** The panel's dim over the screen that opened it. */
	dimTransparency: 0.35,
} as const;

/** Where the panel can open from (owner OC3): exactly the two Silver balances. */
export const SILVER_SHOP_ENTRY_POINTS: ReadonlyArray<SilverShopPanelFrom> = SILVER_SHOP_PANEL_FROMS;

/** The `+` beside a Silver balance is shown: a loaded wallet whose server says the shop is on. */
export function silverShopEntryShown(status: Readonly<WalletStatus> | undefined): boolean {
	return status !== undefined && status.loaded && status.shopAvailable === true;
}

/** A pack's Robux price as this client knows it. */
export type SilverShopPrice =
	| { readonly kind: "loading" }
	| { readonly kind: "ready"; readonly robux: number }
	| { readonly kind: "failed" };

/**
 * A pack's price while Roblox has not answered yet: its card shows the loading label and cannot be pressed. Also what a
 * pack missing from the price map reads as.
 */
export const PRICE_LOADING: SilverShopPrice = { kind: "loading" };
/** A pack's price when it could not be read: its card shows `Unavailable` and cannot be pressed. */
export const PRICE_FAILED: SilverShopPrice = { kind: "failed" };

/** A pack's known price of `robux` Robux: its card shows the price and can be pressed. */
export function priceReady(robux: number): SilverShopPrice {
	return { kind: "ready", robux };
}

/** Studio's fake prices (WalletStatus.fakePrices) as a price map, or undefined when there are none. */
export function fakeShopPrices(
	status: Readonly<WalletStatus> | undefined,
): ReadonlyMap<SilverPackId, SilverShopPrice> | undefined {
	const list = status?.fakePrices;
	if (list === undefined || list.size() === 0) return undefined;
	const out = new Map<SilverPackId, SilverShopPrice>();
	for (const e of list) out.set(e.packId, priceReady(e.robux));
	return out;
}

/** A purchase in flight. */
export interface SilverShopPending {
	readonly packId: SilverPackId;
	/** The product prompted (undefined: Studio's fake shop, no product). */
	readonly productId: number | undefined;
	/** "prompted": Roblox's prompt is up; "bought": it said purchased, the grant is on its way. */
	readonly phase: "prompted" | "bought";
	readonly promptedAt: number;
	/** When PromptProductPurchaseFinished said purchased (phase "bought"). */
	readonly boughtAt: number | undefined;
	/**
	 * A top-up's purchase (shopTopUp, docs/SILVER_TOPUP.md): the item its button buys toward, whose button shows the
	 * pending state. Undefined for a Get Silver card's purchase.
	 */
	readonly target?: SilverTopUpTarget;
}

/**
 * A grant shown for a moment: on its card (SILVER_SHOP_VIEW.addedShowSec), or, for a top-up whose item was on screen,
 * as `Silver added: hold to buy` under the item's hold (SILVER_SHOP_VIEW.topUpReadySec, topUpReadyShown).
 */
export interface SilverShopAdded {
	readonly packId: SilverPackId;
	readonly silver: number;
	readonly at: number;
	/** The settled top-up's target (undefined: a Get Silver card's grant). */
	readonly target?: SilverTopUpTarget;
	/**
	 * The card's `+N Silver` moment is over (after SILVER_SHOP_VIEW.addedShowSec: shopAddedStep) while a top-up's
	 * `Silver added: hold to buy` still shows: the card shows its price again.
	 */
	readonly cardDone?: boolean;
}

/** The panel's flow (the store's `silverShop.flow`). Immutable: every step returns a new one. */
export interface SilverShopFlow {
	readonly open: boolean;
	/** The balance that opened it (focus memory and telemetry). */
	readonly from: SilverShopPanelFrom | undefined;
	readonly pending: SilverShopPending | undefined;
	readonly added: SilverShopAdded | undefined;
}

/**
 * The flow at rest: the panel closed, no purchase pending and no grant being shown. The store's `silverShop.flow`
 * starts here.
 */
export const SILVER_SHOP_IDLE: SilverShopFlow = { open: false, from: undefined, pending: undefined, added: undefined };

/** The flow with the panel opened from the balance `from`. A pending purchase and a grant being shown are kept. */
export function shopOpen(f: SilverShopFlow, from: SilverShopPanelFrom): SilverShopFlow {
	return { ...f, open: true, from };
}

/** Closing keeps a pending purchase: its grant still lands (a toast then). */
export function shopClose(f: SilverShopFlow): SilverShopFlow {
	return { ...f, open: false, added: undefined };
}

/** A card pressed: undefined (refused) while another purchase is pending or the panel is closed. */
export function shopPrompt(
	f: SilverShopFlow,
	packId: SilverPackId,
	productId: number | undefined,
	now: number,
): SilverShopFlow | undefined {
	if (!f.open || f.pending !== undefined) return undefined;
	return {
		...f,
		added: undefined,
		pending: { packId, productId, phase: "prompted", promptedAt: now, boughtAt: undefined },
	};
}

/**
 * A top-up button pressed (docs/SILVER_TOPUP.md TUD4: a plain press opens Roblox's prompt): the same pending purchase
 * as a card's, with the item it buys toward. The panel need not be open (the button is on the Armory's detail or the
 * Archer card); undefined (refused) while another purchase is pending. Nothing is ever bought with it (TUD3): its grant
 * only adds Silver.
 */
export function shopTopUp(
	f: SilverShopFlow,
	packId: SilverPackId,
	productId: number | undefined,
	target: SilverTopUpTarget,
	now: number,
): SilverShopFlow | undefined {
	if (f.pending !== undefined) return undefined;
	return {
		...f,
		added: undefined,
		pending: { packId, productId, phase: "prompted", promptedAt: now, boughtAt: undefined, target },
	};
}

/**
 * The funnel's `from` for a report about `f`'s pending purchase (pass the flow BEFORE the step): a top-up's button
 * (its target's `from`: armoryItem / characterCard), else the balance that opened the panel, else `mainMenu`.
 */
export function shopReportFrom(f: SilverShopFlow): SilverShopFrom {
	return f.pending?.target?.from ?? f.from ?? "mainMenu";
}

/** What a step reports (the `silverShopReport` funnel; shared/wallet SilverShopClientStep). */
export interface SilverShopStepReport {
	readonly step: "bought" | "cancelled" | "settled";
	readonly pack: SilverPackId;
	/** settled: seconds from the prompt to the grant's push. */
	readonly seconds?: number;
}

/** PromptProductPurchaseFinished for this player: moves a matching prompted purchase on, or drops it (cancelled). */
export function shopPromptFinished(
	f: SilverShopFlow,
	productId: number | undefined,
	purchased: boolean,
	now: number,
): { readonly flow: SilverShopFlow; readonly report?: SilverShopStepReport } {
	const p = f.pending;
	if (p === undefined || p.phase !== "prompted") return { flow: f };
	if (p.productId !== undefined && productId !== p.productId) return { flow: f };
	if (!purchased) return { flow: { ...f, pending: undefined }, report: { step: "cancelled", pack: p.packId } };
	return {
		flow: { ...f, pending: { ...p, phase: "bought", boughtAt: now } },
		report: { step: "bought", pack: p.packId },
	};
}

/** The pending purchase this grant answers (its product, else its pack). */
function answers(p: SilverShopPending, n: Readonly<WalletPurchaseNotice>): boolean {
	return p.productId !== undefined ? p.productId === n.productId : p.packId === n.packId;
}

/**
 * A `wallet` push carried `purchase`. A matching pending purchase settles (before or after its prompt closed); any
 * grant shows on its card while the panel is open, else as a toast (a grant from an earlier session, or the panel
 * closed while it was on its way).
 *
 * A settling top-up (docs/SILVER_TOPUP.md) whose item is still on screen (`targetShown`: the client says the Armory or
 * the character screen is showing; default false, today's behaviour) shows no toast: its `added` keeps the target, so
 * the item's detail shows `Silver added: hold to buy` (topUpReadyShown). With the screen closed, a toast as today.
 */
export function shopPurchaseArrived(
	f: SilverShopFlow,
	n: Readonly<WalletPurchaseNotice>,
	now: number,
	targetShown = false,
): { readonly flow: SilverShopFlow; readonly report?: SilverShopStepReport; readonly toast: boolean } {
	const p = f.pending;
	const settles = p !== undefined && answers(p, n);
	const pending = settles ? undefined : f.pending;
	const report: SilverShopStepReport | undefined = settles
		? { step: "settled", pack: p!.packId, seconds: math.max(0, now - p!.promptedAt) }
		: undefined;
	const target = settles ? p!.target : undefined;
	if (f.open || (target !== undefined && targetShown)) {
		return {
			flow: { ...f, pending, added: { packId: n.packId, silver: n.silver, at: now, target } },
			report,
			toast: false,
		};
	}
	return { flow: { ...f, pending }, report, toast: true };
}

/** `Your Silver is on its way`: a bought purchase has waited SILVER_SHOP.pendingNoticeSec for its grant. */
export function shopNoticeShown(f: SilverShopFlow, now: number, noticeSec: number): boolean {
	const p = f.pending;
	return p !== undefined && p.phase === "bought" && p.boughtAt !== undefined && now - p.boughtAt >= noticeSec;
}

/**
 * The `added` moment has passed (the card shows its price again): after `showSec`, or `readySec` for a top-up's grant
 * (its `Silver added: hold to buy`).
 */
export function shopAddedExpired(
	f: SilverShopFlow,
	now: number,
	showSec = SILVER_SHOP_VIEW.addedShowSec,
	readySec = SILVER_SHOP_VIEW.topUpReadySec,
): boolean {
	const a = f.added;
	return a !== undefined && now - a.at >= (a.target !== undefined ? readySec : showSec);
}

/**
 * The flow once `added`'s moments pass (SilverShopController steps it per frame), or undefined when nothing changes: a
 * card's grant goes after `showSec`; a top-up's grant goes after `readySec` (its `Silver added: hold to buy`), its
 * card's `+N Silver` already after `showSec` (`cardDone`), so an open panel's card never shows it longer than any
 * other grant.
 */
export function shopAddedStep(
	f: SilverShopFlow,
	now: number,
	showSec = SILVER_SHOP_VIEW.addedShowSec,
	readySec = SILVER_SHOP_VIEW.topUpReadySec,
): SilverShopFlow | undefined {
	const a = f.added;
	if (a === undefined) return undefined;
	if (shopAddedExpired(f, now, showSec, readySec)) return { ...f, added: undefined };
	if (a.target !== undefined && a.cardDone !== true && now - a.at >= showSec)
		return { ...f, added: { ...a, cardDone: true } };
	return undefined;
}

/**
 * A pending purchase that waited too long (SilverShopController steps it per frame): a `prompted` one after
 * `promptSec` (Roblox's prompt never answered), a `bought` one after `boughtSec` (its grant never pushed; `toast`:
 * say `Your Silver is on its way`, the receipt still grants it). The flow without it, or undefined while it may wait.
 * A grant arriving afterwards lands as one with no pending purchase (shopPurchaseArrived).
 */
export function shopPendingTimeout(
	f: SilverShopFlow,
	now: number,
	promptSec = SILVER_SHOP_VIEW.promptTimeoutSec,
	boughtSec = SILVER_SHOP_VIEW.boughtTimeoutSec,
): { readonly flow: SilverShopFlow; readonly toast: boolean } | undefined {
	const p = f.pending;
	if (p === undefined) return undefined;
	if (p.phase === "prompted" && now - p.promptedAt >= promptSec)
		return { flow: { ...f, pending: undefined }, toast: false };
	if (p.phase === "bought" && now - (p.boughtAt ?? p.promptedAt) >= boughtSec)
		return { flow: { ...f, pending: undefined }, toast: true };
	return undefined;
}

/**
 * What a pack's card shows: `loading` or `unavailable` (the price is not known or failed), `ready` (the price,
 * pressable), `busy` (the price, but another pack's purchase is pending), `adding` (this pack's purchase is pending) or
 * `added` (its grant just landed, for a moment).
 */
export type SilverShopCardState = "loading" | "ready" | "unavailable" | "adding" | "added" | "busy";

/** One card as drawn. */
export interface SilverShopCard {
	readonly packId: SilverPackId;
	readonly silver: number;
	readonly state: SilverShopCardState;
	/** The button's text: a string key and its vars. */
	readonly labelKey: string;
	readonly labelVars?: StringVars;
	/** The button presses (Roblox's prompt opens). */
	readonly pressable: boolean;
	/** The price shows Roblox's Robux icon (only on `ready`, and only where the pack has it). */
	readonly robuxIcon: boolean;
}

/** The cards, one per shown pack, all the same size and look (SHD5). */
export function silverShopCards(
	packs: ReadonlyArray<SilverPack>,
	prices: ReadonlyMap<SilverPackId, SilverShopPrice>,
	f: SilverShopFlow,
	now: number,
	hasRobuxIcon: boolean,
	showSec = SILVER_SHOP_VIEW.addedShowSec,
): SilverShopCard[] {
	const out: SilverShopCard[] = [];
	for (const pack of packs) {
		const base = { packId: pack.id, silver: pack.silver };
		const p = f.pending;
		const a = f.added;
		if (p !== undefined && p.packId === pack.id) {
			out.push({
				...base,
				state: "adding",
				labelKey: SILVER_SHOP_KEYS.adding,
				pressable: false,
				robuxIcon: false,
			});
			continue;
		}
		if (a !== undefined && a.cardDone !== true && a.packId === pack.id && now - a.at < showSec) {
			out.push({
				...base,
				state: "added",
				labelKey: SILVER_SHOP_KEYS.added,
				labelVars: { silver: a.silver },
				pressable: false,
				robuxIcon: false,
			});
			continue;
		}
		const price = prices.get(pack.id) ?? PRICE_LOADING;
		if (price.kind === "failed") {
			out.push({
				...base,
				state: "unavailable",
				labelKey: SILVER_SHOP_KEYS.unavailable,
				pressable: false,
				robuxIcon: false,
			});
		} else if (price.kind === "loading") {
			out.push({
				...base,
				state: "loading",
				labelKey: SILVER_SHOP_KEYS.loading,
				pressable: false,
				robuxIcon: false,
			});
		} else {
			const icon = hasRobuxIcon;
			out.push({
				...base,
				state: p !== undefined ? "busy" : "ready",
				labelKey: icon ? SILVER_SHOP_KEYS.priceIcon : SILVER_SHOP_KEYS.price,
				labelVars: { robux: price.robux },
				pressable: p === undefined,
				robuxIcon: icon,
			});
		}
	}
	return out;
}

/** The panel's arrangement: its width, columns and a card's width. */
export interface SilverShopLayout {
	readonly width: number;
	readonly columns: number;
	readonly cardWidth: number;
	readonly footnoteLines: number;
}

/**
 * The panel's arrangement, in reference px: one column of cards on a narrow (portrait phone) screen, two otherwise,
 * each card filling its column inside the panel's padding, and the number of lines the footnote wraps to.
 */
export function silverShopLayout(narrow: boolean): SilverShopLayout {
	const V = SILVER_SHOP_VIEW;
	const width = narrow ? V.narrowWidth : V.width;
	const columns = narrow ? V.narrowColumns : V.wideColumns;
	const inner = width - 4 * HUD_VIEW.pad;
	const cardWidth = math.floor((inner - (columns - 1) * HUD_VIEW.gap) / columns);
	return { width, columns, cardWidth, footnoteLines: narrow ? V.narrowFootnoteLines : V.wideFootnoteLines };
}

/** One line of text as the HUD draws it (size + 4, like Text). */
function line(size: number): number {
	return size + 4;
}

/**
 * The panel's rows top to bottom (reference px, no padding or gaps): the title, the card rows, the footnote, Close.
 * GetSilverPanel draws exactly these; fit.spec.ts measures them.
 */
export function silverShopRows(layout: SilverShopLayout, packCount: number): number[] {
	const rows = [line(HUD_VIEW.titleText)];
	const cardRows = math.ceil(packCount / layout.columns);
	for (let i = 0; i < cardRows; i++) rows.push(SILVER_SHOP_VIEW.cardHeight);
	rows.push(layout.footnoteLines * line(HUD_VIEW.smallText));
	rows.push(MENU_VIEW.smallButton.y);
	return rows;
}

/**
 * What a top-up button buys toward (docs/SILVER_TOPUP.md): the catalogue item, the level a buy would add (its next
 * level: 1 for an unlock or a cosmetic) and where the button is drawn (the funnel's `from`). The pending purchase keeps
 * it, so the button on that item shows the purchase's progress and the grant's moment.
 */
export interface SilverTopUpTarget {
	readonly itemId: string;
	readonly level: number;
	readonly from: SilverTopUpFrom;
}

/** Two targets name the same item at the same level (`from` is telemetry only and not compared). */
export function sameTopUpTarget(
	a: Readonly<SilverTopUpTarget> | undefined,
	b: Readonly<SilverTopUpTarget> | undefined,
): boolean {
	return a !== undefined && b !== undefined && a.itemId === b.itemId && a.level === b.level;
}

/**
 * A top-up offer as the Armory's detail and the Archer card carry it: shared/wallet topUpPack's pack for the item's
 * shortfall (Silver) and the item it buys toward.
 */
export interface SilverTopUpOffer {
	readonly packId: SilverPackId;
	/** The pack's Silver (`Get {silver} Silver`). */
	readonly silver: number;
	/** The pack covers the shortfall: once it lands, the item is affordable. */
	readonly covers: boolean;
	/** Silver left in the wallet after the item is bought (`Covers it, {silver} Silver left over`; 0: `Covers it`). */
	readonly leftover: number;
	/** Silver still missing after the pack (`Still {silver} to go`; 0 when it covers). */
	readonly stillShort: number;
	readonly target: SilverTopUpTarget;
}

/**
 * Top-up buttons show at all: the Silver shop's `+` would show (a loaded wallet whose server says the shop is on:
 * silverShopEntryShown) and the kill switch is on (SILVER_TOPUP.enabled, TUD6). The screens pass it as `shopOn` to
 * armoryDetail, cosmeticDetail and characterLockState (the character screen also needs characterTopUpShown).
 */
export function topUpShopOn(
	status: Readonly<WalletStatus> | undefined,
	tunables: Readonly<SilverTopUpTunables> = SILVER_TOPUP,
): boolean {
	return tunables.enabled && silverShopEntryShown(status);
}

/**
 * The packs a top-up may offer here (topUpOffer's `packs`; the screens pass it to armoryDetail, cosmeticDetail and
 * characterLockState): with Studio's fake prices (KV_FakeShop: WalletStatus.fakePrices) the shown packs that have one,
 * else the shown packs with a developer product in universe `gameId` (shownSilverProducts), so a button never offers a
 * pack that cannot be bought here. Empty: no top-up (topUpOffer finds no pack).
 */
export function topUpPacks(
	status: Readonly<WalletStatus> | undefined,
	gameId: number,
	products: SilverProductTable = SILVER_PRODUCTS,
): SilverPack[] {
	const fake = status?.fakePrices;
	if (fake !== undefined && fake.size() > 0)
		return shownSilverPacks().filter((p) => fake.some((e) => e.packId === p.id));
	return shownSilverProducts(gameId, products).map((e) => e.pack);
}

/**
 * The offer for an item `shortfall` Silver away (topUpPack: the smallest shown pack that covers it, else the largest
 * with what is still short), or undefined for no shortfall or no shown pack. `packs`: the packs this universe sells
 * (default every pack; the client may pass `shownSilverProducts(game.GameId)`'s packs).
 */
export function topUpOffer(
	shortfall: number,
	target: SilverTopUpTarget,
	packs: ReadonlyArray<SilverPack> = SILVER_PACKS,
): SilverTopUpOffer | undefined {
	const t = topUpPack(shortfall, packs);
	if (t === undefined) return undefined;
	return {
		packId: t.pack.id,
		silver: t.pack.silver,
		covers: t.covers,
		leftover: t.leftover,
		stillShort: t.stillShort,
		target,
	};
}

/**
 * What a top-up button shows (docs/SILVER_TOPUP.md): `ready` (the pack and its price, pressable), `loading` / `unavailable`
 * (the price is being read or could not be: `...` / `Unavailable`, never a bigger pack instead, OC5), `busy` (another
 * purchase or an Armory buy is in progress), `adding` (its own purchase is pending: `Adding Silver...`) and `onItsWay`
 * (that purchase has waited SILVER_SHOP.pendingNoticeSec for its grant).
 */
export type SilverTopUpButtonState = "ready" | "loading" | "unavailable" | "busy" | "adding" | "onItsWay";

/** One top-up button as drawn: its text, the price beside it, the line under it and whether it presses. */
export interface SilverTopUpButton {
	readonly state: SilverTopUpButtonState;
	/** The button's text: `Get {silver} Silver`, or `Adding Silver...` while its purchase is pending. */
	readonly labelKey: string;
	readonly labelVars?: StringVars;
	/**
	 * The price beside the text: `{robux}` beside Roblox's Robux icon (`robuxIcon`) or `{robux} Robux` (ready, busy),
	 * `...` (loading), `Unavailable`; undefined while its purchase is pending.
	 */
	readonly priceKey: string | undefined;
	readonly priceVars?: StringVars;
	/** The price is drawn beside Roblox's Robux icon (ready and busy, where the pack has it). */
	readonly robuxIcon: boolean;
	/**
	 * The line under the button: `Covers it, {silver} Silver left over` / `Covers it` / `Still {silver} to go`, or
	 * `Your Silver is on its way` (onItsWay).
	 */
	readonly noteKey: string;
	readonly noteVars?: StringVars;
	/** A press opens Roblox's prompt for the pack (ready only). */
	readonly pressable: boolean;
}

/** The line under a top-up button for `offer`. */
function topUpNote(offer: Readonly<SilverTopUpOffer>): { readonly key: string; readonly vars?: StringVars } {
	if (!offer.covers) return { key: SILVER_SHOP_KEYS.topUpShort, vars: { silver: offer.stillShort } };
	if (offer.leftover > 0) return { key: SILVER_SHOP_KEYS.topUpLeft, vars: { silver: offer.leftover } };
	return { key: SILVER_SHOP_KEYS.topUpExact };
}

/**
 * The top-up button of `offer` (ArmoryDetail.topUp, CosmeticDetail.topUp, the locked card's topUp): its state and
 * text from the pack's price as this client knows it (`prices`, the store's `silverShop.prices`), the purchase flow
 * and `buying` (an Armory buy is in flight: the button waits). `hasRobuxIcon`: the theme has ROBUX_ICON_ID (as for
 * silverShopCards). The button presses only when `ready`; a press is shopTopUp with `offer.target`.
 */
export function topUpButton(
	offer: Readonly<SilverTopUpOffer>,
	prices: ReadonlyMap<SilverPackId, SilverShopPrice>,
	f: SilverShopFlow,
	now: number,
	hasRobuxIcon: boolean,
	buying = false,
	noticeSec = SILVER_SHOP.pendingNoticeSec,
): SilverTopUpButton {
	const note = topUpNote(offer);
	const label = { labelKey: SILVER_SHOP_KEYS.topUp, labelVars: { silver: offer.silver } };
	const p = f.pending;
	if (p !== undefined && sameTopUpTarget(p.target, offer.target)) {
		const late = shopNoticeShown(f, now, noticeSec);
		return {
			state: late ? "onItsWay" : "adding",
			labelKey: SILVER_SHOP_KEYS.adding,
			priceKey: undefined,
			robuxIcon: false,
			noteKey: late ? SILVER_SHOP_KEYS.onItsWay : note.key,
			noteVars: late ? undefined : note.vars,
			pressable: false,
		};
	}
	const base = { ...label, noteKey: note.key, noteVars: note.vars };
	const price = prices.get(offer.packId) ?? PRICE_LOADING;
	if (price.kind === "failed") {
		return {
			...base,
			state: "unavailable",
			priceKey: SILVER_SHOP_KEYS.unavailable,
			robuxIcon: false,
			pressable: false,
		};
	}
	if (price.kind === "loading") {
		return { ...base, state: "loading", priceKey: SILVER_SHOP_KEYS.loading, robuxIcon: false, pressable: false };
	}
	const busy = p !== undefined || buying;
	return {
		...base,
		state: busy ? "busy" : "ready",
		priceKey: hasRobuxIcon ? SILVER_SHOP_KEYS.priceIcon : SILVER_SHOP_KEYS.price,
		priceVars: { robux: price.robux },
		robuxIcon: hasRobuxIcon,
		pressable: !busy,
	};
}

/**
 * `Silver added: hold to buy` shows under item `itemId`'s hold, toward its `level` (the level a buy adds: an Armory
 * row's `level + 1`, 1 for the Archer card) (docs/SILVER_TOPUP.md): a top-up for this item at this level settled while
 * it was on screen (shopPurchaseArrived with `targetShown`), within SILVER_SHOP_VIEW.topUpReadySec, and the item is
 * buyable now (`buyable`: the detail's buy is `hold` / `holdConfirm`, the card's lock `canBuy`). A grant that still
 * leaves the item short (past the largest pack) shows the next offer instead; once bought, the level moves on and the
 * line goes.
 */
export function topUpReadyShown(
	f: SilverShopFlow,
	itemId: string,
	level: number,
	buyable: boolean,
	now: number,
	readySec = SILVER_SHOP_VIEW.topUpReadySec,
): boolean {
	const t = f.added?.target;
	return buyable && t !== undefined && t.itemId === itemId && t.level === level && now - f.added!.at < readySec;
}

/**
 * The pending top-up's item is on screen (docs/SILVER_TOPUP.md): its target is one the screens say they show now
 * (`shown`: the Armory's focused item at its next level, the character screen's locked cards when it may show a
 * top-up). shopPurchaseArrived's `targetShown`: then the grant shows as `Silver added: hold to buy`, else a toast.
 */
export function pendingTopUpShown(f: SilverShopFlow, shown: ReadonlyArray<SilverTopUpTarget>): boolean {
	const t = f.pending?.target;
	return t !== undefined && shown.some((s) => sameTopUpTarget(s, t));
}

/**
 * The top-up button's press arming (docs/SILVER_TOPUP.md, TUD4): a press opens Roblox's prompt only when it began
 * while the button was a pressable top-up. A press that began on the hold it replaced (the buy hold completes, the next
 * level is poor, the same finger lifts) or while it was busy is ignored. Seconds from one clock (os.clock()).
 */
export class TopUpPressGate {
	private readyAt: number | undefined = undefined;
	private begunAt: number | undefined = undefined;

	/** The button is a pressable top-up from `now` (it mounted, or turned pressable); a no-op while it already is. */
	ready(now: number): void {
		if (this.readyAt === undefined) this.readyAt = now;
	}

	/** The button is not pressable (busy, loading, unavailable, pending): a press must begin again once it is. */
	idle(): void {
		this.readyAt = undefined;
		this.begunAt = undefined;
	}

	/** A press began on the button (mouse / touch on it, the pad's A while it is selected). */
	began(now: number): void {
		this.begunAt = now;
	}

	/** The button was activated: true (once) when its press began while it was ready; the press is used up. */
	accept(): boolean {
		const r = this.readyAt;
		const b = this.begunAt;
		this.begunAt = undefined;
		return r !== undefined && b !== undefined && b >= r;
	}
}
