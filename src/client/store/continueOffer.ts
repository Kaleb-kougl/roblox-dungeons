import { createProducer } from "@rbxts/reflex";
import type { ContinueAdFacts, ContinueStat } from "shared/view/hud";

/**
 * What the continue offer's panel is drawn from (docs/CONTINUE.md CN8): the death's stat, the wallet's saved
 * continues, Roblox's price for this player (or Studio's fake price; undefined: not read), and the flow's two facts
 * (shared/play ContinueOfferFlow: Continue is armed; a purchase is on its way), and what the flow knows of the rewarded
 * video ad (docs/REWARDED_ADS.md RV5).
 */
export interface ContinueOfferFacts {
	readonly stat: ContinueStat;
	readonly saved: number;
	readonly price: number | undefined;
	readonly armed: boolean;
	readonly working: boolean;
	readonly ad: ContinueAdFacts;
}

/**
 * Client-local Reflex slice for the continue offer (docs/CONTINUE.md CN8): the facts the panel is drawn from while it
 * is up and when it opened (os.clock(), for the bar's fill). ContinueController is its only writer; ContinuePanel reads
 * it, and selectMenuShown counts an open panel as a menu (the cursor, the pad, no sword swing on a press). Dispatched
 * rarely (the panel opening, the arm, a press, a purchase, the wallet's push), never per frame.
 */
export interface ContinueOfferState {
	/** The panel's facts, or undefined while no offer is on screen. */
	readonly facts: ContinueOfferFacts | undefined;
	/** os.clock() when the panel opened (0 while it is not shown). */
	readonly openedAt: number;
}

const initialState: ContinueOfferState = { facts: undefined, openedAt: 0 };

/**
 * The continue offer's slice (state: `ContinueOfferState`). ContinueController shows the panel with its facts and
 * opening time, replaces the facts as the flow moves (armed, working, a saved continue arriving) and hides it.
 */
export const continueOfferSlice = createProducer(initialState, {
	showContinueOffer: (_state, facts: ContinueOfferFacts, openedAt: number): ContinueOfferState => ({
		facts,
		openedAt,
	}),
	setContinueOfferFacts: (state, facts: ContinueOfferFacts): ContinueOfferState =>
		state.facts === undefined ? state : { ...state, facts },
	hideContinueOffer: (state): ContinueOfferState => (state.facts === undefined ? state : initialState),
});

/** The continue offer as the panel draws it: its facts (undefined: not on screen) and when it opened. */
export const selectContinueOffer = (state: { continueOffer: ContinueOfferState }) => state.continueOffer;
/** The continue offer's panel is on screen. */
export const selectContinueOfferShown = (state: { continueOffer: ContinueOfferState }) =>
	state.continueOffer.facts !== undefined;
