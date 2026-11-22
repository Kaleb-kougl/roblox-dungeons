import React, { useRef } from "@rbxts/react";
import { useSelector } from "@rbxts/react-reflex";
import { selectContinueOffer } from "client/store";
import { FocusScope } from "client/ui/focus";
import { UI_IMAGES, role, str, useUiArt } from "client/ui/theme";
import { CONTINUE_KEYS, ROBUX_ICON_ID } from "shared/theme";
import { SFX } from "shared/view/audio";
import { CONTINUE_VIEW, HUD_VIEW, continuePanelView, menuButtonSkin, skinHasOf } from "shared/view/hud";
import { screenSkin } from "shared/view/menu";
import { useHudActions } from "./actions";
import { MenuFit } from "./MenuFit";
import { MenuButton, Panel, Text } from "./primitives";

const HIDDEN = 1;
const V = CONTINUE_VIEW;

/**
 * The continue offer (docs/CONTINUE.md CN8), over the run that just ended in a death while the world holds still:
 * `You fell`, the run so far, the bar and the honest stat against the player's best (shared/view/hud continueStat),
 * then two buttons of the same size: Continue with Roblox's price for this player (or `Use saved continue`, with no
 * price, when one is saved) and Give up. Continue opens Roblox's own purchase prompt (the prompt is the confirm; no
 * countdown, no ribbon, CND8). While a purchase is on its way: `Getting you up...` and Continue does nothing.
 *
 * Drawn from the store's `continueOffer` slice (ContinueController writes it); nothing while it holds no offer. A
 * `confirm` focus scope: the pad starts on Continue, B gives up. Its dim is an Active button, so mouse / touch never
 * reach the game under it. Fitted into the safe area like a menu (MenuFit); narrow (a portrait phone): the buttons
 * stack.
 */
export function ContinuePanel() {
	const actions = useHudActions();
	const offer = useSelector(selectContinueOffer);
	const firstRef = useRef<TextButton>();
	useUiArt();
	const facts = offer.facts;
	if (facts === undefined) return undefined;
	const has = skinHasOf(UI_IMAGES);
	// Roblox's Robux icon beside the price only where the pack has it and the buttons are drawn on their art.
	const robuxIcon = has(ROBUX_ICON_ID) && menuButtonSkin(has, "button", false, false, false) !== undefined;
	const v = continuePanelView(facts.stat, facts.saved, facts.price, robuxIcon, facts.armed, facts.working);
	const giveUp = () => {
		actions.playUi(SFX.uiBack);
		actions.continueGiveUp();
	};
	return (
		<frame key="ContinueOffer" Size={UDim2.fromScale(1, 1)} BackgroundTransparency={HIDDEN} ZIndex={V.zIndex}>
			<textbutton
				key="Dim"
				Size={UDim2.fromScale(1, 1)}
				ZIndex={0}
				BackgroundColor3={role("background")}
				BackgroundTransparency={V.dimTransparency}
				BorderSizePixel={0}
				AutoButtonColor={false}
				Selectable={false}
				Active={true}
				Text=""
			/>
			<FocusScope
				name="ContinueScope"
				id="continueOffer"
				layer="confirm"
				surface="confirm"
				defaultRef={firstRef}
				onPadAction={(action) => {
					if (action.kind === "cancel" || action.kind === "back" || action.kind === "close") giveUp();
				}}
			>
				<MenuFit
					render={(fit) => {
						const width = fit.narrow ? V.narrowWidth : V.width;
						const inner = width - 4 * HUD_VIEW.pad;
						const buttonWidth = fit.narrow ? inner : math.floor((inner - HUD_VIEW.gap) / 2);
						const button = new Vector2(buttonWidth, V.buttonHeight);
						return (
							<Panel
								width={width}
								align={Enum.HorizontalAlignment.Center}
								padding={HUD_VIEW.pad * 2}
								skin={screenSkin("armory")}
								name="Continue"
							>
								<Text
									fill={true}
									order={1}
									size={HUD_VIEW.titleText}
									color="uiAccent"
									align={Enum.TextXAlignment.Center}
									text={str(CONTINUE_KEYS.title)}
								/>
								<Text
									fill={true}
									order={2}
									size={HUD_VIEW.smallText}
									color={v.run.color}
									align={Enum.TextXAlignment.Center}
									text={str(v.run.key, v.run.vars)}
								/>
								{v.fill !== undefined ? (
									<frame
										key="Bar"
										LayoutOrder={3}
										Size={UDim2.fromOffset(inner, V.barHeight)}
										BackgroundColor3={role("background")}
										BorderSizePixel={0}
									>
										<uistroke Thickness={1} Color={role("uiTextDim")} />
										<frame
											key="Fill"
											Size={UDim2.fromScale(v.fill, 1)}
											BackgroundColor3={role(v.barColor)}
											BorderSizePixel={0}
										/>
									</frame>
								) : undefined}
								<Text
									fill={true}
									order={4}
									wrap={true}
									color={v.stat.color}
									align={Enum.TextXAlignment.Center}
									text={str(v.stat.key, v.stat.vars)}
								/>
								{v.deepest || v.working ? (
									<Text
										key="Second"
										fill={true}
										order={5}
										wrap={true}
										size={HUD_VIEW.smallText}
										color="uiTextDim"
										align={Enum.TextXAlignment.Center}
										text={str(v.working ? CONTINUE_KEYS.working : CONTINUE_KEYS.deepest)}
									/>
								) : undefined}
								<frame
									key="Buttons"
									LayoutOrder={6}
									Size={UDim2.fromOffset(
										inner,
										fit.narrow ? 2 * V.buttonHeight + HUD_VIEW.gap : V.buttonHeight,
									)}
									BackgroundTransparency={HIDDEN}
								>
									<uilistlayout
										FillDirection={
											fit.narrow ? Enum.FillDirection.Vertical : Enum.FillDirection.Horizontal
										}
										HorizontalAlignment={Enum.HorizontalAlignment.Center}
										SortOrder={Enum.SortOrder.LayoutOrder}
										Padding={new UDim(0, HUD_VIEW.gap)}
									/>
									<MenuButton
										ref={firstRef}
										order={1}
										name="Continue"
										size={button}
										textSize={HUD_VIEW.smallText}
										text={str(v.button.key, v.button.vars)}
										icon={v.robuxIcon ? ROBUX_ICON_ID : undefined}
										disabled={!v.pressable}
										onActivated={() => {
											actions.playUi(SFX.uiConfirm);
											actions.continueBuy();
										}}
									/>
									<MenuButton
										order={2}
										name="GiveUp"
										size={button}
										textSize={HUD_VIEW.smallText}
										text={str(CONTINUE_KEYS.giveUp)}
										onActivated={giveUp}
									/>
								</frame>
							</Panel>
						);
					}}
				/>
			</FocusScope>
		</frame>
	);
}
