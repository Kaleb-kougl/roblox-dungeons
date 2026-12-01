# Silver top-up: the right pack when you are short

Status (2026-11-27): **built (TU0-TU7), not run in Studio**, on branch `silver-topup` (from `continue` @ `6965d959`).
Owner calls answered 2026-11-27 (below). Pending: TU8, the owner's Studio check. Numbers marked *(tune)* are starting
points. Task prefix **TU**, decisions **TUD**.

Goal: when a player goes to buy an item they cannot afford, in the Armory or on the character screen's locked Archer
card (any locked character's card since docs/MAGE.md MG6 / MG7: the Mage's too), a `Get N Silver` button opens Roblox's purchase prompt for the **smallest Silver pack that covers the shortfall**.
Once the Silver lands, the item's own buy button is ready and the player buys it as usual.

**This amends docs/SILVER_SHOP.md SHD5**, which rules out "shortfall prompts" and keeps every Robux sale but the
continue off the character screen, lobbies and run over. Get Silver itself is unchanged; the top-up is a second, narrower
way to buy the same four packs, shown only on an item the player is looking at to buy.

## Owner calls (answered 2026-11-27)

| # | Question | Answer |
|---|---|---|
| OC1 | Once the Silver lands, does the item buy itself? | **No: arm it.** The button turns back into the item's own `Hold to buy` (with its tier 6+ confirm); the player buys it (TUD3) |
| OC2 | Where does the top-up appear? | **The Armory's three tabs and the character screen's locked Archer card** |
| OC2b | Which character screen openings show it? | **Every one except the tutorial outro** (`Start my first run`): Play solo, the Daily, a lobby's Ready, Again at run over, the dev panel (TUD5) |
| OC3 | No single pack covers the shortfall | **Offer the Hoard** (the largest pack), with `Still N to go` (TUD1) |
| OC4 | The button's label | **The Robux price on the button** (`Get 150 Silver` + the Robux icon and `20`), so it reads as real money before Roblox's prompt (TUD2) |
| OC5 | The covering pack's price is loading or failed | **`...` / `Unavailable`**; never a bigger pack instead |
| OC6 | Press or hold? | **A plain press (tap / click / the pad's A)**; Roblox's prompt is the confirm (TUD4) |

## The pack rule *(tune)*

`shortfall = price - balance`. Offer the smallest shown pack with `silver >= shortfall`, compared by Silver (never by
Robux, which Roblox may vary by region). If none covers it, offer the largest shown pack (the Hoard) and say how much is
still missing. The Silver left over stays in the wallet.

With an empty wallet (tier prices 40 / 80 / 150 / 300 / 600 / 1,200 / 2,500 / 5,000; packs 150 / 450 / 1,000 / 2,500):

| Item price (tier) | Shortfall at 0 Silver | Pack offered | After it lands |
|---|---|---|---|
| 40 (1), 80 (2), 150 (3) | 40 / 80 / 150 | Pouch 150 | buyable; 110 / 70 / 0 left over |
| 300 (4: the Archer, Prospector III) | 300 | Purse 450 | buyable; 150 left over |
| 600 (5: Deep Flask II, Plating) | 600 | Chest 1,000 | buyable; 400 left over |
| 1,200 (6) | 1,200 | Hoard 2,500 | buyable; 1,300 left over |
| 2,500 (7) | 2,500 | Hoard 2,500 | buyable; 0 left over |
| 5,000 (8) | 5,000 | Hoard 2,500 (`Still 2500 to go`) | still 2,500 short: the button offers a Hoard again |

With some Silver the pack shrinks: the Archer at a balance of 160 is 140 short, so a Pouch.

Notes for the owner:

- **Tier 8 takes two purchases** from an empty wallet (OC3). Each is its own press with its own price on the button
  and its own Roblox prompt; nothing starts the second one automatically.
- **Tier 6 has no close pack**: a 1,200 item at 0 Silver needs a Hoard (a Chest leaves it 200 short), so 1,300 is left
  over. Worth looking at the jump from the Chest (1,000) to the Hoard (2,500); changing the packs is
  docs/SILVER_SHOP.md's call, not this doc's.

## What exists and is reused

| Piece | Today | Where |
|---|---|---|
| Poor rows | `ArmoryRow.state` `poor` with `toGo`; the detail hides the buy button (`buy: "none"`) and shows `(140 to go)` | shared/view/menu armory.ts, cosmetics.ts |
| The buy hold | `BuyHold` (0.4 s), the tier 6+ confirm, then `actions.armoryBuy(itemId)`; the server reads the price and answers `poor` if short | ArmoryScreen.tsx, ArmoryCosmetics.tsx |
| The Archer card | `characterLockState`: `locked` with `canBuy` (the `Unlock 300` hold in place) or `need` (`Need 140 more`); every card keeps room for its lock row | shared/view/menu characterLock.ts, CharacterScreen.tsx |
| Character screen origins | `CharacterScreenOrigin` `solo` / `daily` / `outro` / `dev` / `lobby` / `runOver` | shared/view/menu character.ts |
| Packs and products | `SILVER_PACKS`, `shownSilverProducts(game.GameId)`; four live products under GameId 10773051289 | shared/wallet shop.ts |
| Purchase flow | `SilverShopFlow`: one purchase at a time; `PromptProductPurchaseFinished` only moves pending; the `wallet` push's `purchase` settles it | shared/view/menu silverShop.ts, SilverShopController |
| Prices | `GetProductInfoAsync` once a session, on the first Get Silver open; Studio's `KV_FakeShop` prices | SilverShopController |
| Receipts | One receipt router for packs and the continue (CND11); idempotent through the wallet's `PurchaseId` ring (SHD2); grants whether or not the buyer is still here (SHD4) | server SilverShopService, shared/wallet receipts.ts |
| Entry guard | `scripts/check-silver-shop-entry.test.js`: only `SilverBalance` opens the panel | scripts |
| Funnel | `SilverShop` event: step / from (`armory`, `mainMenu`) / pack | shared/wallet shopAnalytics.ts |

**Nothing on the server changes.** The top-up buys an ordinary pack through the ordinary receipt path. The item is
then bought by the player's own hold, the same `walletBuy` as today. The wallet doc, receipts, prices, the ladder and
the catalogue stay as they are.

## Player experience

### In the Armory

```
 ARMORY                                                   Silver 160 [+]
 [ Upgrades ] [ Unlocks ] [ Cosmetics ]
  Vigor I        40            |  ARCHER
  Prospector I   80            |  Tier 4
> Archer        300 (140 to go)|  A second character: bow, longer roll.
  ...                          |  300  (140 to go)
                               |  [ Get 150 Silver   R 20 ]     <- press
                               |  Covers it, 10 Silver left over
```

- **Who sees it:** a `poor` row, with the wallet loaded and the shop on in this universe (`silverShopEntryShown`), and
  `SILVER_TOPUP.enabled`. Never on a Robux-only cosmetic (it has its game pass button), a maxed or owned item. While a
  buy or another Silver purchase is in progress the button reads busy; while the offered pack's price is loading or
  failed it reads `...` / `Unavailable` and cannot be pressed (OC5).
- **Press** the button (OC6): Roblox's own prompt for the pack opens. It is the only confirm; no hold and no
  `Spend N Silver?` before it, because nothing is spent from the wallet yet.
- **Bought:** the button reads `Adding Silver...`; when the push lands the balance rolls up (`sfx.silver.gain`) and the
  row turns `affordable`: the detail shows the usual `Hold to buy` and the line `Silver added: hold to buy`. Holding it
  (with the tier 6+ confirm) buys the item exactly as today (`Buying...`, `sfx.shop.buy`, `Bought Archer`).
- **Still short** (a tier 8 item after a Hoard): the row stays poor and the button offers the next pack, again by
  press.
- **Cancelled** in Roblox's prompt: nothing changes; the button reads `Get 150 Silver` again.
- **Slow grant:** after 15 s, `Your Silver is on its way` under the button. If the Armory is closed before the Silver
  lands, it still lands (a toast, as today).
- Pad: the top-up button takes the Buy button's place in the focus order; A presses it; `CorePromptGuard` keeps the
  menus off the pad while Roblox's prompt is up. Touch and portrait: the same detail sheet.

### On the character screen's Archer card

```
  +-----------+  +-----------+
  |  KNIGHT   |  |  ARCHER   |
  |           |  |  locked   |
  |           |  | 300       |
  |           |  | Need 140 more
  |           |  | [Get 150 Silver  R 20]
  +-----------+  +-----------+
```

- The lock row keeps `Need 140 more` and gains the top-up button under it, by the same rules as the Armory (loaded
  wallet, shop on, price known, nothing pending).
- **Shown on every opening except the tutorial outro** (OC2b): Play solo, the Daily, a lobby's Ready, Again at run over,
  the dev panel. Right after the tutorial, the card reads `Need N more` as today.
- Once the Silver lands, the card turns `canBuy`: the usual `Unlock 300` hold, then Confirm as today.
- In a lobby the screen is the member's own; the prompt does not change Ready or hold up anyone else.

### What still never happens

- No top-up in a run, in the draft, at a death, in the tutorial (the outro included) or anywhere but the Armory's
  detail and the Archer card.
- No pop-up the player did not ask for: the button opens nothing until pressed.
- No item bought by a Robux purchase: the Silver lands, the player buys (TUD3).
- No "best value", no countdown, no animation on the button.

## Design

### Shared, pure

- **`topUpPack(shortfall, packs?)`** (shared/wallet shop.ts): `{ pack, covers, leftover, stillShort }` for the smallest
  shown pack with `silver >= shortfall`, else the largest shown pack with `covers: false` and `stillShort = shortfall -
  pack.silver`; undefined for a shortfall of 0 or less.
- **Armory detail** (shared/view/menu armory.ts, cosmetics.ts): `ArmoryBuyAction` gains `topUp`. `ArmoryDetail` gains
  `topUp?: { packId, silver, covers, leftover, stillShort }`, filled for a poor row when the shop is on. `armoryDetail`
  takes a `shopOn` flag (it stays pure; the screen passes `silverShopEntryShown` and `SILVER_TOPUP.enabled`).
  Affordable rows are unchanged (the hold and the confirm).
- **Archer card** (shared/view/menu characterLock.ts): the `locked` state gains `topUp?` (the same shape) when
  `need > 0` and the shop is on; `characterTopUpShown(origin)` is false only for `outro`.
- **Flow** (shared/view/menu silverShop.ts):
  - `SilverShopPending` gains `target?: { itemId, level }` (which item's button shows the pending state).
  - `shopTopUp(f, packId, productId, target, now)`: like `shopPrompt`, but the panel does not need to be open;
    refused while another purchase is pending.
  - `shopPurchaseArrived` settles a top-up like a panel purchase; with a target and the Armory or character screen still
    showing it, the grant shows as `Silver added: hold to buy` instead of a toast.
  - `topUpButton(topUp, prices, flow, target, now)`: the button's state and text (`ready` with the price, `loading`,
    `unavailable`, `busy`, `adding`, `onItsWay`) and whether it presses.

### Client

(Planned shape; what was built takes a `SilverTopUpOffer`: see "As built".)

- `SilverShopController.topUp(itemId, level, packId, from)`: the pack's product (or `silverShopFakeBuy` under
  `KV_FakeShop`), `PromptProductPurchase`, pending with the target. No buy follows the grant.
- `ensurePrices()`: the existing price read, also run when the Armory opens and when the character screen shows a
  locked card (one read a session, shared with the panel).
- `HudController` menu action `silverTopUp(itemId, level, packId, from)`. `ArmoryScreen`, `ArmoryCosmetics` and
  `CharacterScreen` draw the top-up button (a `MenuButton` with `onActivated`, no `BuyHold`) and the
  `Covers it, N Silver left over` / `Still N to go` line under it.

### Theme and l10n

New keys in `shared/theme/silverShop.ts` (already spread last into `REQUIRED_STRING_KEYS`, inside a function, so no new
top-level local):

| Key | English |
|---|---|
| `silver.shop.topUp` | `Get {silver} Silver` |
| `silver.shop.topUpLeft` | `Covers it, {silver} Silver left over` |
| `silver.shop.topUpExact` | `Covers it` |
| `silver.shop.topUpShort` | `Still {silver} to go` |
| `silver.shop.topUpReady` | `Silver added: hold to buy` |

The price, `...`, `Unavailable`, `Adding Silver...` and `Your Silver is on its way` reuse today's keys. English in the
placeholder manifest, `l10n/context.json` entries, the pinned tails updated. No new sound or ui id (the Robux icon is
SH10's).

### Telemetry

- `SilverShopFrom` gains `armoryItem` and `characterCard` (the funnel's `prompted` / `bought` / `cancelled` / `settled`
  steps from a top-up). `SILVER_SHOP_FROMS` is the server's check list, so `readSilverShopReport` accepts them with no
  server code change.
- The item bought afterwards is already logged by `ArmoryPurchase`.
- Field budget rechecked by the `analyticsCatalog` spec (5,614 of 8,000 combinations before this, 5,684 after;
  SilverShop 7 x 5 x 5 = 175).
- Watch: top-up share of all pack sales; cancel rate at the prompt; how often a top-up is followed by the item's buy
  in the same session; top-ups by tier, by kind and by character screen origin (lobby, run over); top-ups by accounts in
  their first 3 runs.

### Guards

`scripts/check-silver-shop-entry.test.js` gains: only `ArmoryScreen.tsx`, `ArmoryCosmetics.tsx` and `CharacterScreen.tsx`
call `actions.silverTopUp(`; only `HudController` calls `silverShop.topUp(`. The panel's four existing rules stay as they
are. A spec holds `characterTopUpShown("outro")` false.

### Changed and not changed

- **No sim, dungeon, lockstep, hash, replay, fixture, score or leaderboard change.** `DAILY.ruleset` unchanged.
- **No wallet doc, receipt, product, price, ladder or catalogue change. No server change** beyond the shared report
  list it already reads.
- **Kill switch:** `SILVER_TOPUP.enabled` (true); false hides every top-up button and changes nothing else.

## As built (2026-11-27)

Built by three tracks on branch `silver-topup` (shared core; client; docs), then an independent review of the whole
diff and a fix pass. No server, sim or wallet doc change.

### Shared (pure, specced)

- **shared/wallet:** `topUpPack(shortfall, packs?)` -> `SilverTopUpPack` `{ pack, covers, leftover, stillShort }`
  (undefined for a shortfall of 0 or less, NaN, or no shown pack); `SILVER_TOPUP` `{ enabled: true }` (config.ts).
  Telemetry: `SilverShopPanelFrom` (`armory` / `mainMenu`), `SilverTopUpFrom` (`armoryItem` / `characterCard`),
  `SilverShopFrom` their union; `SILVER_SHOP_PANEL_FROMS`, `SILVER_TOPUP_FROMS`, `SILVER_SHOP_FROMS` (the server's
  check list). The panel's `shopOpen` / `flow.from` take only the panel's two.
- **shared/view/menu silverShop.ts:**
  - Offers: `SilverTopUpTarget` `{ itemId, level, from }`, `SilverTopUpOffer` (the pack shape plus its target),
    `topUpShopOn(status)` (= `silverShopEntryShown` and `SILVER_TOPUP.enabled`), `topUpOffer`, `sameTopUpTarget`
    (item and level, not `from`), `topUpPacks(status, gameId)` (under `KV_FakeShop` the packs with a fake price, else
    the packs with a product in this universe: the one place the pack list is chosen).
  - Flow: `SilverShopPending.target`, `SilverShopAdded.target`; `shopTopUp` (no open panel needed, refused while any
    purchase is pending); `shopReportFrom` (the target's `from`, else the panel's); `shopPurchaseArrived(..., targetShown)`
    (no toast when the target is on screen); `shopAddedStep` / `shopAddedExpired` (a panel card shows a grant for
    `addedShowSec`, the item's ready line lasts `topUpReadySec`); `shopPendingTimeout` (a prompt Roblox never answers is
    dropped after `promptTimeoutSec` 120 s, a bought purchase with no grant after `boughtTimeoutSec` 60 s with the
    on-its-way toast; a late grant still lands); `topUpButton` (state ready / loading / unavailable / busy / adding /
    onItsWay, label, price, note, `pressable`: only `ready`); `topUpReadyShown`; `pendingTopUpShown` /
    `shownTopUpTargets`.
  - **`TopUpPressGate`** (review finding 1): `ready` when the button turns pressable, `idle` when it stops, `began` for
    a press on the button; `accept()` only for a press that began after it became ready.
  - Tunables `SILVER_SHOP_VIEW.topUpReadySec` 10, `promptTimeoutSec` 120, `boughtTimeoutSec` 60 *(tune)*.
- **topUp.ts:** `topUpOfferNow(status, target, packs)`: the offer rebuilt from the item's row (or the Archer's lock) and
  the current balance, so a press never acts on a stale render.
- **armory.ts / cosmetics.ts:** `ArmoryBuyAction` `topUp`; `armoryTopUp`; `armoryDetail(row, s, shopOn, packs)` and
  `cosmeticDetail(..., shopOn, packs)`: a poor row with `shopOn` gets `buy: "topUp"` and the offer; affordable rows and
  Robux-only items unchanged. Layout: `ARMORY_SCREEN.topUpButton` 280 x 40, `armoryTopUpWidth`, `armoryBuyRows`.
- **characterLock.ts / character.ts:** `characterLockState(id, status, shopOn, packs)` (`locked.topUp`),
  `characterTopUpShown(origin)` (false only for `outro`), `characterTopUpRoom`; `CHARACTER_VIEW.topUpButton`,
  `topUpNoteRows`, `topUpPreviewPx` and `characterTopUpHeight`; the card and layout heights take an optional `topUp`.
- **Theme:** `SILVER_SHOP_KEYS` `topUp`, `topUpLeft`, `topUpExact`, `topUpShort`, `topUpReady` (English in the
  placeholder manifest; `l10n/context.json` with length limits 18 / 40 / 24 / 24 / 32). `REQUIRED_STRING_KEYS` 693 ->
  698.
- Specs: `wallet/shopTopUp`, `view/menu/topUp`, `topUpFlow`, `topUpGuards`, additions to `shopAnalytics`,
  `analyticsCatalog`, `theme/silverShop`, `character`, `fit`.

### Client

- `SilverShopController`: `topUp(offer)` refuses with the shop off, a price not ready, a purchase pending, a target not
  shown or an offer `topUpOfferNow` no longer gives; then `shopTopUp`, a `prompted` report from the target, Roblox's
  prompt (or the fake buy). `buy` and `topUp` share one private prompt path; existing log lines keep their text (one
  new `[SilverShop] TOPUP:` line through `clientLogger`). `ensurePrices` (the panel's read, once a session) runs when the
  Armory opens with the shop on or the character screen (not the outro) shows a top-up. The tick runs the timeouts.
- Store `silverShop.shown` (per `from`, set by the screens through the `topUpShown` action): the Armory publishes its
  focused item at its next level, the character screen its locked cards (never from the outro). The grant's toast is
  skipped only when the pending target is among them (review finding 2).
- Menu action `silverTopUp(offer)`; `SilverTopUp.tsx`: `useSilverTopUp()`, `TopUpButton` (its own key and name
  `TopUp`, own ref, the press gate), the note and the ready line, `useSelectionHandoff` (the pad's selection moves
  between `Buy` and `TopUp`, and from the Archer's `TopUp` to `Unlock` when the Silver lands).
- `ArmoryScreen` / `ArmoryCosmetics`: the top-up in the Buy button's place; the hold never starts on it. `CharacterScreen`:
  a fixed-height top-up room under every card's lock row while needed (kept for the visit, so cards never shrink), the
  Archer's button and a one-line note, or the ready line.
- `MenuButton` (`client/ui/hud/primitives.tsx`) gained an optional `lead` (text before the Robux icon).
- Entry guard: callers of `.silverTopUp(` only ArmoryScreen / ArmoryCosmetics / CharacterScreen (both the Armory and
  the character screen must call it); `silverShop.topUp(` only in HudController.

### Deviations

- **Character previews shrink while the top-up room shows** (row 100 px, compact 36 px; portrait stays 96): with full
  previews the 693 x 320 phone overflowed at 100 % and 125 % and a 720p console dropped to 0.95. Look at the compact
  36 px preview in Studio.
- **The Archer card's note is one line that shrinks to fit** (keeps the room small).
- **No Silver item is tier 8 today**: the 5,000 cosmetics are the Robux-only Prismatics, so the Hoard fallback (OC3) is
  built and specced but reached by no current item.

### Review (2026-11-27)

An independent review of the diff found: (1) a held `Hold to buy` press could open Roblox's prompt on release when the
buy left the next level short (the top-up reused the Buy button's Instance) -> its own Instance and `TopUpPressGate`;
(2) the toast was skipped by screen, not by target -> `silverShop.shown`; (3) a pending purchase never timed out ->
`shopPendingTimeout`; (4) the press trusted the last render -> `topUpOfferNow`; (5) a panel card showed a top-up grant
for 10 s -> `addedShowSec`; (7) the Archer card lost the pad selection -> the handoff; (8) two fit tests claimed more
than they checked -> renamed / fixed. All fixed and specced.

### Verify as run (2026-11-27, the VM)

typecheck, lint, format:check, check:docs, docs:check, check:assets, check:autolocalize, check:kvnames, test:art (364),
test:checks (70), test:l10n (36), l10n:check, build (with `NODE_OPTIONS=--max-old-space-size=3300`: the VM's 4 GB runs
out at Node's default heap), check:locals (none at or above 185), facts:check: all pass. Lune: shared/view/menu (354),
wallet (199), theme (833), l10n (46), onboarding (106), view/hud (671), view/fx (522), view/codex (76), view/silver (29),
run/silverCensus, run/serviceRules: all pass. Not run: the rest of the spec suite (one CI shard of twelve outlasts the
VM's 3-minute command limit); CI runs it.

## Tasks

Each step is a commit; specs next to the code; `npm run verify` before each.

- [x] **TU0. Owner calls.** Answered 2026-11-27 (above).
- [x] **TU1. `topUpPack`.** -> Verify: the table above, shortfall 0 / negative / exactly a pack / one over a pack /
  over the largest (the Hoard, `stillShort`); retired packs never offered; compared by Silver.
- [x] **TU2. Armory detail and the Archer card.** `topUp`, `ArmoryDetail.topUp`, `shopOn`; `characterLockState`'s
  `topUp`, `characterTopUpShown`. -> Verify: poor + shop on -> top-up; shop off, unavailable wallet, Robux-only, maxed,
  owned -> as today; affordable rows unchanged (the hold, the tier 6+ confirm); the outro -> no button; every existing
  armory / cosmetics / characterLock spec passes untouched.
- [x] **TU3. Flow.** `shopTopUp`, `target`, `topUpButton`, the settle without a toast. -> Verify: press -> bought ->
  push -> the row turns affordable, nothing bought; cancelled -> nothing; push before finished; a second press while
  pending refused; screen closed -> toast; a tier 8 item after a Hoard offers the next pack; the panel's existing flow
  specs pass untouched.
- [x] **TU4. Theme and l10n.** -> Verify: contract / placeholder / vale specs, pinned tails, `l10n:check`,
  `check:locals`; the longest translated button text fits the Armory's 200 px button and the Archer card's lock row.
- [x] **TU5. Client.** Controller `topUp`, `ensurePrices`, the action, the Armory detail panes and the Archer card. ->
  Verify: typecheck / lint / build; the entry guard; fit specs (phone, portrait) for the Armory detail with the top-up
  line and for the character screen with the button.
- [x] **TU6. Telemetry.** `armoryItem`, `characterCard`. -> Verify: catalogue budget spec; `readSilverShopReport`
  accepts the new values and still refuses unknown ones.
- [x] **TU7. Docs.** This file (as built); docs/SILVER_SHOP.md (SHD5 amended: the top-up, its two places and the
  character screen's origins); the decision log; the CLAUDE.md row; docs/README.md; `npm run tasks:open`.
- [ ] **TU8. [owner] Studio check** (below), then one real top-up on the published place.

## Studio check

1. `KV_FakeShop` unset, no products: poor rows and the Archer card look as today (`N to go`, `Need N more`).
2. `KV_FakeShop = "20,55,115,265"`, 160 Silver: the Archer row shows `Get 150 Silver  20`, `Covers it, 10 Silver left
   over`. Press: `Adding Silver...`, the balance to 310, `Silver added: hold to buy`; nothing bought yet. Hold: `Bought
   Archer`, 10 left.
3. A tier 6 cosmetic at 0 Silver: press -> the Hoard; after it lands, the hold asks `Spend 1200 Silver?`.
4. A tier 8 cosmetic at 0 Silver: `Get 2500 Silver`, `Still 2500 to go`; after it lands, a second Hoard is offered, by
   press only.
5. The character screen at 160 Silver from Play solo, the Daily, a lobby's Ready, Again at run over and the dev panel:
   the Archer card's button. From the tutorial outro: `Need 140 more` only.
6. Published place, products configured: prices from Roblox on the buttons; cancel Roblox's prompt: nothing changes.
7. Buy, then close the Armory before the push: a toast, the Silver there.
8. Pad only: A on the top-up, Roblox's prompt takes the pad, focus returns to the button, then to `Hold to buy` once
   the Silver lands. Touch upright and landscape on the smallest phone, the Armory and the character screen.
9. A run, a death, the draft, the tutorial: no top-up anywhere.
10. Hold `Hold to buy` on Vigor I at 60 Silver and keep holding after `Bought`: Vigor II turns into `Get 150 Silver`,
    and releasing opens **nothing** (the press gate); a fresh press opens the prompt. Same with the pad's A.
11. Pad: on the Archer card, a selected `Get 150 Silver` hands the selection to `Unlock` once the Silver lands; in the
    Armory, the selection moves between `Hold to buy` and the top-up both ways.
12. Top up, then switch tab before the grant lands: a toast (the item is not on screen). The two pending timeouts are
    specced, not hand-tested.
13. Look first at: an accidental tap (Roblox's prompt must catch it), the character screen in a lobby while others
    ready, and the button text in long translations.

## Decisions

- **TUD1. The smallest pack that covers the shortfall**, compared by Silver; when none covers it, the largest pack with
  `Still N to go` (owner, OC3). One pack per press; nothing starts a second purchase.
- **TUD2. The price is on the button** (OC4): the player sees it costs Robux before Roblox's prompt opens.
- **TUD3. A Robux purchase never buys the item** (owner, OC1): the Silver lands, the item's own hold (and tier 6+
  confirm) is ready, the player buys it. Receipts stay exactly as SHD2 / SHD4 describe and only ever add Silver.
- **TUD4. A plain press opens the prompt** (owner, OC6); Roblox's prompt is the only confirm. The Silver hold and
  confirm stay on the item buy, where Silver is spent.
- **TUD5. Amends SHD5** (owner, OC2 / OC2b): the top-up shows on the Armory's poor items and the character screen's
  locked Archer card, the latter on every opening but the tutorial outro (so a lobby's Ready and Again at run over too).
  The Get Silver panel still opens from the two balances only; nothing appears in a run, the draft, at a death or in the
  tutorial.
- **TUD6. Off by config** (`SILVER_TOPUP.enabled`), with nothing else depending on it.

## Risks

- **Pressure on young players.** The button sits where a player who wants something is looking, and the character
  screen comes before every run (OC2b), including Again at run over. Mitigations: the price on the button (TUD2), the
  tutorial outro left out, Roblox's prompt, no auto-buy (TUD3). Watch the character screen's share of top-ups and
  top-ups in the first 3 runs; levers: `SILVER_TOPUP.enabled`, or leave out the `runOver` / `lobby` origins.
- **Accidental taps** (OC6): one tap opens a purchase prompt. Roblox's prompt is the guard; watch the cancel rate.
- **Tier 8 takes two Hoards** from an empty wallet (OC3), and tier 6 leaves 1,300 over: both may read as upselling. See
  the notes under the pack rule.
- **Double prompts.** One purchase at a time (the existing pending rule), and the button reads busy.

## Sources

- docs/SILVER_SHOP.md (SHD2, SHD4, SHD5, SHD8), docs/CONTINUE.md (CND8, CND11), docs/SILVER.md (the ladder, SV18 the
  Archer unlock), docs/ARCHER.md (the character screen).
- MarketplaceService: https://create.roblox.com/docs/reference/engine/classes/MarketplaceService
- Developer products: https://create.roblox.com/docs/production/monetization/developer-products
