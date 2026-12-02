# Continue: a second life at death, bought with Robux (plan, as built)

Status (2026-11-22): **built headless** on branch `continue` (CN1-CN10): typecheck, lint, the specs and the build are
green. **Nothing has run in Studio.** The developer product exists (id `3734794311`, entered in `CONTINUE_PRODUCTS`
for Roblox Dungeons' universe, owner 2026-11-22), so **once this branch is live the offer is on** and the receipt
handler takes the product: do the Studio pass (CN12) before merging. Owner answers (2026-11-22): **OC2 Robux only**, **OC3 15 Robux**. Every other call
below was built as recommended and is the owner's to change. Task prefix **CN**, decisions **CND**.

Goal: when a solo endless run ends in a death, the player may buy one continue with Robux, stand back up and keep the
same run: same score, floor, boons and seed. The offer leads with **how close this run is to their best**
(`82% of your best · 4120 to go`), the same number the score panel already showed.

Four rules shape everything:

- **A continue is a recorded input, handed out by the server.** The sim brings the player back on a tick whose input
  carries `CONTINUE_BUTTON`, so the run still replays bit for bit. The server's replay rejects a run that used more
  continues than the server handed out (`continue_unpaid`).
- **A receipt becomes a saved continue first.** The receipt's `PurchaseId` and `+1` saved continue are written to the
  wallet doc in one `UpdateAsync`; only then is the receipt answered `Processed` (docs/SILVER_SHOP.md SHD2). Using a
  continue in a run is a second transaction that takes one. Robux cannot be refunded in code, so a continue that was
  paid for and not used **stays saved** and is offered free at the next eligible death.
- **The stat is honest.** It comes from the run's frozen baseline (docs/NEW_BEST.md NBD10) and the sim's true score: a
  floored percent, never without a known best, and no offer at all for a run under half of it.
- **One calm offer.** Once per run, no countdown, `Give up` the same size as `Continue`. This is the first Robux
  prompt inside a run and the first sale at a death, so it **amends docs/SILVER_SHOP.md SHD5** for this one offer.

## Owner calls

| # | Question | Built as | Alternative |
|---|---|---|---|
| OC1 | SHD5 said nothing is sold in a run or at a death. Does the continue offer amend it? | **Built as yes, for this one offer only** (the owner created the product, 2026-11-22); Get Silver stays out of the death screen | |
| OC2 | What pays? | **Answered: Robux only** (CND1) | |
| OC3 | Price | **Answered: 15 Robux**, set in Creator Hub, read from Roblox per player (CND12) | |
| OC4 | How many per run? | One (`ENDLESS_CONTINUES_CONFIG.max`) | Up to 3 |
| OC5 | A continue bought and never used | Kept in the wallet, offered free next time: `Use saved continue` | |
| OC6 | When is it offered? | **Answered 2026-12-02: every solo run-ending death** (docs/REWARDED_ADS.md RVD9). Was: score at least 50 % of the best, or past it, or (no best yet) floor 3 or deeper | |
| OC7 | Does a continued run count? | Personal records: in full. All-time boards: the score at the first death | Counts everywhere; or nowhere |
| OC8 | The Daily | No continues | |
| OC9 | Co-op | Not in v1 | |
| OC10 | How you come back | Where you fell, full hearts / armor / flask / Embers, enemy bullets erased, 2 s invulnerable | Half hearts; the floor's entrance |
| OC11 | Options switch | `Continue offer: On / Off` on the Options screen's first tab, default On | None |
| OC12 | New accounts | **Withdrawn 2026-12-02** (docs/REWARDED_ADS.md RVD9): offered from the first run. Was: no offer until the wallet has paid 5 runs | |
| OC13 | Names | Continue / Give up; `You fell` | |

## Player experience

```
                 +--------------------------------------------+
                 |                 You fell                   |
                 |              Floor 7 · 18790               |
                 |   [=============================-------]   |
                 |      82% of your best · 4120 to go         |
                 |   [ Continue · 15 Robux ]   [ Give up ]    |
                 +--------------------------------------------+
```

| When | What happens |
|---|---|
| the death | plays as today (hurt, death sound); the run is not over yet: no run-over panel, jingle or recap |
| 0.8 s | the panel opens over the dimmed floor and the world holds still |
| 0.6 s after it opens | Continue is armed (an attack mashed through the death does nothing) |
| Continue | Roblox's own purchase prompt; with a saved continue, no prompt |
| bought | `Getting you up...`, then the knight stands where it fell, 2 s invulnerable, no bullets on the floor |
| bought, no answer in 20 s | the run-over panel, and a toast `Your continue is saved for next time` |
| Give up / B | the run-over panel exactly as today, with its jingle |
| the restart key | declines and restarts at once |

Stat row: `82% of your best · 4120 to go` (ember within 10 % of the best); `NEW BEST +3120 · keep it going` (gold)
past it; `Floor 3 · your first record` with no best yet; a second line `One more floor for a new deepest` when the
death was on the deepest floor. No offer: an unknown or unranked baseline, the Daily, a party, the tutorial, dev runs,
`Leave run`, a run's second death, the Options switch off, a wallet that did not load or has paid under 5 runs, no
product (or its price not read) and no saved continue.

## As built

### Sim (CN1, CN2; gameplay, opt-in)

- `shared/sim/continues/continues.ts`: `SimConfig.continues?: { max, invulnTicks }` (`ENDLESS_CONTINUES_CONFIG` 1 /
  120), `SimState.continues { used, lastTick, events }`, hashed in the new **`continues` group, appended last** (after
  `silver`). `continueSoloRun`: `respawnPlayer` in place with the facing kept, `hurtTicks = invulnTicks`, every enemy
  bullet erased except goo and strikes (the power pellet's rule), no score, no rng, not counted in
  `events.bulletsDeleted`.
- `CONTINUE_BUTTON = 131072` (partyData.ts), outside `SIM_BUTTONS` (the lockstep relay refuses it), inside
  `RECORDED_BUTTONS`. `step()` reads it right after the forfeit; a forfeit on the same tick wins; `stepParty` ignores
  it.
- Only a **ranked solo run of the `endless` world** sets the config: `WorldBuildOptions.continues` (the server passes
  it for every session it starts, the client exactly when the server answered its start with a run id) reaches
  `EndlessRunOptions.continues` through the `endless` world's builder alone. `buildEndlessRunConfig(seed)` and
  `buildRunConfig(seed, { world: "endless" })` are unchanged, so an unranked fallback run, the Daily, dev, the
  tutorial, M1 and every party have none: their hashes, every fixture and `DAILY.ruleset` are as before. A ranked solo
  endless run's hash gains the group.

### Validation (CN3, CN6)

- `LiveRun.requestContinue()` steps one neutral tick carrying the bit, clears the death latch, sets
  `continuedThisFrame`. The summary's `died` stays true after a first death (telemetry's latch), on client and server
  alike.
- `SegmentedValidator.grantContinue()` / `continues()`; a continue the server did not hand out rejects the run as
  `continue_unpaid`; `SegmentedRunResult.firstDeathScore` is the score before the first continue's tick.
  `validateRun` (whole-run, unranked) builds its config without continues, so the bit does nothing there; it also
  rejects a used continue outright, should a config ever carry one.

### Wallet and server (CN5, CN6)

- Wallet doc (`v` stays 1): optional `continues` (saved) and `contUses` (the last 32 use / return keys). Ops
  `continuePurchase` (one ring of `PurchaseId`s with the Silver packs), `continueUse` (key `<runId>#<n>`, idempotent),
  `continueReturn` (once per key). None moves Silver. `WalletStatus` gains `continues`, `continueProduct`,
  `continueFakePrice`, `runsPaid`.
- `CONTINUE_PRODUCTS` (game id -> product id): Roblox Dungeons' universe -> `3734794311`. `receiptRoute` / `receiptProductIdsFor`
  (shared/wallet receipts.ts): SilverShopService binds one receipt handler for the packs and the continue (CND11).
- `RunSessionService.continueRun`: limiter first (`CONTINUE_WALLET.rate` 6 / 60 s), `continueRequestProblem` (the
  player's open solo session of that id, a world with continues, under its maximum, no request in flight), one
  `continueUse` transaction, then `validator.grantContinue()` and `continueResult`. A run that ended while the
  transaction ran gives the continue straight back. `conclude` returns every handed-out continue the replay never saw
  used (`unusedContinueKeys`) and posts `firstDeathScore ?? score` to the boards; records and Silver read the whole
  run.
- Studio: `KV_FakeContinue` (`off`, or a price such as `15`) sells a fake continue through the same transform
  (`continueFakeBuy`); `KV_ContinueDebug = "offer"` shows the offer whatever the stat and the account's age.

### Client (CN4, CN7, CN8)

- `shared/play/continueOffer.ts` `ContinueOfferFlow`: idle -> pending -> offered -> prompting -> waiting -> using ->
  resuming, or ended (`declined` / `restarted` / `saved` / `refused` / `cancelled`).
- `shared/view/hud/continueOffer.ts`: `continueStat`, `continueOfferEligible`, `continuePanelView`, `CONTINUE_VIEW`.
- `SimController`: `ContinueGate` (`setContinueGate`). While the flow holds a death, `isRunOver()` is false, the HUD
  snapshot reads `playing`, `isDeathHeld()` is true (the audio mapper skips the wipe's jingle), and once the panel is
  up the frame steps nothing but a pending continue tick. A leave, a new run or the restart key submits the held death
  as a death.
- `ContinueController`: eligibility on the death's frame, Roblox's price once per session at a run start, the prompt,
  `continueRun`, `LiveRun.requestContinue`, the jingle and the saved toast on release, the funnel reports.
- `ContinuePanel` (KV_GameMenu layer), store slice `continueOffer`, `selectMenuShown` counts it; juice setting
  `continueOffer`; strings `continue.*` (14, `shared/theme/continue.ts`, with l10n context).

### Telemetry (CN9)

Custom event `ContinueOffer` (40 of 100 names): field01 the step (shown / prompted / cancelled / bought / usedSaved /
resumed / declined / restarted / saved / refused, and the server's granted), field02 the stat kind, field03 the
percent bucket (`p0` .. `p100`, `none`); value = seconds on the panel. Reject code `continue_unpaid` in the catalogue.

### Changed from the plan

- **Products exist already.** The plan said no developer product existed; the four Silver packs' products are live
  (`SILVER_PRODUCTS`). The router therefore ships into a live handler: its filter gains the continue's product and
  every pack path is exactly as before (receipts.spec).
- **The world still moves for the first 0.8 s.** A dead solo run keeps stepping today (the floor behind the run-over
  panel), so the death's first moments play out and the world holds still only once the panel is up.
- **New accounts are counted by the wallet** (`runsPaid`, the run ring's size), not by a new counter.
- **Not built:** the bar's fill animation and its tick sounds (the bar is drawn at its value); a sound of its own for
  standing up (`sfx.shop.buy` plays); the server run event's `continues` / `scoreAtFirstDeath` fields; a
  `continue_floor` check (the price no longer depends on the floor).
- **The Options row** sits with the juice settings (the Options screen has no Gameplay tab) and its label is a
  `continue.*` string.

## Tasks

- [x] **CN1. Sim.** `sim/continues/continues.spec.ts`.
- [x] **CN2. Run config.** Solo endless only.
- [x] **CN3. LiveRun.** `play/liveRun.continue.spec.ts`.
- [x] **CN4. Offer flow and the run hold.** `play/continueOffer.spec.ts`; SimController's gate is not headless.
- [x] **CN5. Wallet ops and the product table.** `wallet/continues.spec.ts`.
- [x] **CN6. Server.** `wallet/receipts.spec.ts`, `run/serviceRules.spec.ts`; the services are not headless.
- [x] **CN7. Stat and offer rules.** `view/hud/continueOffer.spec.ts`.
- [x] **CN8. Panel and controller.** Typechecked and built only.
- [x] **CN9. Telemetry.** The catalogue budget spec.
- [x] **CN10. Docs.** This file, the CLAUDE.md row, docs/README.md, the decision log.
- [ ] **CN11. [owner] Product and checks.** Done: the `Continue` developer product (id `3734794311`) is in
  `CONTINUE_PRODUCTS`. Open: its icon, description and translations in Creator Hub, the price check (15 Robux), the
  Studio check, then one real purchase on the published place.
- [ ] **CN12. [owner] Studio pass of the client.** None of the panel, the hold, the audio or the prompt has run.

## Studio check

1. `KV_FakeContinue = "15"`, `KV_FakeWallet = "500"`, `KV_ContinueDebug = "offer"`, `KV_NewBestDebug = "score:2000"`:
   die at about 1,700. After 0.8 s the panel reads `85% of your best · 300 to go` and `Continue · 15 Robux`; the world
   is still. Press Continue: the knight stands where it fell, no bullets, 2 s of blink, score and boons intact.
2. Die again in the same run: no offer; the run-over panel with its jingle; the verdict is accepted.
3. Without `KV_ContinueDebug`: die at 600 (30 %): no offer. A fake wallet has paid no runs, so no offer either until
   five runs were paid.
4. `KV_FakeContinue` unset in an unpublished place: no offer anywhere.
5. Mash attack through the death: no prompt opens. R on the panel: an instant restart, no jingle.
6. Give up: the run-over panel as on any death, jingle included, recap and Again as today.
7. Buy, then close the client before standing up; rejoin: the next eligible death reads `Use saved continue`.
8. The Daily, a party run, the tutorial, `Leave run`: no offer.
9. Pad only, touch upright and landscape on the smallest phone, the Options switch off.
10. Published place (after CN11): cancel Roblox's prompt (the panel is back); buy (the revive); the all-time board
    shows the first-death score, the records doc the final one; buy a Silver pack afterwards (the router still pays).
11. Risks first: the pause overlay or the stage cover meeting the panel, the run-over panel flashing before the
    panel, a continue on the same tick as a floor change's segment cut, a posthumous Mortar shell or a Vengeful ring
    landing inside the 2 s, the pad under Roblox's prompt.

## Decisions

- **CND1. Robux only** (owner, 2026-11-22): one developer product; Silver never buys a continue.
- **CND2. A receipt saves a continue in the wallet doc** in the same write as its `PurchaseId`; `Processed` only
  after that.
- **CND3. A continue is an input bit**, handed out by the server and counted by its replay.
- **CND4. One per run, solo endless only, never the Daily or co-op in v1.**
- **CND5. Bought and unused stays saved**, offered free at the next eligible death. No Robux refund in code.
- **CND6. Records take the whole run; the all-time boards take the first death.**
- **CND7. Withdrawn 2026-12-02** (docs/REWARDED_ADS.md RVD9; was: the offer is gated on the stat, 50 % of the best
  or past it). Every solo death of a run that can continue is offered a continue.
- **CND8. No countdown, no shop on the panel, Roblox's prompt is the only confirm**; amends SHD5 for this one offer.
- **CND9. The stat uses the frozen baseline and the true score**; no baseline, no percent.
- **CND10. Full vitals, in place, bullets erased, 2 s invulnerable.**
- **CND11. One receipt router** for every developer product.
- **CND12. 15 Robux** (owner, 2026-11-22), set in Creator Hub; the price shown is always Roblox's, read per player.

## Risks

- **A real-money prompt for children at a death.** Mitigations: the stat gate, no timer, equal buttons, the Options
  switch, no offer in an account's first 5 paid runs, Roblox's parental spending controls. Check Roblox's guidelines
  before CN11.
- **Untested client.** The hold changes when a solo run is "over" for every reader of `isRunOver()`; CN12.
- **Paid and not delivered.** Late receipts and lost runs end as a saved continue (CND2, CND5).
- **A slower retry loop** (docs/RUN_RECAP.md RRD6): most deaths get no offer and R skips it; watch the retry rate.
- **A used continue on a run later rejected** is spent, as the run itself is thrown away; support has the audit store.
- **Version skew at release:** a client built before this change hashes ranked solo endless runs without the
  `continues` group, so its ranked runs are rejected by a new server until it updates, as with every sim change.

Rewarded video ads (docs/REWARDED_ADS.md, 2026-12-02) add a second way to earn the continue, `Watch an ad`, amend
CND1 and CND8 for that button, and withdraw CND7 and OC12: the offer shows on every solo run-ending death. The stat
row, the gates and the Studio check above are as first built; `KV_ContinueDebug` is removed, and docs/REWARDED_ADS.md
has the current rules and Studio check.

## Later

- Co-op: a wipe continue set by the relay in the merged log.
- A second and third continue in one run; the saved count on the main menu.
- The bar's fill animation, a revive sound and FX of its own.
