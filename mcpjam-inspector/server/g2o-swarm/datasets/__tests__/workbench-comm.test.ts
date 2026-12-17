import { expect, it } from "vitest";
import { loadCommTasks, verifyCommSession } from "../workbench-comm.js";

it("accepts Gmail forwarding prefixes only when the other fields match", () => {
  const task = loadCommTasks().find((row) => row.goal_id === "wb-em-041");
  const truth = task?.ground_truth;
  if (!task || !truth || !("emails" in truth)) throw new Error("Missing forward fixture");
  const expected = truth.emails.created[0];
  const message = { ...expected, key: "forward", subject: expected.subject.replace(/^FW:/, "Fwd:") };
  const fixture = { emails: new Map<string, never>(), events: new Map<string, never>() };
  const verify = (overrides: Record<string, string>) =>
    verifyCommSession({
      task,
      fixture,
      snapshot: { ...fixture, extraEvents: [], extraEmails: [{ ...message, ...overrides }] },
    }).pass;
  expect(verify({})).toBe(true);
  expect(verify({ subject: expected.subject })).toBe(true);
  expect(verify({ subject: "Fwd: unrelated" })).toBe(false);
  expect(verify({ subject: "" })).toBe(false);
  expect(verify({ "sender/recipient": "wrong@example.com" })).toBe(false);
  expect(verify({ body: "wrong" })).toBe(false);
});
