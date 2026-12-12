import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { FIXED_TIME, PROJECT_ID } from "./app-data";
import { prepareApp } from "./app-network";

test.use({ timezoneId: "America/New_York" });

for (const theme of ["light", "dark"] as const) {
  test(`inspector ${theme}: local agent request trace`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const sessionId = "visual-codex";
    const events = [
      { type: "user_message", text: "what is your name?", offset: 0 },
      { type: "agent_message_chunk", text: "I’m Codex.", offset: 4200 },
      { type: "turn_end", stopReason: "end_turn", offset: 4273 },
      { type: "user_message", text: "Check package.json", offset: 6000 },
      {
        type: "tool_call",
        toolCallId: "read-1",
        title: "read_file",
        kind: "read",
        status: "in_progress",
        rawInput: { path: "package.json" },
        offset: 6300,
      },
      {
        type: "tool_call_update",
        toolCallId: "read-1",
        status: "completed",
        text: '{"name":"@mcpjam/inspector"}',
        offset: 6800,
      },
      {
        type: "agent_message_chunk",
        text: "The package is @mcpjam/inspector.",
        offset: 7200,
      },
      { type: "turn_end", stopReason: "end_turn", offset: 7300 },
    ].map(({ offset, ...event }, index) => ({
      ...event,
      sessionId,
      seq: index + 1,
      at: FIXED_TIME + offset,
    }));
    const summary = {
      id: sessionId,
      cli: "codex",
      cwd: "/workspace/visual-pilot",
      state: "running",
      createdAt: FIXED_TIME,
      updatedAt: FIXED_TIME + 7300,
      lastSeq: events.length,
    };
    const failures = await prepareApp(context, theme, {
      responses: {
        "/api/web/computers/config": {
          localConfigured: false,
          remoteDataPlaneUrl: null,
          defaultEngine: "local",
          engines: {
            local: {
              available: true,
              terminalAvailable: false,
              browserAvailable: false,
              agentSessionsAvailable: true,
              workspaceDisplayRoot: "/workspace/visual-pilot",
            },
            cloud: { available: false },
          },
        },
        "/api/mcp/agent-sessions/token": {
          nonce: "visual-agent-session-credential",
          expiresAtMs: FIXED_TIME + 60000,
        },
      },
    });
    await context.addInitScript(
      ({ projectId, sessionId, time }) => {
        localStorage.setItem(
          "mcp-local-computer-consent-v1",
          JSON.stringify({
            token: "visual-consent-credential",
            grantedAt: new Date(time).toISOString(),
          }),
        );
        localStorage.setItem(
          "mcpjam-local-codex-selection",
          JSON.stringify({
            state: {
              projects: { [projectId]: true },
              sessions: { [projectId]: sessionId },
              startChoices: {},
            },
            version: 0,
          }),
        );
      },
      { projectId: PROJECT_ID, sessionId, time: FIXED_TIME },
    );
    await context.routeWebSocket("**/api/web/agent-sessions", (socket) => {
      socket.onMessage((raw) => {
        const message = JSON.parse(raw.toString());
        const send = (payload: unknown, seq = 0) =>
          socket.send(
            JSON.stringify({
              sessionId: message.sessionId,
              channel: "control",
              seq,
              payload,
            }),
          );
        if (message.payload.type === "list_agents")
          send({
            type: "agents",
            agents: [
              {
                id: "codex",
                displayName: "Codex",
                installed: true,
                installHint: "",
              },
            ],
            sessions: [summary],
            defaultWorkingDirectory: summary.cwd,
          });
        else if (message.payload.type === "resume") {
          for (const event of events.filter(
            (event) => event.seq > message.payload.afterSeq,
          ))
            send({ type: "event", event }, event.seq);
          send({ type: "replay_complete", session: summary });
        } else
          failures.push(`Unexpected agent command: ${message.payload.type}`);
      });
    });
    await page.clock.setFixedTime(FIXED_TIME + 10000);
    await page.goto(`/p/${PROJECT_ID}/playground`);
    await expect(page.getByTestId("app-shell")).toBeVisible();
    await expect(page.getByTestId("codex-status-badge")).toBeVisible();
    const announcement = page.getByRole("button", {
      name: "Got it",
      exact: true,
    });
    if (await announcement.isVisible()) await announcement.click();
    await page.getByRole("button", { name: "Trace", exact: true }).click();
    const rows = page.getByTestId("trace-row");
    await expect(rows).toHaveCount(3);
    await expect(announcement).toBeVisible();
    await announcement.click();
    await expect(announcement).toBeHidden();
    await rows
      .filter({ hasText: "what is your name?" })
      .getByTestId("trace-row-label-button")
      .click();
    await expect(page.getByTestId("trace-detail-input")).toContainText(
      "what is your name?",
    );
    await expect(page.getByTestId("trace-detail-output")).toContainText(
      "I’m Codex.",
    );
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(1800, 20);
    const directory = join(
      process.cwd(),
      "e2e/fixtures/local-agent-trace/screenshots",
    );
    await mkdir(directory, { recursive: true });
    await page.screenshot({
      path: join(directory, `request-${theme}.png`),
      animations: "disabled",
    });
    await rows.filter({ hasText: "what is your name?" }).hover();
    await expect(page.getByTestId("trace-row-hover-start")).toHaveText(
      new Date(FIXED_TIME).toLocaleString("en-US", {
        timeZone: "America/New_York",
      }),
    );
    await expect(page.getByTestId("trace-row-hover-end")).toHaveText(
      new Date(FIXED_TIME + 4273).toLocaleString("en-US", {
        timeZone: "America/New_York",
      }),
    );
    await expect(page.getByTestId("trace-row-hover-timezone")).toHaveText(
      "America/New_York (UTC-05:00)",
    );
    await page.screenshot({
      path: join(directory, `time-${theme}.png`),
      animations: "disabled",
    });
    await rows
      .filter({ hasText: "read_file" })
      .getByTestId("trace-row-label-button")
      .click();
    await expect(page.getByTestId("trace-detail-pane")).toContainText(
      "package.json",
    );
    await expect(page.getByTestId("trace-detail-pane")).toContainText(
      "@mcpjam/inspector",
    );
    await page.mouse.move(1800, 20);
    await page.screenshot({
      path: join(directory, `tool-${theme}.png`),
      animations: "disabled",
    });
    await page.getByRole("button", { name: "Copy input", exact: true }).click();
    expect(
      JSON.parse(await page.evaluate(() => navigator.clipboard.readText())),
    ).toEqual({ path: "package.json" });
    await page
      .getByRole("button", { name: "Copy output", exact: true })
      .click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '{"name":"@mcpjam/inspector"}',
    );
    await rows
      .filter({ hasText: "what is your name?" })
      .getByTestId("trace-row-label-button")
      .click();
    await page.getByRole("button", { name: "Copy input", exact: true }).click();
    expect(
      JSON.parse(await page.evaluate(() => navigator.clipboard.readText())),
    ).toEqual([{ role: "user", content: "what is your name?" }]);
    await page
      .getByRole("button", { name: "Copy output", exact: true })
      .click();
    expect(
      JSON.parse(await page.evaluate(() => navigator.clipboard.readText())),
    ).toEqual({
      role: "assistant",
      content: [{ type: "text", text: "I’m Codex." }],
    });
    expect(failures).toEqual([]);
  });
}
