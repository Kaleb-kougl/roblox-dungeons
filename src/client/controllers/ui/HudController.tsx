import { Controller, OnStart } from "@flamework/core";
import React from "@rbxts/react";
import { ReflexProvider } from "@rbxts/react-reflex";
import { createPortal, createRoot } from "@rbxts/react-roblox";
import { Players, StarterGui } from "@rbxts/services";
import { clientStore, selectMenuOpen, selectMenuShown } from "client/store";
import {
	FocusScopesContext,
	GameHud,
	HudActionsContext,
	LocaleRoot,
	MenuActionsContext,
	MenuLayer,
	type HudActions,
	type MenuActions,
} from "client/ui";
import type { CharacterId } from "shared/characters";
import type { LobbyVisibility, LobbyWorld } from "shared/lobby";
import { draftColumnForCard } from "shared/play";
import type { RecapTab } from "shared/view/hud";
import { AudioController } from "../audio/AudioController";
import { CodexController } from "../fx/CodexController";
import { RecapController } from "../fx/RecapController";
import { InputController } from "../game/InputController";
import { SimController } from "../game/SimController";
import { TutorialController } from "../game/TutorialController";
import { FocusController } from "./FocusController";
import { LeaderboardController } from "./LeaderboardController";
import { LobbyController } from "./LobbyController";
import { MenuController } from "./MenuController";
import { RebindController } from "./RebindController";
import { SettingsController } from "./SettingsController";
import { SilverShopController } from "./SilverShopController";
import { CosmeticPassController } from "./CosmeticPassController";
import { ContinueController } from "./ContinueController";
import { WalletController } from "./WalletController";
import type { SilverPackId, SilverShopPanelFrom } from "shared/wallet";
import type { SilverTopUpOffer } from "shared/view/menu";

/** Stock CoreGui that means nothing here (the player is a sim entity: no Humanoid health, no tools). */
const HIDDEN_CORE_GUI = [Enum.CoreGuiType.Health, Enum.CoreGuiType.Backpack];
const ROOT_NAME = "KV_HudRoot";

/**
 * Mounts the game HUD (React + Reflex, client/ui/hud) and the menu shell (client/ui/menu MenuLayer) into PlayerGui
 * through a portal (three ScreenGuis: the HUD, the menu shell and the menu layer), after every other controller
 * started (loadOrder), so the first frame already shows the run's snapshot. Hands the menus their actions (resume /
 * restart / leave run / settings / UI sounds / the tutorial's; the main menu and lobby requests) through
 * HudActionsContext and MenuActionsContext, registers the menus' focus scopes with FocusController
 * (FocusScopesContext, docs/GAMEPAD_MENUS.md GM2), lets gamepad navigation reach the GUI while a menu is open
 * (InputController.setUiNavigation), and hides the stock Health / Backpack CoreGui (pcall: SetCoreGuiEnabled can
 * throw before the CoreGui scripts exist).
 */
@Controller({ loadOrder: 1000 })
export class HudController implements OnStart {
	constructor(
		private readonly sim: SimController,
		private readonly input: InputController,
		private readonly settings: SettingsController,
		private readonly audio: AudioController,
		private readonly leaderboard: LeaderboardController,
		private readonly menu: MenuController,
		private readonly lobby: LobbyController,
		private readonly rebind: RebindController,
		private readonly tutorial: TutorialController,
		private readonly recap: RecapController,
		private readonly focus: FocusController,
		private readonly codex: CodexController,
		private readonly wallet: WalletController,
		private readonly silverShop: SilverShopController,
		private readonly cosmeticPass: CosmeticPassController,
		private readonly continues: ContinueController,
	) {}

	onStart(): void {
		for (const t of HIDDEN_CORE_GUI) pcall(() => StarterGui.SetCoreGuiEnabled(t, false));
		const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui");
		/** Every menu button: the click must not also reach the game (no sword swing on Resume). */
		const click =
			<A extends unknown[]>(f: (...args: A) => void) =>
			(...args: A) => {
				this.input.suppressMouseUntilRelease();
				f(...args);
			};

		const actions: HudActions = {
			// Called on the press (PauseButton), so the click never reaches the game as a swing.
			pause: click(() => this.menu.openPauseMenu()),
			// SimController.resume blocks the held pad buttons first (the A / B that pressed Resume never reach a tick).
			resume: click(() => {
				this.menu.closeOverlays();
				this.sim.resume();
			}),
			restart: click(() => this.sim.requestRestart()),
			closeCoopOverlay: click(() => clientStore.setCoopOverlay(false)),
			setSettingsOpen: click((open: boolean) => this.settings.setPanelOpen(open)),
			updateSettings: (patch) => this.settings.update(patch),
			resetSettings: (group) => this.settings.reset(group),
			setOptionsTab: (tab) => {
				this.rebind.cancelCapture();
				clientStore.setOptionsTab(tab);
			},
			setControlsDevice: (device) => {
				this.rebind.cancelCapture();
				clientStore.setControlsDevice(device);
			},
			updateAudio: (patch) => this.settings.updateAudio(patch),
			updateDisplay: (patch) => this.settings.updateDisplay(patch),
			startRebind: (target) => this.rebind.startCapture(target),
			answerConflict: (swap) => this.rebind.answerConflict(swap),
			clearBinding: (action) => this.rebind.clearSecondary(action),
			askResetBindings: (device) => this.rebind.askReset(device),
			confirmResetBindings: () => this.rebind.confirmReset(),
			playUi: (id) => this.audio.playUi(id),
			setLeaderboardOpen: click((open: boolean) => this.leaderboard.setOpen(open)),
			showLeaderboard: (board) => this.leaderboard.showBoard(board),
			showLeaderboardTabs: (tabs) => this.leaderboard.showTabs(tabs),
			setLeaveConfirm: click((open: boolean) => this.menu.setLeaveConfirm(open)),
			leaveRun: click(() => this.menu.leaveRun()),
			exitRun: click(() => this.menu.exitRun()),
			continueBuy: click(() => this.continues.buy()),
			continueWatchAd: click(() => this.continues.watchAd()),
			continueGiveUp: click(() => this.continues.giveUp()),
			again: click(() => this.recap.again()),
			runOverCharacter: click(() => this.menu.runOverCharacter()),
			toggleRecapDetails: click(() => this.recap.toggleDetails()),
			setRecapTab: click((tab: RecapTab) => this.recap.setTab(tab)),
			playTutorial: click(() => this.tutorial.playTutorial("again")),
			restartTutorial: click(() => this.tutorial.playTutorial("restart")),
			// The outro's "Start my first run": the character screen over the outro (docs/ARCHER.md AR7); its Confirm closes
			// the outro (TutorialController.closeOutro) and starts the solo run, Back shows the outro again.
			startFirstRun: click(() => this.menu.startFirstRun()),
			setTutorialSkipConfirm: click((open: boolean) => this.tutorial.setSkipConfirm(open)),
			skipTutorial: click(() => this.tutorial.skipTutorial()),
			setTutorialInvitesFocused: (focused: boolean) => clientStore.setTutorialInvitesFocused(focused),
			// Touch (docs/MOBILE.md MB10) and mouse: a tapped / clicked card is picked by its column, as the stick would push it.
			draftTap: click((index: number) =>
				this.input.queueDraftPick(
					draftColumnForCard(index, clientStore.getState().game.snapshot.draftOffers.size()),
				),
			),
			toggleMap: click(() => {
				// The party overlay closes first: MinimapController.toggle opens the map only over live play.
				if (clientStore.getState().menu.coopOverlay) clientStore.setCoopOverlay(false);
				this.input.emitMapAction();
			}),
		};

		const menuActions: MenuActions = {
			playSolo: click(() => this.menu.playSolo()),
			playDaily: click(() => this.menu.playDaily()),
			playDailyParty: click(() => this.menu.playDailyParty()),
			openLobbies: click(() => this.menu.openLobbies()),
			openLobbyRoom: click(() => this.menu.openLobbyRoom()),
			openOptions: click(() => this.menu.openOptions()),
			openLeaderboard: click(() => this.menu.openLeaderboard()),
			openCredits: click(() => this.menu.openCredits()),
			openCodex: click(() => this.menu.openCodex()),
			codexViewed: (ids) => this.codex.sendViewed(ids),
			openArmory: click(() => this.menu.openArmory()),
			armoryBuy: (itemId: string) => this.wallet.buy(itemId),
			armoryEquip: (slot: string, itemId: string) => this.wallet.equip(slot, itemId),
			armoryBuyRobux: (itemId: string) => {
				this.input.suppressMouseUntilRelease();
				return this.cosmeticPass.buy(itemId);
			},
			armorySeen: (keys) => clientStore.setSeenAffordable(keys),
			dismissSilverWelcome: click(() => this.settings.updateDisplay({ silverNoticeSeen: true })),
			openSilverShop: click((from: SilverShopPanelFrom) => this.silverShop.open(from)),
			closeSilverShop: click(() => this.silverShop.close()),
			buySilver: click((packId: SilverPackId) => this.silverShop.buy(packId)),
			silverTopUp: click((offer: SilverTopUpOffer) => this.silverShop.topUp(offer)),
			topUpShown: (from, targets) => clientStore.setSilverTopUpShown(from, targets),
			inviteFriends: click(() => this.menu.inviteFriends()),
			playTutorial: click(() => this.tutorial.playTutorial("menu")),
			back: click(() => this.menu.back()),
			screenBack: click(() => this.menu.screenBack()),
			refreshLobbies: click(() => this.lobby.requestList()),
			createLobby: click((v: LobbyVisibility) => this.menu.createLobby(v)),
			joinLobby: click((id: string) => this.lobby.join(id)),
			leaveLobby: click(() => this.lobby.leave()),
			setReady: click((ready: boolean) => this.lobby.setReady(ready)),
			toggleReady: click(() => this.menu.toggleReady()),
			focusCharacter: (id: CharacterId) => this.menu.focusCharacter(id),
			confirmCharacter: click((id?: CharacterId) => this.menu.confirmCharacter(id)),
			characterBack: click(() => this.menu.characterBack()),
			startLobby: click(() => this.lobby.start()),
			kick: click((id: number) => this.lobby.kick(id)),
			makeHost: click((id: number) => this.lobby.transferHost(id)),
			setVisibility: click((v: LobbyVisibility) => this.lobby.setVisibility(v)),
			setLobbyWorld: click((w: LobbyWorld) => this.lobby.setWorld(w)),
			rename: click(() => this.lobby.rename()),
			invite: click((id: number) => this.lobby.invite(id)),
			inviteFriendsToLobby: click(() => this.menu.inviteFriendsToLobby()),
			answerInvite: click((inviteId: string, accept: boolean) => this.lobby.answerInvite(inviteId, accept)),
			playUi: (id) => this.audio.playUi(id),
		};

		clientStore.subscribe(selectMenuOpen, (open) => this.input.setUiNavigation(open));
		this.input.setUiNavigation(selectMenuOpen(clientStore.getState()));
		// A real menu closed (not the stage cover or the loading screen): the pad buttons held now wait for a release.
		clientStore.subscribe(selectMenuShown, (shown) => {
			if (!shown) this.input.blockHeldPadInputs();
		});

		const container = new Instance("Folder");
		container.Name = ROOT_NAME;
		createRoot(container).render(
			createPortal(
				<ReflexProvider producer={clientStore}>
					<FocusScopesContext.Provider value={this.focus}>
						<HudActionsContext.Provider value={actions}>
							<MenuActionsContext.Provider value={menuActions}>
								<LocaleRoot>
									<GameHud key="Hud" />
									<MenuLayer key="KV_MenuShell" />
								</LocaleRoot>
							</MenuActionsContext.Provider>
						</HudActionsContext.Provider>
					</FocusScopesContext.Provider>
				</ReflexProvider>,
				playerGui,
			),
		);
	}
}
