import { useCallback } from "react";
import type { PlaygroundView } from "@/components/playground/playground-view-toggle";
import { usePersistedStateCustom } from "@/components/evals/use-persisted-state";

/** Where this browser remembers Focus or Compare across reloads. */
export const PLAYGROUND_VIEW_STORAGE_KEY = "mcpjam.playground.view";

const writeView = (view: PlaygroundView) => view;
// Anything but a stored "compare" (missing, old or edited) opens in Focus.
const readView = (raw: string): PlaygroundView =>
  raw === "compare" ? "compare" : "focus";

interface ViewAgent {
  agent: { laneId: string };
}

/**
 * Playground Focus | Compare view. Compare shows every agent that is on;
 * Focus shows one, the picked lane or else the first. Call `onTurnedOn` for
 * every agent turned on, from a chip or the agent list: in Focus it is the
 * one shown. The choice survives a reload; a new browser opens in Focus.
 */
export function usePlaygroundView({
  enabled,
  active,
  selectedLaneId,
  setSelectedLaneId,
}: {
  enabled: boolean;
  /** The agents that are on, in column order. */
  active: readonly ViewAgent[];
  selectedLaneId: string | null;
  setSelectedLaneId: (laneId: string) => void;
}) {
  const [view, setView] = usePersistedStateCustom<PlaygroundView>(
    PLAYGROUND_VIEW_STORAGE_KEY,
    "focus",
    writeView,
    readView,
  );
  const focusView = enabled && view === "focus";
  const focusedLaneId = focusView
    ? ((active.find((local) => local.agent.laneId === selectedLaneId) ??
        active[0])?.agent.laneId ?? null)
    : null;
  const onTurnedOn = useCallback(
    (laneId: string) => {
      if (focusView) setSelectedLaneId(laneId);
    },
    [focusView, setSelectedLaneId],
  );
  return { view, setView, focusView, focusedLaneId, onTurnedOn };
}
