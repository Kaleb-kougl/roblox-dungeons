import React, { useEffect, useRef } from "@rbxts/react";
import { useSelector } from "@rbxts/react-reflex";
import { selectContinueOffer, selectWallet } from "client/store";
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
 * Rewarded video ads (docs/REWARDED_ADS.md RV5 / RV6): while an ad is available a third button of the same size,
 * `Watch an ad`, with the disclosure `Watch a short ad to continue this run` under the buttons; once this offer's ad is
 * gone the button reads `No ad right now` and does nothing. An ad-only offer (a death the Robux offer does not cover)
 * has no Continue button, and no stat row when the player's best is not known. The ad button is registered with Roblox
 * as an ad opportunity while it can be pressed (AdService:RegisterAdOpportunityAsync, the wallet push's placement).
 *
 * Drawn from the store's `continueOffer` slice (ContinueController writes it); nothing while it holds no offer. A
 * `confirm` focus scope: the pad starts on Continue, B gives up. Its dim is an Active button, so mouse / touch never
 * reach the game under it. Fitted into the safe area like a menu (MenuFit); narrow (a portrait phone): the buttons
 * stack.
 */
export function ContinuePanel() {
	const actions = useHudActions();
	const offer = useSelector(selectContinueOffer);
	const placement = useSelector(selectWallet)?.continueAdPlacement;
	const fakeAd = useSelector(selectWallet)?.continueAdFake !== undefined;
	const firstRef = useRef<TextButton>();
	const adRef = useRef<TextButton>();
	useUiArt();
	const facts = offer.facts;
	const adReady = facts !== undefined && facts.saved < 1 && facts.ad.ready;
	// Roblox counts the ad button as an ad opportunity while it can start an ad (never for Studio's fake ad).
	useEffect(() => {
		const button = adRef.current;
		if (!adReady || fakeAd || button === undefined) return;
		const ads = game.GetService("AdService");
		task.spawn(() => {
			pcall(() => ads.RegisterAdOpportunityAsync(button, placement));
		});
		return () => {
			pcall(() => ads.UnregisterAdOpportunity(button));
		};
	}, [adReady, fakeAd, placement]);
	if (facts === undefined) return undefined;
	const has = skinHasOf(UI_IMAGES);
	// Roblox's Robux icon beside the price only where the pack has it and the buttons are drawn on their art.
	const robuxIcon = has(ROBUX_ICON_ID) && menuButtonSkin(has, "button", false, false, false) !== undefined;
	const v = continuePanelView(facts.stat, facts.saved, facts.price, robuxIcon, facts.armed, facts.working, facts.ad);
	const stat = v.stat;
	const ad = v.ad;
	const buttons = 1 + (v.buyShown ? 1 : 0) + (ad !== undefined ? 1 : 0);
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
				defaultRef={v.buyShown ? firstRef : adRef}
				onPadAction={(action) => {
					if (action.kind === "cancel" || action.kind === "back" || action.kind === "close") giveUp();
				}}
			>
				<MenuFit
					render={(fit) => {
						const width = fit.narrow ? V.narrowWidth : buttons > 2 ? V.wideWidth : V.width;
						const inner = width - 4 * HUD_VIEW.pad;
						const buttonWidth = fit.narrow
							? inner
							: math.floor((inner - (buttons - 1) * HUD_VIEW.gap) / buttons);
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
								{stat !== undefined ? (
									<Text
										fill={true}
										order={4}
										wrap={true}
										color={stat.color}
										align={Enum.TextXAlignment.Center}
										text={str(stat.key, stat.vars)}
									/>
								) : undefined}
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
										fit.narrow
											? buttons * V.buttonHeight + (buttons - 1) * HUD_VIEW.gap
											: V.buttonHeight,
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
									{v.buyShown ? (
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
									) : undefined}
									{ad !== undefined ? (
										<MenuButton
											ref={adRef}
											order={2}
											name="WatchAd"
											size={button}
											textSize={HUD_VIEW.smallText}
											text={str(ad.key)}
											disabled={!ad.pressable}
											onActivated={() => {
												actions.playUi(SFX.uiConfirm);
												actions.continueWatchAd();
											}}
										/>
									) : undefined}
									<MenuButton
										order={3}
										name="GiveUp"
										size={button}
										textSize={HUD_VIEW.smallText}
										text={str(CONTINUE_KEYS.giveUp)}
										onActivated={giveUp}
									/>
								</frame>
								{v.adHint ? (
									<Text
										key="AdHint"
										fill={true}
										order={7}
										wrap={true}
										size={HUD_VIEW.smallText}
										color="uiTextDim"
										align={Enum.TextXAlignment.Center}
										text={str(CONTINUE_KEYS.adHint)}
									/>
								) : undefined}
							</Panel>
						);
					}}
				/>
			</FocusScope>
		</frame>
	);
}
