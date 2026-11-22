// docs/CONTINUE.md CN5: saved continues in the wallet doc. A receipt saves one once per PurchaseId, a run takes one once
// per key, an unused one goes back once; none of it moves Silver; the fields survive an older codec's `extra`.
import { describe, expect, it } from "@rbxts/jest-globals";
import {
	CONTINUE_PRODUCTS,
	CONTINUE_WALLET,
	MemoryWalletStore,
	ROBLOX_DUNGEONS_GAME_ID,
	WalletBook,
	applyContinuePurchase,
	applyContinueReturn,
	applyContinueUse,
	continueProductFor,
	continueStatusFields,
	continueUseKey,
	decodeWalletDoc,
	emptyWalletDoc,
	encodeWalletDoc,
	fakeContinueReceipt,
	isContinueProduct,
	parseFakeContinue,
	savedContinues,
	silverPack,
	walletBalance,
	walletDocsEqual,
	walletStatusOf,
	walletTransaction,
	type ContinueProductTable,
	type SilverReceipt,
	type WalletDoc,
	type WalletStore,
} from "shared/wallet";

const DAY = 316;
const ME = 11;
const keyOf = (id: number) => `u_${id}`;
const PRODUCTS: ContinueProductTable = new Map([[77, 9001]]);

function receipt(purchaseId: string, productId = 9001): SilverReceipt {
	return { purchaseId, playerId: ME, productId };
}

function ok(r: ReturnType<typeof applyContinueUse>): WalletDoc {
	expect(r.ok).toBe(true);
	return r.doc as WalletDoc;
}

/** A store whose write commits, then the call errors (the server died before answering Roblox). */
class CommitThenCrash implements WalletStore {
	readonly inner = new MemoryWalletStore();
	crash = true;
	get(key: string): unknown {
		return this.inner.get(key);
	}
	update(key: string, transform: (stored: unknown) => unknown): void {
		this.inner.update(key, transform);
		if (this.crash) error("server shut down", 0);
	}
}

describe("the product table", () => {
	it("the game's universe sells the continue's product; an unknown universe sells none", () => {
		expect(continueProductFor(ROBLOX_DUNGEONS_GAME_ID)).toBe(3734794311);
		expect(CONTINUE_PRODUCTS.size()).toBe(1);
		expect(continueStatusFields(ROBLOX_DUNGEONS_GAME_ID, undefined)).toEqual({ continueProduct: 3734794311 });
		expect(continueStatusFields(1, undefined)).toEqual({});
	});

	it("a universe with a product sells it; another product or universe is not ours", () => {
		expect(continueProductFor(77, PRODUCTS)).toBe(9001);
		expect([isContinueProduct(77, 9001, PRODUCTS), isContinueProduct(77, 9002, PRODUCTS)]).toEqual([true, false]);
		expect(isContinueProduct(78, 9001, PRODUCTS)).toBe(false);
		expect(continueStatusFields(77, undefined, PRODUCTS)).toEqual({ continueProduct: 9001 });
	});

	it("the Studio fake: off sells none, a price sells a fake one; junk is no fake", () => {
		expect(parseFakeContinue("off")).toEqual({ on: false });
		expect(parseFakeContinue(" 15 ")).toEqual({ on: true, robux: 15 });
		for (const junk of ["", "0", "-3", "15,20", "abc", 15]) expect(parseFakeContinue(junk)).toBeUndefined();
		expect(continueStatusFields(77, { on: false }, PRODUCTS)).toEqual({});
		expect(continueStatusFields(0, { on: true, robux: 15 })).toEqual({ continueFakePrice: 15 });
		expect(fakeContinueReceipt(ME, { on: true, robux: 15 }, "abcd1234", 2)).toEqual({
			purchaseId: "studioc_11_abcd1234_2",
			playerId: ME,
			productId: 0,
			robuxSpent: 15,
		});
		expect(fakeContinueReceipt(ME, { on: false }, "abcd1234", 2)).toBeUndefined();
		expect(fakeContinueReceipt(ME, undefined, "abcd1234", 2)).toBeUndefined();
	});
});

describe("the transforms", () => {
	it("a receipt saves one continue once per PurchaseId and never moves Silver", () => {
		const start = emptyWalletDoc();
		start.earned = 300;
		start.bought = 150;
		start.spent = 40;
		const a = ok(applyContinuePurchase(start, receipt("p-1")));
		expect([savedContinues(a), a.receipts, walletBalance(a)]).toEqual([1, ["p-1"], walletBalance(start)]);
		expect([a.earned, a.bought, a.spent]).toEqual([300, 150, 40]);
		expect(savedContinues(start)).toBe(0); // the input is untouched
		const dup = applyContinuePurchase(a, receipt("p-1"));
		expect([dup.ok, dup.ok ? "" : dup.reason]).toEqual([false, "duplicate"]);
		const b = ok(applyContinuePurchase(a, receipt("p-2")));
		expect([savedContinues(b), b.receipts]).toEqual([2, ["p-1", "p-2"]]);
		const bad = applyContinuePurchase(a, receipt(""));
		expect(bad.ok ? "" : bad.reason).toBe("badPurchaseId");
	});

	it("the receipt ring is the Silver packs' ring: a pack's PurchaseId is a duplicate for a continue too", () => {
		const t = walletTransaction(undefined, {
			kind: "silverPurchase",
			receipt: receipt("p-9", 3001),
			pack: silverPack("pouch"),
		});
		const dup = applyContinuePurchase(t.doc, receipt("p-9"));
		expect(dup.ok ? "" : dup.reason).toBe("duplicate");
		let d = t.doc as WalletDoc;
		for (let i = 0; i < CONTINUE_WALLET.receiptRing + 5; i++) d = ok(applyContinuePurchase(d, receipt(`c-${i}`)));
		expect(d.receipts!.size()).toBe(CONTINUE_WALLET.receiptRing);
		expect([savedContinues(d), d.bought]).toEqual([CONTINUE_WALLET.receiptRing + 5, 150]);
	});

	it("a use takes one, once per key; none saved refuses", () => {
		const none = applyContinueUse(emptyWalletDoc(), "run-a#1");
		expect(none.ok ? "" : none.reason).toBe("noContinue");
		const one = ok(applyContinuePurchase(emptyWalletDoc(), receipt("p-1")));
		const used = applyContinueUse(one, "run-a#1");
		expect(used.ok && [used.changed, used.saved]).toEqual([true, 0]);
		const again = applyContinueUse(used.doc, "run-a#1");
		expect(again.ok && [again.changed, again.saved]).toEqual([false, 0]);
		const other = applyContinueUse(used.doc, "run-b#1");
		expect(other.ok ? "" : other.reason).toBe("noContinue");
		const bad = applyContinueUse(one, "");
		expect(bad.ok ? "" : bad.reason).toBe("badContinueKey");
	});

	it("a return gives it back once, and only for a key that took one", () => {
		const one = ok(applyContinuePurchase(emptyWalletDoc(), receipt("p-1")));
		const never = applyContinueReturn(one, "run-a#1");
		expect(never.ok ? "" : never.reason).toBe("notTaken");
		const used = ok(applyContinueUse(one, "run-a#1"));
		const back = applyContinueReturn(used, "run-a#1");
		expect(back.ok && [back.changed, back.saved]).toEqual([true, 1]);
		const twice = applyContinueReturn(back.doc, "run-a#1");
		expect(twice.ok && [twice.changed, twice.saved]).toEqual([false, 1]);
		expect((back.doc as WalletDoc).contUses).toEqual(["run-a#1", "run-a#1#r"]);
	});

	it("the use ring trims oldest first", () => {
		let d = emptyWalletDoc();
		for (let i = 0; i < CONTINUE_WALLET.useRing + 3; i++) {
			d = ok(applyContinuePurchase(d, receipt(`p-${i}`)));
			d = ok(applyContinueUse(d, `run-${i}#1`));
		}
		expect(d.contUses!.size()).toBe(CONTINUE_WALLET.useRing);
		expect(d.contUses![0]).toBe("run-3#1");
	});

	it("continueUseKey: the run id and the continue's number, short enough for the ring with a return's mark", () => {
		expect(continueUseKey("0a1b2c3d-0000-4000-8000-123456789abc", 1)).toBe(
			"0a1b2c3d-0000-4000-8000-123456789abc#1",
		);
		expect(continueUseKey(string.rep("x", 64), 1)).toBeUndefined();
	});
});

describe("the codec", () => {
	it("round trip, status, equality; an old-shaped doc has neither field", () => {
		const d = ok(
			applyContinueUse(
				ok(applyContinuePurchase(ok(applyContinuePurchase(emptyWalletDoc(), receipt("p-1"))), receipt("p-2"))),
				"run-a#1",
			),
		);
		const back = decodeWalletDoc(encodeWalletDoc(d));
		expect([back.continues, back.contUses]).toEqual([1, ["run-a#1"]]);
		expect(walletDocsEqual(back, d)).toBe(true);
		expect(walletDocsEqual(back, ok(applyContinueReturn(d, "run-a#1")))).toBe(false);
		expect(walletStatusOf(back, true, DAY).continues).toBe(1);
		const old = decodeWalletDoc({ v: 1, earned: 40, spent: 0, own: {}, runs: [] });
		expect([old.continues, old.contUses, walletStatusOf(old, true, DAY).continues]).toEqual([
			undefined,
			undefined,
			undefined,
		]);
		const junk = decodeWalletDoc({ v: 1, earned: 0, spent: 0, own: {}, runs: [], continues: -2, contUses: "x" });
		expect([junk.continues, junk.contUses]).toEqual([undefined, undefined]);
	});

	it("composes with a pack receipt and a newer version is never written", () => {
		const t1 = walletTransaction(undefined, { kind: "continuePurchase", receipt: receipt("p-1") });
		const t2 = walletTransaction(t1.write, {
			kind: "silverPurchase",
			receipt: receipt("p-2", 3001),
			pack: silverPack("pouch"),
		});
		const t3 = walletTransaction(t2.write, { kind: "continueUse", key: "run-a#1" });
		expect([t3.ok, t3.continues, walletBalance(t3.doc)]).toEqual([true, { saved: 0, changed: true }, 150]);
		const t4 = walletTransaction(t3.write, { kind: "continueUse", key: "run-a#1" });
		expect([t4.ok, t4.write, t4.continues]).toEqual([true, undefined, { saved: 0, changed: false }]);
		const newer = walletTransaction({ v: 2, continues: 3 }, { kind: "continueUse", key: "run-a#1" });
		expect([newer.ok, newer.reason, newer.write]).toEqual([false, "newerVersion", undefined]);
	});
});

describe("WalletBook", () => {
	it("a receipt saves once across a commit-then-crash redelivery, whether or not the wallet loaded", () => {
		const store = new CommitThenCrash();
		const first = new WalletBook(store, { keyOf, retry: { attempts: 1, baseDelaySeconds: 0 } }).continuePurchase(
			ME,
			receipt("p-1"),
		);
		expect([first.decision, first.reason]).toEqual(["NotProcessedYet", "failed"]);
		store.crash = false;
		const book = new WalletBook(store, { keyOf });
		const redelivered = book.continuePurchase(ME, receipt("p-1"));
		expect([redelivered.decision, redelivered.reason, redelivered.saved]).toEqual([
			"Processed",
			"duplicate",
			undefined,
		]);
		expect(savedContinues(decodeWalletDoc(store.inner.get(keyOf(ME))))).toBe(1);
	});

	it("use and return through the book: the read copy follows; a failed store answers not ok", () => {
		const store = new MemoryWalletStore();
		const book = new WalletBook(store, { keyOf });
		book.load(ME);
		expect(book.continuePurchase(ME, receipt("p-1")).saved).toBe(1);
		expect(book.status(ME, DAY).continues).toBe(1);
		expect(book.continueUse(ME, "run-a#1")).toEqual({ ok: true, changed: true, saved: 0 });
		expect(book.continueUse(ME, "run-a#1")).toEqual({ ok: true, changed: false, saved: 0 });
		expect(book.status(ME, DAY).continues).toBeUndefined();
		expect(book.continueUse(ME, "run-b#1")).toEqual({ ok: false, changed: false, reason: "noContinue" });
		expect(book.continueReturn(ME, "run-a#1")).toEqual({ ok: true, changed: true, saved: 1 });
		expect(book.continueReturn(ME, "run-a#1")).toEqual({ ok: true, changed: false, saved: 1 });
		expect(book.status(ME, DAY).continues).toBe(1);
		const broken = new CommitThenCrash();
		const failing = new WalletBook(broken, { keyOf, retry: { attempts: 1, baseDelaySeconds: 0 } });
		expect(failing.continueUse(ME, "run-a#1")).toEqual({ ok: false, changed: false, reason: "failed" });
	});
});
