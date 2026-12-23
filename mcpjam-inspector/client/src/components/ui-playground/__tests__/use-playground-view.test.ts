import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PLAYGROUND_VIEW_STORAGE_KEY,
  usePlaygroundView,
} from "../use-playground-view";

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
  beforeEach(() => localStorage.removeItem(PLAYGROUND_VIEW_STORAGE_KEY));

  it("reopens in the view chosen before a reload", () => {
    const first = setup(null);
    act(() => first.hook.result.current.setView("compare"));
    first.hook.unmount();
    const reloaded = setup(null);
    expect(reloaded.hook.result.current.view).toBe("compare");
    expect(reloaded.hook.result.current.focusedLaneId).toBeNull();
    act(() => reloaded.hook.result.current.setView("focus"));
    reloaded.hook.unmount();
    expect(setup(null).hook.result.current.view).toBe("focus");
  });

  it("opens in Focus when the stored view is not one it knows", () => {
    localStorage.setItem(PLAYGROUND_VIEW_STORAGE_KEY, "grid");
    expect(setup(null).hook.result.current.view).toBe("focus");
  });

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
