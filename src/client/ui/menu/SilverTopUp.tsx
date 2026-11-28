/**
 * The Silver top-up's drawing, shared by the Armory's detail (its three tabs) and the character screen's locked Archer
 * card (docs/SILVER_TOPUP.md; the rules are pure in shared/view/menu silverShop.ts): what a screen with a top-up button
 * reads (useSilverTopUp) and the button with its line under it (topUpLines). The screens call the menu action
 * `silverTopUp` themselves (scripts/check-silver-shop-entry.test.js holds the callers to them).
 *
 * @module
 */
import React from "@rbxts/react";
import { useSelector } from "@rbxts/react-reflex";
import { selectSilverShop, selectWallet, type SilverShopState } from "client/store";
import { MenuButton, Text } from "client/ui/hud";
import { UI_IMAGES, str, useUiArt } from "client/ui/theme";
import { ROBUX_ICON_ID, SILVER_ROLE, SILVER_SHOP_KEYS } from "shared/theme";
import { HUD_VIEW, menuButtonSkin, skinHasOf } from "shared/view/hud";
import { topUpPacks, topUpShopOn, type SilverTopUpButton } from "shared/view/menu";
import type { SilverPack } from "shared/wallet";

/** What a screen with top-up buttons reads (useSilverTopUp). */
export interface SilverTopUpContext {
	/** The buttons show at all (topUpShopOn: the shop on here, SILVER_TOPUP.enabled). */
	readonly shopOn: boolean;
	/** The packs an offer may name here (topUpPacks: the ones with a product in this universe, or Studio's fake ones). */
	readonly packs: ReadonlyArray<SilverPack>;
	/** The store's Silver shop slice: the prices and the purchase flow topUpButton reads. */
	readonly shop: SilverShopState;
	/** The price is drawn beside Roblox's Robux icon (the pack has it and the buttons are on their art, as the panel's). */
	readonly robuxIcon: boolean;
}

/**
 * The top-up's inputs for a screen, in one place: whether it shows, the packs it may offer (Studio's KV_FakeShop: the
 * fake ones), the prices and flow, and the Robux icon. Re-renders when the flow, the prices or the on-its-way notice
 * change, and when the UI art downloads.
 */
export function useSilverTopUp(): SilverTopUpContext {
	const status = useSelector(selectWallet);
	const shop = useSelector(selectSilverShop);
	useUiArt();
	const has = skinHasOf(UI_IMAGES);
	return {
		shopOn: topUpShopOn(status),
		packs: topUpPacks(status, game.GameId),
		shop,
		robuxIcon: has(ROBUX_ICON_ID) && menuButtonSkin(has, "button", false, false, false) !== undefined,
	};
}

/**
 * The top-up button and the line under it, as two list items (so the button can take the buy button's key, name and
 * ref: the pad's focus memory and selection stay on it when it turns back into the hold): `Get 150 Silver`, the Robux
 * icon and `20` (or `20 Robux`; `...` / `Unavailable` greyed while the price is not known; `Adding Silver...` while its
 * purchase is pending), pressed with a plain press (TUD4); under it `Covers it, 10 Silver left over` / `Covers it` /
 * `Still 2500 to go`, or `Your Silver is on its way`.
 */
export function topUpLines(props: {
	view: SilverTopUpButton;
	order: number;
	/** The button's key and Instance name (the buy button's, `Buy`, in the Armory). */
	name: string;
	size: Vector2;
	textSize?: number;
	buttonRef?: React.Ref<TextButton>;
	/** The note's width (undefined: the list's width), and its alignment. */
	noteWidth?: number;
	noteAlign?: Enum.TextXAlignment;
	/** The note keeps to one line, shrinking to `noteWidth` (the character card's fixed room) instead of wrapping. */
	noteFit?: boolean;
	onPress: () => void;
}): React.Element[] {
	const v = props.view;
	const label = str(v.labelKey, v.labelVars);
	const price = v.priceKey !== undefined ? str(v.priceKey, v.priceVars) : undefined;
	return [
		<MenuButton
			key={props.name}
			ref={props.buttonRef}
			order={props.order}
			name={props.name}
			size={props.size}
			textSize={props.textSize}
			lead={price !== undefined ? label : undefined}
			text={price ?? label}
			icon={v.robuxIcon ? ROBUX_ICON_ID : undefined}
			disabled={!v.pressable}
			onActivated={() => {
				if (v.pressable) props.onPress();
			}}
		/>,
		<Text
			key="TopUpNote"
			order={props.order + 1}
			width={props.noteWidth}
			wrap={props.noteFit !== true}
			fit={props.noteFit}
			size={HUD_VIEW.smallText}
			color={v.state === "onItsWay" ? "uiText" : "uiTextDim"}
			align={props.noteAlign}
			text={str(v.noteKey, v.noteVars)}
		/>,
	];
}

/**
 * `Silver added: hold to buy` (docs/SILVER_TOPUP.md, TUD3): under the item's own hold once a top-up's Silver landed for
 * it while it was on screen (shared/view/menu topUpReadyShown); the player buys it with that hold.
 */
export function topUpReadyLine(props: {
	order: number;
	width?: number;
	align?: Enum.TextXAlignment;
	/** One line, shrinking to `width` (the character card's fixed room) instead of wrapping. */
	fit?: boolean;
}): React.Element {
	return (
		<Text
			key="TopUpReady"
			order={props.order}
			width={props.width}
			wrap={props.fit !== true}
			fit={props.fit}
			size={HUD_VIEW.smallText}
			color={SILVER_ROLE}
			align={props.align}
			text={str(SILVER_SHOP_KEYS.topUpReady)}
		/>
	);
}
