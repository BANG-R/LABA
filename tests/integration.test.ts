import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { command, getState } from "../src/server/pos-service.ts";
import { database } from "../src/server/sqlite.ts";

test("transaksi, idempotensi, snapshot, rollback dan persaingan stok", async () => {
  const before = process.cwd();
  const folder = mkdtempSync(path.join(tmpdir(), "laba-test-"));
  const cloud = process.env.DATABASE_URL;
  const vercel = process.env.VERCEL;
  delete process.env.DATABASE_URL;
  delete process.env.VERCEL;
  process.chdir(folder);
  try {
    const initial = await getState();
    const request = {
      action: "checkout",
      requestKey: "test-001",
      items: [{ productId: 1, quantity: 2 }],
      discount: 8000,
      received: 200000,
      method: "Tunai",
    };
    const r = (await command(request)) as { saleId: number };
    assert.equal((await getState()).sales.length, 1);
    assert.equal((await getState()).products[0].stock, 23);
    await command(request);
    assert.equal((await getState()).sales.length, 1);
    await assert.rejects(
      command({ ...request, received: 300000 }),
      /sudah digunakan/,
    );
    await assert.rejects(
      command({
        ...request,
        requestKey: "test-002",
        items: [{ productId: 1, quantity: 999 }],
      }),
      /Stok/,
    );
    assert.equal((await getState()).sales.length, 1);
    assert.equal((await getState()).products[0].stock, 23);
    await command({
      action: "product",
      id: 1,
      sku: "RT001",
      name: "Kaos Baru",
      category: "Retail",
      price: 120000,
      cost: 60000,
      tracked: true,
    });
    assert.equal((await getState()).sales[0].total, 190000);
    assert.equal((await getState()).sales[0].profit, 80000);
    await command({ action: "refund", saleId: r.saleId });
    assert.equal(
      (await getState()).products[0].stock,
      initial.products[0].stock,
    );
    await assert.rejects(
      command({ action: "refund", saleId: r.saleId }),
      /sudah direfund/,
    );

    await command({
      action: "product",
      sku: "RACE",
      name: "Sisa satu",
      category: "Retail",
      price: 10000,
      cost: 4000,
      tracked: true,
    });
    const product = (await getState()).products.find((p) => p.sku === "RACE")!;
    await command({
      action: "stock",
      productId: product.id,
      quantity: 1,
      reason: "Stok awal pengujian",
    });
    const order = {
      action: "checkout",
      items: [{ productId: product.id, quantity: 1 }],
      discount: 0,
      received: 10000,
      method: "Tunai",
    };
    const competing = await Promise.allSettled([
      command({ ...order, requestKey: "race-a" }),
      command({ ...order, requestKey: "race-b" }),
    ]);
    assert.equal(competing.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(competing.filter((r) => r.status === "rejected").length, 1);
    assert.equal(
      (await getState()).products.find((p) => p.id === product.id)!.stock,
      0,
    );
    const won = competing.find(
      (r) => r.status === "fulfilled",
    ) as PromiseFulfilledResult<{ saleId: number }>;
    const refunds = await Promise.allSettled([
      command({ action: "refund", saleId: won.value.saleId }),
      command({ action: "refund", saleId: won.value.saleId }),
    ]);
    assert.equal(refunds.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      (await getState()).products.find((p) => p.id === product.id)!.stock,
      1,
    );
    const same = await Promise.all([
      command({ ...order, requestKey: "same-request" }),
      command({ ...order, requestKey: "same-request" }),
    ]);
    assert.deepEqual(same[0], same[1]);
    assert.equal(
      (await getState()).products.find((p) => p.id === product.id)!.stock,
      0,
    );
  } finally {
    database().close();
    (globalThis as unknown as { labaDb?: unknown }).labaDb = undefined;
    process.chdir(before);
    if (cloud === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = cloud;
    if (vercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = vercel;
    rmSync(folder, { recursive: true, force: true });
  }
});
