/**
 * The Silver top-up's drawing, shared by the Armory's detail (its three tabs) and the character screen's locked Archer
 * card (docs/SILVER_TOPUP.md; the rules are pure in shared/view/menu silverShop.ts): what a screen with a top-up button
 * reads (useSilverTopUp), the button with its line under it (topUpLines, TopUpButton: a press counts only when it began
 * on the pressable top-up) and the pad's selection kept when the buy button and the top-up swap (useSelectionHandoff).
 * The screens call the menu action
 * `silverTopUp` themselves (scripts/check-silver-shop-entry.test.js holds the callers to them).
 *
 * @module
 */
import React, { useEffect, useLayoutEffect, useRef } from "@rbxts/react";
import { useSelector } from "@rbxts/react-reflex";
import { GuiService, UserInputService } from "@rbxts/services";
import { selectSilverShop, selectWallet, type SilverShopState } from "client/store";
import { MenuButton, Text } from "client/ui/hud";
import { UI_IMAGES, str, useUiArt } from "client/ui/theme";
import { ROBUX_ICON_ID, SILVER_ROLE, SILVER_SHOP_KEYS } from "shared/theme";
import { HUD_VIEW, menuButtonSkin, skinHasOf } from "shared/view/hud";
import { TopUpPressGate, topUpPacks, topUpShopOn, type SilverTopUpButton } from "shared/view/menu";
import type { SilverPack } from "shared/wallet";

/** The top-up button's key and Instance name (never the buy hold's `Buy`: a new Instance, docs/SILVER_TOPUP.md). */
const TOP_UP_NAME = "TopUp";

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
 * The top-up button (docs/SILVER_TOPUP.md): `Get 150 Silver`, the Robux icon and `20` (or `20 Robux`; `...` /
 * `Unavailable` greyed while the price is not known; `Adding Silver...` while its purchase is pending), a plain press
 * (TUD4). Its own Instance (never the buy hold's), and a press opens the prompt only when it began on this button while
 * it was pressable (TopUpPressGate): a finger or the pad's A still held from the hold it replaced does nothing. The
 * check runs a frame after Activated, once the press's input events have all been seen.
 */
export function TopUpButton(props: {
	view: SilverTopUpButton;
	order: number;
	name: string;
	size: Vector2;
	textSize?: number;
	buttonRef?: React.MutableRefObject<TextButton | undefined>;
	onPress: () => void;
}) {
	const own = useRef<TextButton>();
	const ref = props.buttonRef ?? own;
	const gate = useRef(new TopUpPressGate());
	const onPress = useRef(props.onPress);
	onPress.current = props.onPress;
	const v = props.view;
	useEffect(() => {
		if (v.pressable) gate.current.ready(os.clock());
		else gate.current.idle();
	}, [v.pressable]);
	useEffect(() => {
		const conns = new Array<RBXScriptConnection>();
		const button = ref.current;
		if (button !== undefined) {
			conns.push(
				button.InputBegan.Connect((input) => {
					const t = input.UserInputType;
					if (t === Enum.UserInputType.MouseButton1 || t === Enum.UserInputType.Touch)
						gate.current.began(os.clock());
				}),
			);
		}
		conns.push(
			UserInputService.InputBegan.Connect((input) => {
				if (input.KeyCode !== Enum.KeyCode.ButtonA) return;
				if (ref.current !== undefined && GuiService.SelectedObject === ref.current)
					gate.current.began(os.clock());
			}),
		);
		return () => {
			for (const c of conns) c.Disconnect();
		};
	}, []);
	const label = str(v.labelKey, v.labelVars);
	const price = v.priceKey !== undefined ? str(v.priceKey, v.priceVars) : undefined;
	return (
		<MenuButton
			ref={ref}
			order={props.order}
			name={props.name}
			size={props.size}
			textSize={props.textSize}
			lead={price !== undefined ? label : undefined}
			text={price ?? label}
			icon={v.robuxIcon ? ROBUX_ICON_ID : undefined}
			disabled={!v.pressable}
			onActivated={() => {
				task.delay(0, () => {
					if (gate.current.accept()) onPress.current();
				});
			}}
		/>
	);
}

/**
 * The top-up button (TopUpButton, key and name `TopUp`) and the line under it, as two list items: under it `Covers it,
 * 10 Silver left over` / `Covers it` / `Still 2500 to go`, or `Your Silver is on its way`.
 */
export function topUpLines(props: {
	view: SilverTopUpButton;
	order: number;
	size: Vector2;
	textSize?: number;
	buttonRef?: React.MutableRefObject<TextButton | undefined>;
	/** The note's width (undefined: the list's width), and its alignment. */
	noteWidth?: number;
	noteAlign?: Enum.TextXAlignment;
	/** The note keeps to one line, shrinking to `noteWidth` (the character card's fixed room) instead of wrapping. */
	noteFit?: boolean;
	onPress: () => void;
}): React.Element[] {
	const v = props.view;
	return [
		<TopUpButton
			key={TOP_UP_NAME}
			view={v}
			order={props.order}
			name={TOP_UP_NAME}
			size={props.size}
			textSize={props.textSize}
			buttonRef={props.buttonRef}
			onPress={props.onPress}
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
 * The pad's selection follows a button slot that swaps Instances (docs/SILVER_TOPUP.md: the Armory's buy hold and the
 * top-up, the Archer card's top-up and its `Unlock` hold): when `slot` changes while the selection is on one of
 * `buttons`, the button `current` gives after the change is selected (before the engine or the focus scope falls back
 * to the scope's default). Nothing when the selection was elsewhere.
 */
export function useSelectionHandoff(
	slot: string,
	buttons: ReadonlyArray<React.MutableRefObject<TextButton | undefined>>,
	current: () => TextButton | undefined,
): void {
	const last = useRef(slot);
	const move = useRef(false);
	if (last.current !== slot) {
		// Read while the old button still exists (this render precedes the commit that removes it).
		const sel = GuiService.SelectedObject;
		move.current = sel !== undefined && buttons.some((b) => b.current === sel);
		last.current = slot;
	}
	useLayoutEffect(() => {
		if (!move.current) return;
		move.current = false;
		const b = current();
		if (b !== undefined && b.Parent !== undefined) GuiService.SelectedObject = b;
	}, [slot]);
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
