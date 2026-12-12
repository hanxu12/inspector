import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { copyToClipboard } from "@/lib/clipboard";
import { toast } from "@/lib/toast";
import { TracePayloadHeader } from "../trace-payload-header";

vi.mock("@/lib/clipboard", () => ({ copyToClipboard: vi.fn() }));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(copyToClipboard).mockResolvedValue(true);
});

it("copies complete JSON input independently from output", async () => {
  const input = [{ role: "user", content: "what is your name?" }];
  const output = {
    role: "assistant",
    content: [{ type: "text", text: "I’m Codex." }],
  };
  render(
    <>
      <TracePayloadHeader label="Input" value={input} />
      <TracePayloadHeader label="Output" value={output} />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy input" }));
  await waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith("Input copied"),
  );
  expect(copyToClipboard).toHaveBeenLastCalledWith(
    JSON.stringify(input, null, 2),
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy output" }));
  await waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith("Output copied"),
  );
  expect(copyToClipboard).toHaveBeenLastCalledWith(
    JSON.stringify(output, null, 2),
  );
});

it("copies text verbatim and reports failure so it can be retried", async () => {
  vi.mocked(copyToClipboard).mockResolvedValueOnce(false);
  render(<TracePayloadHeader label="Output" value={'line one\n"line two"'} />);
  const button = screen.getByRole("button", { name: "Copy output" });
  fireEvent.click(button);
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      "Could not copy output. Try again.",
    ),
  );
  expect(toast.success).not.toHaveBeenCalled();
  expect(copyToClipboard).toHaveBeenCalledWith('line one\n"line two"');
  fireEvent.click(button);
  await waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith("Output copied"),
  );
});

it.each([null, undefined])(
  "disables copying for absent payload %s",
  (value) => {
    render(<TracePayloadHeader label="Input" value={value} />);
    expect(screen.getByRole("button", { name: "Copy input" })).toBeDisabled();
  },
);

it.each(["", false, 0])(
  "allows copying a present empty or falsy payload %s",
  async (value) => {
    render(<TracePayloadHeader label="Input" value={value} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy input" }));
    await waitFor(() =>
      expect(copyToClipboard).toHaveBeenCalledWith(
        typeof value === "string" ? value : JSON.stringify(value),
      ),
    );
  },
);
