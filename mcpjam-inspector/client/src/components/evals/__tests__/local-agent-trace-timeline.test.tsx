import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { buildAgentSessionTraceEnvelope } from "@/lib/agent-sessions/agent-session-timeline";
import type { AgentTraceEventBody } from "@/shared/agent-session-trace";
import { TraceTimeline } from "../trace-timeline";

vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  ResizablePanel: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  ResizableHandle: () => null,
}));
vi.mock("@/components/ui/json-editor", () => ({
  ScrollableJsonView: ({ value }: { value: unknown }) => (
    <pre>{JSON.stringify(value)}</pre>
  ),
}));

type Event = Parameters<typeof buildAgentSessionTraceEnvelope>[0][number];
const event = (seq: number, body: AgentTraceEventBody): Event => ({
  sessionId: "s1",
  seq,
  at: seq * 1000,
  ...body,
});
function Timeline({ events }: { events: Event[] }) {
  const trace = buildAgentSessionTraceEnvelope(events);
  return (
    <TraceTimeline
      recordedSpans={trace?.spans}
      transcriptMessages={trace?.messages}
      promptLayout="requests"
    />
  );
}
function selectRequest(text: string) {
  const row = screen
    .getAllByTestId("trace-row")
    .find((row) => row.textContent?.includes(text));
  if (!row) throw new Error(`Missing request: ${text}`);
  expect(
    within(row).queryByRole("button", { name: /^(Expand|Collapse)/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(within(row).getByTestId("trace-row-label-button"));
}
it.each([20, 4273])(
  "shows one inspectable request even without tools or usage (%i ms)",
  (duration) => {
    render(
      <Timeline
        events={[
          {
            sessionId: "s1",
            seq: 1,
            at: 1000,
            type: "user_message",
            text: "what is your name?",
          },
          {
            sessionId: "s1",
            seq: 2,
            at: 1000 + duration - 1,
            type: "agent_message_chunk",
            text: "I’m Codex.",
          },
          {
            sessionId: "s1",
            seq: 3,
            at: 1000 + duration,
            type: "turn_end",
            stopReason: "end_turn",
          },
        ]}
      />,
    );
    expect(screen.getAllByTestId("trace-row")).toHaveLength(1);
    selectRequest("what is your name?");
    expect(screen.getByTestId("trace-detail-input")).toHaveTextContent(
      "what is your name?",
    );
    expect(screen.getByTestId("trace-detail-output")).toHaveTextContent(
      "I’m Codex.",
    );
  },
);
it("keeps the selected pending request selected when its response arrives", () => {
  const events = [
    event(1, { type: "user_message", text: "first question" }),
    event(2, { type: "agent_message_chunk", text: "first answer" }),
    event(3, { type: "turn_end", stopReason: "end_turn" }),
    event(4, { type: "user_message", text: "second question" }),
  ];
  const { rerender } = render(<Timeline events={events} />);
  selectRequest("second question");
  rerender(
    <Timeline
      events={[
        ...events,
        event(5, { type: "agent_message_chunk", text: "second answer" }),
      ]}
    />,
  );
  expect(screen.getAllByTestId("trace-row")).toHaveLength(2);
  expect(screen.getByTestId("trace-detail-input")).toHaveTextContent(
    "second question",
  );
  expect(screen.getByTestId("trace-detail-output")).toHaveTextContent(
    "second answer",
  );
  expect(screen.getByTestId("trace-detail-output")).not.toHaveTextContent(
    "first answer",
  );
});
it("keeps real tool calls separately inspectable", () => {
  render(
    <Timeline
      events={[
        event(1, { type: "user_message", text: "Check package.json" }),
        event(2, {
          type: "tool_call",
          toolCallId: "tc1",
          title: "read_file",
          kind: "read",
          status: "in_progress",
          rawInput: { path: "package.json" },
        }),
        event(3, {
          type: "tool_call_update",
          toolCallId: "tc1",
          status: "completed",
          text: '{"name":"inspector"}',
        }),
        event(4, {
          type: "agent_message_chunk",
          text: "The package is inspector.",
        }),
        event(5, { type: "turn_end", stopReason: "end_turn" }),
      ]}
    />,
  );
  expect(screen.getAllByTestId("trace-row")).toHaveLength(2);
  selectRequest("read_file");
  expect(screen.getByTestId("trace-detail-pane")).toHaveTextContent(
    "package.json",
  );
  expect(screen.getByTestId("trace-detail-pane")).toHaveTextContent(
    "inspector",
  );
});
