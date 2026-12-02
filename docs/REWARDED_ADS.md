# Rewarded video ads: a continue for watching an ad (plan, as built)

Status (2026-12-02): **built headless** on branch `rewarded-ads` (RV1-RV8): the rules are specced, the services, the
controller and the panel are typechecked and built only. **Nothing has run in Studio, and no real ad has been shown.**
The switch is **on** (`CONTINUE_ADS.enabled`, owner 2026-12-02): once this is live the game asks Roblox for an ad at
every solo death, and the button appears as soon as Roblox serves one, which needs the Creator Hub setup (RV10). Depends on docs/CONTINUE.md CN12 (that client has not run in Studio either). Source:
Roblox's [Rewarded video ads](https://create.roblox.com/docs/en-us/production/promotion/rewarded-video-ads) page and
the `AdService` reference, read 2026-12-02. Owner answers (2026-12-02): ads yes; **the continue is an option on every
solo run-ending death, Robux and ad alike** (revision 2: the Robux offer's gates are gone); no daily cap; `Exclude
likely spenders` off for now. Task prefix **RV**, decisions **RVD**.

Goal: every solo endless death can be continued, by paying Robux or by watching an ad: `Continue · 15 Robux`,
`Watch an ad` (when Roblox has one) and `Give up`. A finished ad stands the player back up exactly as a purchase does.

Both parts are live as soon as the branch is: the Robux offer on every death, and the ad wherever Roblox serves one.

Roblox requires an ad's reward to be **a developer product that is normally sold for Robux**, and delivers it as a
receipt for that product. The Continue (`3734794311`) is such a product and its receipt already saves one continue in
the wallet, which the open offer then uses. So: the client checks an ad is available -> the player presses
`Watch an ad` -> the server shows the ad with the Continue product as its reward -> Roblox sends the product's
receipt, marked `ProductPurchaseChannel.AdReward` -> **the existing receipt handler saves a continue** -> the
existing wallet push -> the existing `continueRun` -> the knight stands.

Four rules:

- **The receipt is the only grant.** `ShowRewardedVideoAdAsync` answering `ShowCompleted` moves the panel to
  `Getting you up...` and nothing else. The continue comes from the receipt, once per `PurchaseId` (CND2). A finished
  ad whose run is gone is a saved continue (CND5).
- **No sim, validator, board or wallet-doc change.** One a run, ranked solo endless only, the boards take the first
  death's score (CND4, CND6). No hash moves; `DAILY.ruleset` is unchanged.
- **Roblox decides who sees ads.** The ad button exists only when `GetAdAvailabilityNowAsync` answered `IsAvailable`.
- **No gate on the score or the account.** The stat gate (50 % of the best) and the 5-paid-runs rule are withdrawn for
  both buttons (owner, 2026-12-02): every death of a run that can continue gets the offer. This amends
  docs/CONTINUE.md CND1 and CND8 for the ad button and withdraws CND7 and OC12; Silver still never buys a continue.

## What Roblox requires

| Requirement (Roblox's page) | Here |
|---|---|
| Experience: public, questionnaire approved, **at least 2,000 unique visitors a month on average**; publisher 13+, ID verified, 2-step on | Owner, RV0: Creator Hub's Eligibility page. Not eligible = no ads |
| A clear user action before each ad | A press on the armed `Watch an ad` button (0.6 s arm, as Continue) |
| A disclosure of the reward and what earns it, before each trigger | The button and the line under it: `Watch a short ad to continue this run` |
| Reward only for a completed view, issued at once | The receipt -> saved continue -> used by the open offer |
| The reward is a developer product sold for Robux in the game | The Continue product, sold on the same panel |
| No randomized reward, no Robux, no economy inflation | One fixed continue; one a run; none banked (RVD5); boards rank the first death |
| Not a forced progress gate | `Give up`, B and the restart key, as before |
| Check availability close to showing; one check covers one ad | One check on the death's frame; a failed ad is not offered again in that offer |

Not stated on the page and still unknown (RV0): whether ads serve in Studio, Roblox's own frequency caps, which
devices and ages are eligible, whether the game's audio is muted for the ad, whether `BindReceiptHandler` receives ad
receipts.

## Owner calls

| # | Question | Built as |
|---|---|---|
| OC1 | Ads at all | **Answered: yes** |
| OC2 | Which deaths show the offer | **Answered: every solo run-ending death**, for the Robux button and the ad button alike. "A run that can continue" is unchanged: ranked solo endless, its one continue unused, the Options switch on, the wallet loaded |
| OC3 | A daily cap | **Answered: none** |
| OC4 | An ad while a continue is saved | No (unanswered; RVD5): `Use saved continue`, no ad button |
| OC5 | Button order | Continue, the ad, Give up, one size (unanswered) |
| OC6 | Creator Hub's `Exclude likely spenders` | **Answered: off for now** |
| OC7 | The Options switch | `Continue offer: Off` hides both buttons (unanswered) |
| OC8 | The Daily, co-op, a second continue | No change: none |

## Player experience

Every solo death of a run that can continue: `[ Continue · 15 Robux ] [ Watch an ad ] [ Give up ]` and the disclosure
under them; without an available ad, the two buttons of docs/CONTINUE.md. The stat is honest with no 50 % floor
(`31% of your best · 2960 to go`; with no best yet `Floor 1 · your first record`; with a best that did not load, no
stat row). Where no continue can be bought (Roblox's price was not read, none saved) and an ad is available:
`[ Watch an ad ] [ Give up ]`.

| When | What happens |
|---|---|
| a solo death, ads on, none saved | the client asks Roblox once whether an ad is available |
| the death | the panel opens after 0.8 s, as docs/CONTINUE.md; the ad button is there once the answer is yes |
| no price read and none saved | the panel opens only if the answer is yes by 0.8 s; a no ends at once; otherwise a plain run over |
| `Watch an ad` (armed) | the server shows the ad; the world is already still; nothing on the panel reacts |
| watched | `Getting you up...`, then the knight stands as after a purchase |
| closed early, interrupted, not ready, no answer in 90 s | back to the panel; the ad button reads `No ad right now` and is disabled |
| watched, no receipt in 20 s | run over and the toast `Your continue is saved for next time` |

## As built

### Wallet and receipts (RV1, RV2)

- `shared/wallet/continueAds.ts`: `CONTINUE_AD_PLACEMENTS` (game id -> placement id; empty), `continueAdStatusFields`,
  `parseFakeAd` / `fakeAdReceipt`, `continueAdProblem`, `adShowResultName`, `continueAdEvent`. `CONTINUE_ADS` in
  config.ts: `enabled` true, `rate` 4 / 60 s, `watchTimeoutSec` 90, `fakeSeconds` 3.
- `readSilverReceipt` reads `ProductPurchaseChannel` (the enum item or its name): `SilverReceipt.channel = "ad"`.
  `receiptRoute` and `applyContinuePurchase` are unchanged: an ad's receipt saves one continue like a purchase's. The
  audit entry says `channel: "ad"` and no Robux.
- `WalletStatus` gains `continueAds`, `continueAdFake`, `continueAdPlacement`. **The wallet doc is unchanged.**

### Server (RV4)

- Remote `continueAd({ requestId, runId })` -> `continueAdResult({ requestId, runId, completed, result })`, on
  SilverShopService (it now takes RunSessionService). Limiter first (`CONTINUE_ADS.rate`), then `continueAdProblem`:
  ads on, `RunSessionService.continueRunProblem` (the player's open solo session of that id, a world with continues,
  under its maximum, no `continueRun` in flight), no ad already showing, no saved continue. The server cannot see the
  death yet (its submission is held), so an ad watched at any other moment banks one continue at most.
- Then `AdService:CreateAdRewardFromDevProductId(product)` and `ShowRewardedVideoAdAsync(player, reward,
  placementId)` in a `pcall`; the `ShowAdResult` name goes back. No grant.
- `saveContinue` logs `grantedAd` (a purchase: `granted`) and the `Purchase` event. Log lines: `AD`, `AD_FAILED`.
- Studio: `KV_FakeAd` = `off` / `noFill` / `ok` / `fail`, optionally with seconds (`ok 3`): the availability answer
  and the show are faked; a watched fake sends a fake ad receipt through `saveContinue`.

### Flow (RV3)

`shared/play/continueOffer.ts`: `death(now, eligible, adOnly)`; `adAvailability(available)` (the offer's first answer
counts); an `adOnly` offer without an available ad by `openDelaySec` ends as the new ending `noAd`; phase `watching`
between `offered` and `waiting`; `pressAd` (effect `ad`, `adRequestId`), `adFinished`; the wallet's push during
`watching` is used at once; `watchTimeoutSec`. `giveUp` / `restart` do nothing while the ad is up; `cancel` still ends.

### Client (RV5, RV6)

- `shared/view/hud/continueOffer.ts`: `continueOfferEligible` is now only the Options switch, a ranked solo run with a
  continue left, the wallet loaded, and a saved continue or a known price (`ContinueOfferInput` lost `stat`,
  `runsPaid`, `forced`). `continueOfferKind`: `full` wherever eligible; `adOnly` where the run can continue, nothing
  can be bought and ads are on; else `none`. `continueStat` is always defined (no 50 % floor, a first-record line on
  any floor, kind `none` when the best is not known). `continuePanelView` with `buyShown`, `ad`, `adHint`;
  `CONTINUE_VIEW.wideWidth` 600 for three buttons. Removed: `offerMinFraction`, `firstRecordFloor`,
  `newAccountRuns`, `forcedContinueStat`, and the Studio switch `KV_ContinueDebug` (it had nothing left to force).
- `ContinueController`: `askAd` on the death's frame (`GetAdAvailabilityNowAsync(Enum.AdFormat.RewardedVideo)` in a
  `pcall`, dropped if another death was handled since; the fake answers at once), `watchAd`, `onAdResult`. An ad-only
  death that already knows there is no ad never holds the run.
- `ContinuePanel`: two or three buttons (stacked when narrow), the disclosure line, no stat row for kind `none`;
  `RegisterAdOpportunityAsync` / `UnregisterAdOpportunity` on the ad button while it can be pressed.
- Strings `continue.ad`, `continue.adHint`, `continue.adNone` (17 `continue.*` now), with l10n context.

### Telemetry (RV7)

- `ContinueOffer`: client steps `adShown`, `adPressed`, `adCompleted`, `adFailed`; server step `grantedAd`; stat kind
  `none`.
- New custom event `ContinueAd` (42 names): field01 the `ShowAdResult` name, `Error`, or the refusal code; value the
  seconds the show took. A rate-limited request is answered and not logged.
- docs/SHOP_ANALYTICS.md PU6: `Purchase` kind and item `continue`, currency `robux` or `ad`.

### Changed from the plan

- **`grantedAd` is its own step** rather than a field on `granted` (field02 of `ContinueOffer` is the stat).
- **No music duck.** `AudioController.duckFor` cannot be released early; whether Roblox mutes the game is RV0's.
- **Revision 2 (owner, 2026-12-02): the Robux offer lost its gates too**, so the ad-only panel is now the rare case
  (no price read), not every ungated death.
- **Not built:** fit specs for the three-button panel (the Continue panel has none; RV9 checks it by eye), the
  translations of the three strings (the cloud table, as every new string).

## Tasks

- [ ] **RV0. [owner + spike] Confirm the unknowns.** Creator Hub > Monetization > Ads > Eligibility. Then on the
  published place: does an ad serve in Studio; does the ad receipt reach the `BindReceiptHandler` filter or only
  `ProcessReceipt`; the receipt's fields; how long `GetAdAvailabilityNowAsync` takes against the 0.8 s window; whether
  the game's audio is muted; pad and touch during the ad; `ShowInterrupted` when the app is backgrounded; whether the
  Rewarded Video settings take the existing Continue product.
- [x] **RV1. Config and status.** `wallet/continueAds.spec.ts`.
- [x] **RV2. Receipt reader and route.** `wallet/continueAds.spec.ts`; `wallet/receipts.spec.ts` untouched.
- [x] **RV3. Flow.** `play/continueOffer.ad.spec.ts`; `play/continueOffer.spec.ts` untouched.
- [x] **RV4. Server.** `continueAdProblem` specced; the service is not headless.
- [x] **RV5. Offer rules, panel view and strings.** `view/hud/continueOffer.ad.spec.ts`.
- [x] **RV6. Controller and panel.** Typechecked and built only.
- [x] **RV7. Telemetry and PU6.** The catalogue spec (42 names).
- [x] **RV8. Docs.** This file, the CLAUDE.md row, docs/README.md, the decision log, `KV_FakeAd`'s registry entry.
- [ ] **RV9. [owner] Studio check** (below), after docs/CONTINUE.md CN12.
- [ ] **RV10. [owner] Creator Hub.** Ads > Settings: Rewarded Video serving on, the `Continue` product selected,
  `Exclude likely spenders` off; Ads > Placements: a placement for the continue offer, its id into
  `CONTINUE_AD_PLACEMENTS`.
- [ ] **RV11. [owner] Turn it on.** Done 2026-12-02: `CONTINUE_ADS.enabled` true (and its spec). Open: one real ad
  on a phone and on desktop on the published place, then a week of numbers.

## Studio check

1. `KV_FakeContinue = "15"`, `KV_FakeWallet = "500"`, `KV_FakeAd = "ok 3"`: die on floor 1 of a first run. Three
   buttons, `Floor 1 · your first record` and the disclosure. Press `Watch an ad`: 3 s, `Getting you up...`, the
   knight stands; score and boons intact.
2. `KV_NewBestDebug = "score:2000"`, die at 600: `30% of your best · 1400 to go`, all three buttons.
   `KV_FakeContinue` unset in an unpublished place (no price): the two-button ad panel.
3. `KV_FakeAd = "fail 2"`: back to the panel, `No ad right now` greyed out, Give up still works.
4. `KV_FakeAd = "noFill"` or unset: Continue and Give up only. With no price either: no panel; run over at the usual
   moment with its jingle.
5. Watch, then die again in the same run: no offer. Several runs in a row, an ad each: every one works.
6. A saved continue held: `Use saved continue` and Give up on any death, no ad button.
7. Mash attack through the death: no ad starts. R on the panel: an instant restart.
8. The Options switch off, the Daily, a party, the tutorial: nothing.
9. Pad only (focus starts on Continue; on the ad button of an ad-only panel); touch upright and landscape on the smallest phone;
   three buttons at 600 px.
10. Published place (RV11): a real ad to the end; one closed early; the app backgrounded mid-ad; the audit entry reads
    `channel: ad`; buy a Robux continue and a Silver pack afterwards.

## Decisions

- **RVD1. The reward is the existing Continue developer product**; an ad's receipt saves a continue through the
  existing handler.
- **RVD2. The receipt is the only grant**; `ShowCompleted` grants nothing.
- **RVD3. No gameplay or validation change**; an ad continue is a continue.
- **RVD4. The ad button shows on every solo death of a run that can continue** (owner, 2026-12-02), only on
  `IsAvailable`.
- **RVD5. No daily cap** (owner, 2026-12-02); no ad while a continue is saved.
- **RVD6. One availability check per offer, on the death's frame**; an ad-only death with no answer in 0.8 s is a
  plain run over; a failed ad is not offered again in that offer.
- **RVD7. `Exclude likely spenders` off** (owner, 2026-12-02), revisited when there is spending.
- **RVD8. Amends CND1 and CND8** for the ad button; Silver still buys no continue.
- **RVD9. The continue is offered on every solo run-ending death** (owner, 2026-12-02): docs/CONTINUE.md CND7 (the
  stat gate) and OC12 (no offer in an account's first 5 paid runs) are withdrawn for the Robux button too. Still one a
  run, ranked solo endless only, never the Daily or co-op (CND4), behind the Options switch (OC11).

## Risks

- **Not eligible.** Under 2,000 monthly visitors there are no ads at all.
- **A slower retry loop** (docs/RUN_RECAP.md RRD6): every solo death's first death now shows the panel before
  `Again`, ads or no ads. Kept small by: R restarting at once, B giving up, the Options switch. Watch time-to-next-run.
- **A Robux prompt and an ad for children at every death, from the first run.** The stat gate and the 5-run rule,
  the two mitigations docs/CONTINUE.md listed for this, are gone (RVD9). What is left: no timer, equal buttons, the
  Options switch, Roblox's parental spending controls and its ad eligibility. Check Roblox's guidelines before CN11.
- **Every run continued once.** Boards rank the first death; personal records and Silver per run rise.
- **Ad receipts may not reach the filtered handler** (RV0). Fallback: the same `onReceipt` behind `ProcessReceipt`.
- **Watched but nothing delivered.** The receipt is late: the toast, then a saved continue.
- **Untested client on top of an untested client** (CN12, then RV9).

## Later

- A daily cap, if the numbers ask for one (a wallet counter written with the ad receipt).
- An ad as a run's second continue; an ad continue in co-op.
- Rewarded ads for Silver (docs/SILVER_SHOP.md), if the Rewarded Video settings take more than one product.
- A music duck for the ad, if Roblox does not mute the game.
