import type { MCPClientManager } from "@mcpjam/sdk";
import { describe, expect, it, vi } from "vitest";
import { linearWb } from "../environments/linear-wb.js";

const RATE_LIMITED = new Error(
  'Error POSTing to endpoint (HTTP 429 Too Many Requests): {"error":"temporarily_unavailable","error_description":"Linear API rate limit exceeded. Please retry later."}',
);
const ok = { content: [{ type: "text", text: "{}" }] };
const row = {
  task_id: "0",
  task_name: "Task",
  assigned_to_email: "yuki@atlas.com",
  list_name: "Backlog",
  due_date: "2023-11-30",
  board: "Design",
};

function fakeManager(outcomes: Array<Error | unknown>) {
  const executeTool = vi.fn(async () => {
    const next = outcomes.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  return { executeTool, typed: { executeTool } as unknown as MCPClientManager };
}

describe("Linear WB rate limit", () => {
  it("waits and retries a call Linear rate-limited", async () => {
    vi.useFakeTimers();
    const { executeTool, typed } = fakeManager([RATE_LIMITED, RATE_LIMITED, ok]);
    const restored = linearWb.restore(typed, [{ key: "G2O-1", row, current: undefined }]);
    await vi.advanceTimersByTimeAsync(90_000);
    await expect(restored).resolves.toEqual([]);
    vi.useRealTimers();
    expect(executeTool).toHaveBeenCalledTimes(3);
  });

  it("does not retry other errors", async () => {
    const { executeTool, typed } = fakeManager([new Error("Issue not found")]);
    await expect(linearWb.restore(typed, [{ key: "G2O-1", row, current: undefined }])).resolves.toEqual(["G2O-1"]);
    expect(executeTool).toHaveBeenCalledTimes(1);
  });
});
