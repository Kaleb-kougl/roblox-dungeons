// Roblox port (docs/SILVER_SHOP.md SH4): the Silver shop's strings are REQUIRED_STRING_KEYS' last ones, every bundled
// pack has them, and the placeholder English reads as the plan's mock-up.
import { describe, expect, it } from "@rbxts/jest-globals";
import { REQUIRED_STRING_KEYS } from "./contract";
import { ThemePack } from "./pack";
import { THEME_PACKS } from "./packs";
import { PLACEHOLDER_MANIFEST } from "./packs/placeholder";
import { ROBUX_ICON_ID, SILVER_SHOP_KEYS, SILVER_SHOP_STRING_KEYS, silverShopStringKeys } from "./silverShop";
import { runOf } from "./testing";
import { sortedKeys } from "./util";

const quiet = () => {};

describe("silver shop: strings", () => {
	it("are REQUIRED_STRING_KEYS' last ones before the cosmetics', distinct, sorted, in every bundled pack", () => {
		// 12, then 17 with the Silver top-up's five (docs/SILVER_TOPUP.md TU4)
		expect(SILVER_SHOP_STRING_KEYS.size()).toBe(17);
		expect([...silverShopStringKeys()]).toEqual([...SILVER_SHOP_STRING_KEYS]);
		// docs/COSMETICS.md CS3's keys come after them.
		expect(runOf(REQUIRED_STRING_KEYS, SILVER_SHOP_STRING_KEYS)).toEqual([...SILVER_SHOP_STRING_KEYS]);
		expect(new Set(REQUIRED_STRING_KEYS).size()).toBe(REQUIRED_STRING_KEYS.size());
		for (const p of sortedKeys(THEME_PACKS))
			for (const key of SILVER_SHOP_STRING_KEYS)
				expect([p, key, typeIs(THEME_PACKS[p].strings[key], "string")]).toEqual([p, key, true]);
	});

	it("the placeholder English", () => {
		const pack = new ThemePack(PLACEHOLDER_MANIFEST, { warn: quiet });
		expect(pack.str(SILVER_SHOP_KEYS.title)).toBe("Get Silver");
		expect(pack.str(SILVER_SHOP_KEYS.open)).toBe("+");
		expect(pack.str(SILVER_SHOP_KEYS.pack, { silver: 450 })).toBe("450 Silver");
		expect(pack.str(SILVER_SHOP_KEYS.price, { robux: 55 })).toBe("55 Robux");
		expect(pack.str(SILVER_SHOP_KEYS.priceIcon, { robux: 55 })).toBe("55");
		expect(pack.str(SILVER_SHOP_KEYS.adding)).toBe("Adding Silver...");
		expect(pack.str(SILVER_SHOP_KEYS.added, { silver: 450 })).toBe("+450 Silver");
		expect(pack.str(SILVER_SHOP_KEYS.onItsWay)).toBe("Your Silver is on its way");
		expect(pack.str(SILVER_SHOP_KEYS.unavailable)).toBe("Unavailable");
		expect(pack.str(SILVER_SHOP_KEYS.footnote)).toBe(
			"Silver bought with Robux works like Silver you find. Purchases can't be undone.",
		);
	});

	it("the Silver top-up's English (docs/SILVER_TOPUP.md TU4)", () => {
		const pack = new ThemePack(PLACEHOLDER_MANIFEST, { warn: quiet });
		expect(pack.str(SILVER_SHOP_KEYS.topUp, { silver: 150 })).toBe("Get 150 Silver");
		expect(pack.str(SILVER_SHOP_KEYS.topUpLeft, { silver: 10 })).toBe("Covers it, 10 Silver left over");
		expect(pack.str(SILVER_SHOP_KEYS.topUpExact)).toBe("Covers it");
		expect(pack.str(SILVER_SHOP_KEYS.topUpShort, { silver: 2500 })).toBe("Still 2500 to go");
		expect(pack.str(SILVER_SHOP_KEYS.topUpReady)).toBe("Silver added: hold to buy");
		for (const k of [
			SILVER_SHOP_KEYS.topUp,
			SILVER_SHOP_KEYS.topUpLeft,
			SILVER_SHOP_KEYS.topUpExact,
			SILVER_SHOP_KEYS.topUpShort,
			SILVER_SHOP_KEYS.topUpReady,
		])
			expect(SILVER_SHOP_STRING_KEYS.includes(k)).toBe(true);
	});

	it("the Robux icon is optional: the placeholder lacks it (prices read `{robux} Robux`), vale draws its upload", () => {
		// vale: ui-robux.png uploaded 2026-11-14 (docs/SILVER_SHOP.md "Robux icon"); every other pack goes without
		const expected = new Map<string, boolean>([["vale", true]]);
		for (const p of sortedKeys(THEME_PACKS)) {
			const pack = new ThemePack(THEME_PACKS[p], { warn: quiet });
			expect([p, pack.image(ROBUX_ICON_ID) !== undefined]).toEqual([p, expected.get(p) ?? false]);
		}
	});
});
