import { test } from "node:test";
import assert from "node:assert/strict";
import { apiError } from "../src/server/api-error.ts";
test("error database tidak mengekspos password atau detail koneksi", () => {
  const error = Object.assign(
    new Error("postgres://user:RAHASIA@database/query"),
    { code: "28P01" },
  );
  const result = apiError(error);
  assert.equal(result.status, 503);
  assert.doesNotMatch(JSON.stringify(result), /RAHASIA/);
  assert.equal(apiError(new Error("SQL detail"), true).status, 503);
});
test("duplikasi dan validasi bisnis tetap dapat ditindaklanjuti", () => {
  assert.equal(
    apiError(Object.assign(new Error("duplicate"), { code: "23505" })).status,
    400,
  );
  assert.equal(
    apiError(new Error("Stok tidak cukup")).error,
    "Stok tidak cukup",
  );
});
