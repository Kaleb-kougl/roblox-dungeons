/**
 * Barrel for the wallet and the Armory (docs/SILVER.md SV2 / SV3 / SV4 / SV10): the price ladder and the append-only
 * catalogue (catalog.ts), the stored document `KV_Wallet_v1` with its codec and reads (doc.ts), the pure transforms
 * WalletService runs inside UpdateAsync (transforms.ts), the Studio fake (fake.ts), the `wallet` payload (status.ts),
 * the grant plan at the verdict (grants.ts), the economy telemetry builders (analytics.ts) and the Silver shop's packs,
 * receipts, funnel and server rules (shop.ts, shopAnalytics.ts, shopServer.ts; docs/SILVER_SHOP.md) and the Robux-only
 * cosmetics' game passes (passes.ts; docs/COSMETICS.md CSD13), the `Purchase` event of everything bought
 * (purchaseAnalytics.ts; docs/SHOP_ANALYTICS.md), the saved continues (continues.ts; docs/CONTINUE.md) and their
 * rewarded video ads (continueAds.ts; docs/REWARDED_ADS.md). Plain
 * TypeScript, headlessly tested; WalletService is a thin shell around it.
 *
 * @module
 */
export * from "./config";
export * from "./catalog";
export * from "./doc";
export * from "./transforms";
export * from "./fake";
export * from "./status";
export * from "./grants";
export * from "./analytics";
export * from "./book";
export * from "./shop";
export * from "./shopAnalytics";
export * from "./purchaseAnalytics";
export * from "./shopServer";
export * from "./passes";
export * from "./continues";
export * from "./continueAds";
export * from "./continueAnalytics";
export * from "./receipts";
