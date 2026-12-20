import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { usePlaygroundView } from "../use-playground-view";

const codex = { agent: { laneId: "local:codex" } };
const copilot = { agent: { laneId: "local:copilot" } };

function setup(selected: string | null, active = [codex, copilot]) {
  const setSelected = vi.fn();
  const hook = renderHook(() =>
    usePlaygroundView({
      enabled: true,
      active,
      selectedLaneId: selected,
      setSelectedLaneId: setSelected,
    }),
  );
  return { hook, setSelected };
}

describe("usePlaygroundView", () => {
  it("starts focused on the first agent and clears focus in Compare", () => {
    const { hook, setSelected } = setup(null);
    expect(hook.result.current.view).toBe("focus");
    expect(hook.result.current.focusedLaneId).toBe("local:codex");

    act(() => hook.result.current.setView("compare"));
    expect(hook.result.current.view).toBe("compare");
    expect(hook.result.current.focusedLaneId).toBeNull();
    act(() => hook.result.current.onTurnedOn("local:copilot"));
    expect(setSelected).not.toHaveBeenCalled();
  });

  it("in Focus, shows the agent just turned on", () => {
    const { hook, setSelected } = setup(null);
    act(() => hook.result.current.onTurnedOn("local:copilot"));
    expect(setSelected).toHaveBeenCalledWith("local:copilot");
  });

  it("in Focus, falls back to the first agent when the picked one is off", () => {
    const { hook } = setup("local:copilot", [codex]);
    expect(hook.result.current.focusedLaneId).toBe("local:codex");
  });

  it("leaves Focus when the view toggle is unavailable", () => {
    const hook = renderHook(() =>
      usePlaygroundView({
        enabled: false,
        active: [codex],
        selectedLaneId: null,
        setSelectedLaneId: vi.fn(),
      }),
    );
    expect(hook.result.current.focusView).toBe(false);
  });
});
