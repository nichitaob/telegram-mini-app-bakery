import assert from "node:assert/strict";
import { test } from "node:test";

import { cartReducer, pickupSlots, total } from "../src/cart.ts";

test("same item and size stack, a different size is a new line", () => {
  let c = cartReducer([], { type: "add", itemId: "flat", optionId: "s" });
  c = cartReducer(c, { type: "add", itemId: "flat", optionId: "s" });
  c = cartReducer(c, { type: "add", itemId: "flat", optionId: "l" });
  assert.deepEqual(c.map((l) => [l.optionId, l.qty]), [["s", 2], ["l", 1]]);
  assert.equal(total(c), 36 * 2 + 44);
});

test("removing the last one drops the line", () => {
  assert.deepEqual(cartReducer([{ itemId: "esp", qty: 1 }], { type: "remove", itemId: "esp" }), []);
});

test("pickup starts after the prep time on the quarter hour and stops before closing", () => {
  const s = pickupSlots(9 * 60 + 7); // 09:07
  assert.equal(s[0], "09:30");
  assert.equal(s.at(-1), "19:45");
  assert.equal(pickupSlots(7 * 60)[0], "07:45"); // before opening: opening + prep
  assert.deepEqual(pickupSlots(19 * 60 + 40), []);
});
