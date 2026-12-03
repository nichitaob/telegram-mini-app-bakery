import assert from "node:assert/strict";
import { test } from "node:test";

import { signInitData, verifyInitData } from "../server/initData.ts";

const TOKEN = "123456:TEST-token";
const now = Date.UTC(2026, 10, 29, 12);
const fields = { auth_date: String(now / 1000 - 60), query_id: "AAE", user: JSON.stringify({ id: 42, first_name: "Ana" }) };

test("accepts data signed for this bot", () => {
  assert.equal(verifyInitData(signInitData(fields, TOKEN), TOKEN, 86400, now)?.first_name, "Ana");
});

test("rejects a changed user id", () => {
  const signed = new URLSearchParams(signInitData(fields, TOKEN));
  signed.set("user", JSON.stringify({ id: 1, first_name: "Ana" }));
  assert.equal(verifyInitData(signed.toString(), TOKEN, 86400, now), null);
});

test("rejects a signature made with another token, and stale data", () => {
  assert.equal(verifyInitData(signInitData(fields, "999:other"), TOKEN, 86400, now), null);
  assert.equal(verifyInitData(signInitData(fields, TOKEN), TOKEN, 30, now), null);
});
