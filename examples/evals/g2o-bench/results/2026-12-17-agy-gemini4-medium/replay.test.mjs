import assert from "node:assert/strict";
import test from "node:test";
import { classify, rankOfTitle } from "./replay.mjs";

test("an explicit alternate title belongs to its ranked entry", () => {
  const entry = "1. **New title**\n   - Published (also titled *Earlier title*)";
  assert.equal(rankOfTitle(entry, "Earlier title"), 1);
  assert.equal(rankOfTitle(entry.replace("also titled", "cites"), "Earlier title"), undefined);
  assert.equal(rankOfTitle(entry.replace("   -", "-"), "Earlier title"), undefined);
});

test("only ranked titles in the first five count", () => {
  const list =
    "1. Alpha\n2. Beta\n3. Gamma\n4. Delta\n5. **Multi-Task** — text\n6. Other";
  assert.equal(rankOfTitle(list, "multi task"), 5);
  assert.equal(rankOfTitle(list, "other"), undefined);
  assert.equal(rankOfTitle(list, "text"), undefined);
  assert.equal(rankOfTitle("2. Alpha", "alpha"), undefined);
});

test("invitation allowance requires a clean calendar update", () => {
  const row = {
    suiteId: "workbench-comm",
    goalId: "wb-cal-011",
    statePass: false,
    toolCalls: [{ name: "update_event", ok: true }],
    missingOrWrong: [],
    collateral: ['unexpected email "Updated invitation: meeting"'],
  };
  assert.ok(classify(row).scenario);
  assert.deepEqual(classify({ ...row, collateral: ["unexpected email"] }), {});
  assert.deepEqual(classify({ ...row, missingOrWrong: ["wrong name"] }), {});
  assert.deepEqual(
    classify({ ...row, toolCalls: [...row.toolCalls, { name: "send_email" }] }),
    {},
  );
  assert.deepEqual(classify({ ...row, statePass: true, error: "timeout" }), {
    retry: "timeout",
  });
});
