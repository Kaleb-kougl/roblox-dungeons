import React, { useEffect, useState } from "@rbxts/react";
import { useSelector } from "@rbxts/react-reflex";
import {
	selectAnyPanelOpen,
	selectAwaitingFirstRun,
	selectCoopOverlay,
	selectGameActive,
	selectMenuPointerSink,
	selectMenuScreen,
	selectRobloxMenuOpen,
	selectSilverShopOpen,
	selectTutorial,
	type ClientState,
} from "client/store";
import { useHudActions, useHudScale } from "client/ui/hud";
import { role } from "client/ui/theme";
import { TUTORIAL_STRINGS } from "shared/tutorial";
import { MENU_VIEW, tutorialInviteSlot } from "shared/view/menu";
import { CharacterScreen } from "./CharacterScreen";
import { ArmoryScreen } from "./ArmoryScreen";
import { CodexScreen } from "./CodexScreen";
import { CreditsScreen } from "./CreditsScreen";
import { LobbyBrowser } from "./LobbyBrowser";
import { LobbyRoom } from "./LobbyRoom";
import { GetSilverPanel } from "./GetSilverPanel";
import { MainMenu } from "./MainMenu";
import { SilverWelcomeCard } from "./SilverWelcomeCard";
import { InviteBadge, InviteToasts, NoticeToasts, useInviteToasts } from "./Toasts";
import { useMenuActions } from "./actions";

/**
 * The menu shell (tasks L3 / L5), its own ScreenGui between the HUD and the pause / settings layer
 * (MENU_VIEW.displayOrder): while a menu screen is up, the screen (main menu, lobby browser, lobby room, credits, the
 * Codex (claude/codex-plan.md CX7), the character screen: docs/ARCHER.md AR7, also over a finished run, the tutorial outro or a paused dev run) with the
 * invite toasts, over a backdrop that covers the whole screen (its own ScreenGui KV_MenuBackdrop just under the shell,
 * ScreenInsets None: under the Roblox top bar and into a phone's notch insets, docs/UI_ART.md "Phones"); during a
 * run, the invite badge; always, the lobby notices. (A run start waiting for the server shows the stage loader's
 * "Starting run..." cover: client/ui/loading StageCard, docs/STAGE_LOADER.md SL3.) On join, until the first-run gate decided (a first-time player goes
 * straight into the tutorial), the backdrop alone. During a tutorial being played (docs/INVITES.md ID8,
 * shared/view/menu tutorialInviteSlot) the badge says to pause to answer, and over its pause overlay the invite toasts
 * show in their own ScreenGui (KV_TutorialInvites, above the pause layer and its dim) with a line that joining ends the
 * tutorial; the pause overlay's Y hands them the pad (the tutorial slice's `invitesFocused`), B hands it back. Same
 * reference layout and UIScale as the HUD. The main menu's Y hands the pad to the
 * invite toasts (docs/GAMEPAD_MENUS.md GM6) while one is pending; B there hands it back. While a panel (Options,
 * leaderboards) is open over a screen, an invisible Active button covers it (PointerSink, shared/view/menu pointer.ts):
 * the panel's dim lets clicks through, and the main menu under Options stayed clickable. Over the main menu and the
 * Armory, the Get Silver panel while it is open (docs/SILVER_SHOP.md SH6: GetSilverPanel, its own Active dim).
 */
export function MenuLayer() {
	const screen = useSelector(selectMenuScreen);
	const active = useSelector(selectGameActive);
	const awaitingFirstRun = useSelector(selectAwaitingFirstRun);
	const tutorial = useSelector(selectTutorial);
	const inTutorial = tutorial.active;
	// Primitives only: the snapshot changes every frame, these rarely.
	const playing = useSelector((s: ClientState) => s.game.snapshot.outcome === "playing");
	const paused = useSelector((s: ClientState) => s.game.snapshot.paused);
	const coop = useSelector((s: ClientState) => s.game.run.coop);
	const coopOverlay = useSelector(selectCoopOverlay);
	const panelOpen = useSelector(selectAnyPanelOpen);
	const robloxMenuOpen = useSelector(selectRobloxMenuOpen);
	const hudActions = useHudActions();
	const pointerSink = useSelector(selectMenuPointerSink);
	const scale = useHudScale();
	// docs/SILVER_SHOP.md SH6: the Get Silver panel lives only over the two screens whose Silver balance opens it (the
	// main menu, the Armory; owner OC3); leaving them (Backspace, a run start, a lobby) closes it.
	const actions = useMenuActions();
	const shopOpen = useSelector(selectSilverShopOpen);
	const shopScreen = screen === "main" || screen === "armory";
	useEffect(() => {
		if (shopOpen && !shopScreen) actions.closeSilverShop();
	}, [shopOpen, shopScreen]);
	// docs/GAMEPAD_MENUS.md GM6: the invite toasts take the pad only once the main menu's Y jumps to them, and give it
	// back on B, when the last toast goes, or when the screen changes.
	const invites = useInviteToasts();
	const [invitesFocused, setInvitesFocused] = useState(false);
	const pending = invites.size() > 0;
	useEffect(() => {
		if (invitesFocused && (!pending || screen !== "main")) setInvitesFocused(false);
	}, [invitesFocused, pending, screen]);
	// docs/INVITES.md ID8: where invites show during a tutorial being played; the toasts give the pad back once gone.
	const tutorialSlot = tutorialInviteSlot({
		active,
		coop,
		playing,
		paused,
		coopOverlay,
		panelOpen,
		menuScreen: screen !== "none",
		robloxMenuOpen,
		tutorialEnded: tutorial.ended,
		tutorial: inTutorial,
		confirmOpen: tutorial.skipConfirmOpen,
		pending,
	});
	useEffect(() => {
		if (tutorial.invitesFocused && tutorialSlot !== "toasts") hudActions.setTutorialInvitesFocused(false);
	}, [tutorial.invitesFocused, tutorialSlot]);
	let body: React.Element | undefined;
	if (screen === "main") {
		body = <MainMenu key="Main" invitePending={pending} onJumpToInvites={() => setInvitesFocused(true)} />;
	} else if (screen === "lobbies") body = <LobbyBrowser key="Lobbies" />;
	else if (screen === "lobby") body = <LobbyRoom key="Lobby" />;
	else if (screen === "credits") body = <CreditsScreen key="Credits" />;
	else if (screen === "codex") body = <CodexScreen key="Codex" />;
	else if (screen === "armory") body = <ArmoryScreen key="Armory" />;
	else if (screen === "character") body = <CharacterScreen key="Character" />;
	const backdrop = body !== undefined || (awaitingFirstRun && !active);
	return (
		<>
			<screengui
				key="KV_MenuBackdrop"
				ResetOnSpawn={false}
				AutoLocalize={false}
				DisplayOrder={MENU_VIEW.backdropDisplayOrder}
				IgnoreGuiInset={true}
				ScreenInsets={Enum.ScreenInsets.None}
				Enabled={backdrop}
			>
				<frame
					key="Backdrop"
					Size={UDim2.fromScale(1, 1)}
					BackgroundColor3={role("background")}
					BackgroundTransparency={MENU_VIEW.backdropTransparency}
					BorderSizePixel={0}
				/>
			</screengui>
			<screengui
				key="KV_MenuShell"
				ResetOnSpawn={false}
				AutoLocalize={false}
				DisplayOrder={MENU_VIEW.displayOrder}
				ScreenInsets={Enum.ScreenInsets.CoreUISafeInsets}
				ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
			>
				<uiscale Scale={scale} />
				{backdrop ? (
					<frame key="Screen" Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} BorderSizePixel={0}>
						{body}
						{/* docs/SILVER.md OC12: the one-time card for accounts from before the update, over the main menu */}
						{screen === "main" ? <SilverWelcomeCard key="SilverWelcome" /> : undefined}
						{body !== undefined ? (
							<InviteToasts
								key="Invites"
								invites={invites}
								focused={invitesFocused && screen === "main"}
								onLeave={() => setInvitesFocused(false)}
							/>
						) : undefined}
						{body !== undefined && shopScreen ? <GetSilverPanel key="GetSilver" /> : undefined}
						{body !== undefined && pointerSink ? (
							// A panel (Options, leaderboards) is open over the screen: its dim is not Active, so this
							// invisible Active button takes mouse / touch instead of the screen's buttons (pointer.ts).
							<textbutton
								key="PointerSink"
								Size={UDim2.fromScale(1, 1)}
								ZIndex={MENU_VIEW.pointerSinkZIndex}
								BackgroundTransparency={1}
								BorderSizePixel={0}
								AutoButtonColor={false}
								Selectable={false}
								Active={true}
								Text=""
							/>
						) : undefined}
					</frame>
				) : undefined}
				{body === undefined && active && !inTutorial ? <InviteBadge key="InviteBadge" /> : undefined}
				{body === undefined && tutorialSlot === "badge" ? (
					<InviteBadge key="TutorialInviteBadge" textKey={TUTORIAL_STRINGS.invitesBadge} />
				) : undefined}
				<NoticeToasts key="Notices" />
			</screengui>
			<screengui
				key="KV_TutorialInvites"
				ResetOnSpawn={false}
				AutoLocalize={false}
				DisplayOrder={MENU_VIEW.tutorialInvitesDisplayOrder}
				ScreenInsets={Enum.ScreenInsets.CoreUISafeInsets}
				ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
				Enabled={tutorialSlot === "toasts"}
			>
				<uiscale Scale={scale} />
				{tutorialSlot === "toasts" ? (
					<InviteToasts
						key="Invites"
						invites={invites}
						focused={tutorial.invitesFocused}
						onLeave={() => hudActions.setTutorialInvitesFocused(false)}
						note={TUTORIAL_STRINGS.invitesLeaves}
					/>
				) : undefined}
			</screengui>
		</>
	);
}
