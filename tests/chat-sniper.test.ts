import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldRetainDelete } from "../src/plugins/chat-sniper/index";

test("retains a valid deleted message for history", () => {
  assert.equal(shouldRetainDelete({ id: "123", content: "original", is_deleted: false }, { is_deleted: true }, false), true);
});

test("does not retain missing, already deleted, or ignored self messages", () => {
  assert.equal(shouldRetainDelete(undefined, { is_deleted: true }, false), false);
  assert.equal(shouldRetainDelete({ id: "123", content: "original", is_deleted: true }, { is_deleted: true }, false), false);
  assert.equal(shouldRetainDelete({ id: "123", content: "original", sender: { id: "me" } }, { is_deleted: true }, true, "me"), false);
});
