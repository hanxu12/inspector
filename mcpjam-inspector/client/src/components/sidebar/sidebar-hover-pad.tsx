import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PadPosition {
  top: number;
  height: number;
  state: "hidden" | "placed" | "sliding";
}

const HIDDEN: PadPosition = { top: 0, height: 32, state: "hidden" };

/**
 * One hover background shared by every nav row inside it. It slides from row
 * to row instead of each row lighting up on its own.
 *
 * A row is a `data-route` element in a sidebar menu item; a menu item without
 * one (a disabled row) puts the pad away. Between rows the pad stays on the
 * last one, so crossing a gap or a heading does not flicker.
 */
export function SidebarHoverPad({ children }: { children: ReactNode }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState(HIDDEN);

  const hide = () =>
    setPad((current) =>
      current.state === "hidden" ? current : { ...current, state: "hidden" },
    );

  const followPointer = (event: PointerEvent<HTMLDivElement>) => {
    const area = areaRef.current;
    const target = event.target;
    // Hover cards render in a portal but still bubble to here.
    if (!area || !(target instanceof Element) || !area.contains(target)) return;
    if (event.pointerType === "touch") return;

    const item = target.closest('[data-sidebar="menu-item"]');
    if (!item) return;
    const row = item.querySelector("[data-route]");
    if (!row) {
      hide();
      return;
    }

    const { top: rowTop, height } = row.getBoundingClientRect();
    const top = rowTop - area.getBoundingClientRect().top;
    setPad((current) => {
      if (current.state === "hidden") return { top, height, state: "placed" };
      if (current.top === top && current.height === height) return current;
      return { top, height, state: "sliding" };
    });
  };

  return (
    <div
      ref={areaRef}
      className="relative isolate flex flex-col"
      onPointerOver={followPointer}
      onPointerMove={followPointer}
      onPointerLeave={hide}
    >
      <div
        aria-hidden
        data-slot="sidebar-hover-pad"
        data-state={pad.state}
        style={{ transform: `translateY(${pad.top}px)`, height: pad.height }}
        className={cn(
          "pointer-events-none absolute inset-x-2 top-0 -z-10 duration-200 ease-out",
          // It slides only between rows. The first row it reaches, it appears on.
          pad.state === "sliding"
            ? "transition-[transform,opacity]"
            : "transition-opacity",
          "motion-reduce:transition-none",
          pad.state === "hidden" && "opacity-0",
        )}
      >
        {/* The key restarts the squash for every new row. */}
        <div
          key={pad.top}
          data-slot="sidebar-hover-fill"
          className={cn(
            "size-full rounded-md bg-sidebar-accent",
            pad.state === "sliding" && "animate-sidebar-hover-squash",
          )}
        />
      </div>
      {children}
    </div>
  );
}
