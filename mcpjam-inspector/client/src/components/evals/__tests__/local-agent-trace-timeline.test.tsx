import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { buildAgentSessionTraceEnvelope } from "@/lib/agent-sessions/agent-session-timeline";
import { TraceTimeline } from "../trace-timeline";

vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResizablePanel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResizableHandle: () => null,
}));

it.each([20, 4273])("shows a local assistant reply even without tools or token counts (%i ms)", (duration) => {
  const trace = buildAgentSessionTraceEnvelope([
    { sessionId: "s1", seq: 1, at: 1000, type: "user_message", text: "what is your name?" },
    { sessionId: "s1", seq: 2, at: 1000 + duration - 1, type: "agent_message_chunk", text: "I’m Codex." },
    { sessionId: "s1", seq: 3, at: 1000 + duration, type: "turn_end", stopReason: "end_turn" },
  ]);
  render(<TraceTimeline recordedSpans={trace?.spans} transcriptMessages={trace?.messages} />);
  const rows = screen.getAllByTestId("trace-row");
  expect(rows.some((row) => row.textContent?.includes('User: "what is your name?"'))).toBe(true);
  expect(rows.some((row) => row.textContent?.includes("I’m Codex."))).toBe(true);
});
