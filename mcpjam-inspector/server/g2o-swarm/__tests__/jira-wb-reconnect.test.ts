import type { MCPClientManager } from "@mcpjam/sdk";
import { describe, expect, it, vi } from "vitest";
import { jiraWb } from "../environments/jira-wb.js";

const text = (value: unknown, isError = false) => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }],
  ...(isError ? { isError: true } : {}),
});
const EXPIRED = "Cloud id: 4c328cd3 isn't explicitly granted by the user.";

function fakeManager(results: unknown[]) {
  const manager = {
    executeTool: vi.fn(async () => results.shift()),
    disconnectServer: vi.fn(async () => undefined),
    connectToServer: vi.fn(async () => undefined),
  };
  return { manager, typed: manager as unknown as MCPClientManager };
}

describe("Jira WB connection", () => {
  it("waits, reconnects and retries while Atlassian refuses calls", async () => {
    vi.useFakeTimers();
    const { manager, typed } = fakeManager([
      text({ message: EXPIRED }, true),
      text({ message: EXPIRED }, true),
      text([{ id: "cloud-1", url: "https://xiumiao19.atlassian.net" }]),
    ]);
    const restored = jiraWb.restore(typed, []);
    await vi.advanceTimersByTimeAsync(45_000);
    await expect(restored).resolves.toEqual([]);
    vi.useRealTimers();
    expect(manager.executeTool).toHaveBeenCalledTimes(3);
    expect(manager.connectToServer).toHaveBeenCalledTimes(2);
    expect(manager.disconnectServer).toHaveBeenCalledWith("jira_wb");
    expect(manager.connectToServer).toHaveBeenCalledWith("jira_wb", expect.objectContaining({ url: expect.stringContaining("mcp.atlassian.com") }));
  });

  it("retries a call that timed out", async () => {
    vi.useFakeTimers();
    const executeTool = vi
      .fn()
      .mockRejectedValueOnce(new Error("Request timed out"))
      .mockResolvedValueOnce(text([{ id: "cloud-1", url: "https://xiumiao19.atlassian.net" }]));
    const manager = { executeTool, disconnectServer: vi.fn(), connectToServer: vi.fn() };
    const restored = jiraWb.restore(manager as unknown as MCPClientManager, []);
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(restored).resolves.toEqual([]);
    vi.useRealTimers();
    expect(executeTool).toHaveBeenCalledTimes(2);
  });

  it("gives up after the last retry", async () => {
    vi.useFakeTimers();
    const { manager, typed } = fakeManager(Array.from({ length: 5 }, () => text({ message: EXPIRED }, true)));
    const restored = jiraWb.restore(typed, []);
    const settled = expect(restored).rejects.toThrow("explicitly granted");
    await vi.advanceTimersByTimeAsync(225_000);
    await settled;
    vi.useRealTimers();
    expect(manager.executeTool).toHaveBeenCalledTimes(5);
  });

  it("does not reconnect for other errors", async () => {
    const { manager, typed } = fakeManager([text({ message: "Rate limited" }, true)]);
    await expect(jiraWb.restore(typed, [])).rejects.toThrow("Rate limited");
    expect(manager.connectToServer).not.toHaveBeenCalled();
  });

  it("offers a fresh connection before each wave", async () => {
    const { manager, typed } = fakeManager([]);
    await jiraWb.reconnect?.(typed);
    expect(manager.disconnectServer).toHaveBeenCalledTimes(1);
    expect(manager.connectToServer).toHaveBeenCalledTimes(1);
  });
});
