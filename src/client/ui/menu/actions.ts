import React, { useContext } from "@rbxts/react";
import type { CharacterId } from "shared/characters";
import type { LobbyVisibility, LobbyWorld } from "shared/lobby";
import type { SilverTopUpOffer, SilverTopUpTarget } from "shared/view/menu";
import type { SilverPackId, SilverShopPanelFrom, SilverTopUpFrom } from "shared/wallet";

/**
 * What the menu shell and the lobby screens can do (tasks L3 / L5). HudController builds it from MenuController and
 * LobbyController (and the Tutorial entry from TutorialController) and provides it to the tree, so components never
 * import controllers.
 */
export interface MenuActions {
	/** Main menu: the character screen, then a solo run (docs/ARCHER.md AR7). */
	readonly playSolo: () => void;
	/**
	 * The Daily (docs/DAILY.md): the character screen, then a ranked solo run in world "daily" on the server's seed of
	 * the day.
	 */
	readonly playDaily: () => void;
	/**
	 * "Daily with friends" (docs/DAILY.md DS9): a lobby on the daily world. In a lobby: its room (the host's forming
	 * lobby switches to the Daily); else a new friends-visible lobby created on the daily world.
	 */
	readonly playDailyParty: () => void;
	/** Lobbies: the browser, or straight to the lobby room while in a lobby. */
	readonly openLobbies: () => void;
	readonly openLobbyRoom: () => void;
	/** The first-run tutorial again (a practice run; docs/TUTORIAL.md). */
	readonly playTutorial: () => void;
	readonly openOptions: () => void;
	readonly openLeaderboard: () => void;
	/** The Credits screen (shared/view/menu credits.ts). */
	readonly openCredits: () => void;
	/** The Codex screen (claude/codex-plan.md CX7). */
	readonly openCodex: () => void;
	/**
	 * The Codex screen closed: the entries whose NEW dots its visit cleared (their tiles were focused). CodexController
	 * sendViewed: the store's copy now, `codexViewed` soon.
	 */
	readonly codexViewed: (ids: ReadonlyArray<string>) => void;
	/** The Armory screen (docs/SILVER.md SV9). */
	readonly openArmory: () => void;
	/**
	 * Buys the next level of Armory item `itemId` (WalletController.buy: one purchase in flight; the server prices and
	 * checks it). False when nothing was sent (another purchase in flight, the wallet not loaded).
	 */
	readonly armoryBuy: (itemId: string) => boolean;
	/**
	 * docs/COSMETICS.md CS6: wears cosmetic `itemId` in `slot` (shared/wallet WALLET.noItem takes it off;
	 * WalletController.equip: `walletEquip`, the server checks it owns the item). False when nothing was sent.
	 */
	readonly armoryEquip: (slot: string, itemId: string) => boolean;
	/**
	 * docs/COSMETICS.md CSD13: buys Robux-only cosmetic `itemId` through its game pass (CosmeticPassController.buy:
	 * Roblox's prompt; the server grants it once Roblox says it is owned). False when nothing was prompted.
	 */
	readonly armoryBuyRobux: (itemId: string) => boolean;
	/** The Armory showed these affordable next levels (`<itemId>:<level>`): the main menu's badge dot clears for them. */
	readonly armorySeen: (keys: ReadonlyArray<string>) => void;
	/** The returning-player card's Got it (docs/SILVER.md OC12): it never shows again (DisplaySettings.silverNoticeSeen). */
	readonly dismissSilverWelcome: () => void;
	/**
	 * The `+` beside a Silver balance (docs/SILVER_SHOP.md SH6): the Get Silver panel over that screen. Only the Armory's
	 * header and the main menu call it (owner OC3; scripts/check-silver-shop-entry.test.js holds the callers to them).
	 */
	readonly openSilverShop: (from: SilverShopPanelFrom) => void;
	readonly closeSilverShop: () => void;
	/** A Get Silver card: Roblox's purchase prompt for the pack (SilverShopController.buy: one at a time). */
	readonly buySilver: (packId: SilverPackId) => void;
	/**
	 * A top-up button (docs/SILVER_TOPUP.md: an Armory item's detail, the character screen's locked Archer card): Roblox's
	 * purchase prompt for the offer's pack, a plain press (SilverShopController.topUp: one purchase at a time; the
	 * item is never bought, its own hold is). Only those screens call it (scripts/check-silver-shop-entry.test.js).
	 */
	readonly silverTopUp: (offer: SilverTopUpOffer) => void;
	/**
	 * docs/SILVER_TOPUP.md: the top-up targets a screen shows now (the Armory's focused item at its next level, the
	 * character screen's locked cards; empty when it closes). A press counts only for a shown target, and a grant for one
	 * shows under its item instead of a toast.
	 */
	readonly topUpShown: (from: SilverTopUpFrom, targets: ReadonlyArray<SilverTopUpTarget>) => void;
	/** Roblox's invite prompt without a lobby (docs/INVITES.md ID7). */
	readonly inviteFriends: () => void;
	/** One screen back (the Back buttons). */
	readonly back: () => void;
	/** Pad B on a menu screen (docs/GAMEPAD_MENUS.md GM3), as Backspace: back with sfx.ui.back (none at the root). */
	readonly screenBack: () => void;
	/** Lobby browser. */
	readonly refreshLobbies: () => void;
	readonly createLobby: (visibility: LobbyVisibility) => void;
	readonly joinLobby: (lobbyId: string) => void;
	/** Lobby room. */
	readonly leaveLobby: () => void;
	readonly setReady: (ready: boolean) => void;
	/**
	 * The lobby room's Ready toggle (docs/ARCHER.md AR8): ready -> un-ready at once; not ready -> the character screen,
	 * whose Confirm readies with the pick (Back: still not ready).
	 */
	readonly toggleReady: () => void;
	/** The character screen (docs/ARCHER.md AR7): focus a card (a tap, a click, the pad's selection). */
	readonly focusCharacter: (id: CharacterId) => void;
	/** Confirm with a card (the pad's A on it), or the focused one (Start). */
	readonly confirmCharacter: (id?: CharacterId) => void;
	/** Back: the screen under it, or the menu closes (the run-over panel, the outro, a dev run show again). */
	readonly characterBack: () => void;
	readonly startLobby: () => void;
	readonly kick: (userId: number) => void;
	readonly makeHost: (userId: number) => void;
	readonly setVisibility: (visibility: LobbyVisibility) => void;
	/** Host, while forming: the lobby's world (endless / daily, shared/lobby LobbyWorld). */
	readonly setLobbyWorld: (worldKind: LobbyWorld) => void;
	/** Host: the next preset name. */
	readonly rename: () => void;
	readonly invite: (userId: number) => void;
	/** Roblox's invite prompt with this player's lobby attached. */
	readonly inviteFriendsToLobby: () => void;
	/** Invite toasts. */
	readonly answerInvite: (inviteId: string, accept: boolean) => void;
	/** A menu sound by theme ID (sfx.ui.click / sfx.ui.confirm). */
	readonly playUi: (id: string) => void;
}

const nothing = () => undefined;

const NOOP: MenuActions = {
	playSolo: nothing,
	playDaily: nothing,
	playDailyParty: nothing,
	openLobbies: nothing,
	openLobbyRoom: nothing,
	playTutorial: nothing,
	openOptions: nothing,
	openLeaderboard: nothing,
	openCredits: nothing,
	openCodex: nothing,
	codexViewed: nothing,
	openArmory: nothing,
	armoryBuy: () => false,
	armoryEquip: () => false,
	armoryBuyRobux: () => false,
	armorySeen: nothing,
	dismissSilverWelcome: nothing,
	openSilverShop: nothing,
	closeSilverShop: nothing,
	buySilver: nothing,
	silverTopUp: nothing,
	topUpShown: nothing,
	inviteFriends: nothing,
	back: nothing,
	screenBack: nothing,
	refreshLobbies: nothing,
	createLobby: nothing,
	joinLobby: nothing,
	leaveLobby: nothing,
	setReady: nothing,
	toggleReady: nothing,
	focusCharacter: nothing,
	confirmCharacter: nothing,
	characterBack: nothing,
	startLobby: nothing,
	kick: nothing,
	makeHost: nothing,
	setVisibility: nothing,
	setLobbyWorld: nothing,
	rename: nothing,
	invite: nothing,
	inviteFriendsToLobby: nothing,
	answerInvite: nothing,
	playUi: nothing,
};

/**
 * The React context that carries `MenuActions` to the menu shell and the lobby screens. HudController provides the real
 * actions around the tree; without a provider every action is a no-op.
 */
export const MenuActionsContext = React.createContext<MenuActions>(NOOP);

/**
 * The menu's actions from `MenuActionsContext`: how a menu or lobby component starts a run, navigates or answers an
 * invite without importing a controller.
 */
export function useMenuActions(): MenuActions {
	return useContext(MenuActionsContext);
}
