import { useState, type ReactNode } from "react";
import { Skeleton } from "@mcpjam/design-system/skeleton";
import { cn } from "@/lib/utils";

const TITLE_WIDTHS = ["w-[62%]", "w-[74%]", "w-[48%]", "w-[68%]", "w-[55%]"];

/** One row per title width, with the columns of a `ChatHistoryRow`. */
function SessionListSkeleton() {
  return (
    <div className="min-w-0 space-y-0.5">
      <span role="status" className="sr-only">
        Loading sessions
      </span>
      {TITLE_WIDTHS.map((titleWidth) => (
        <div
          key={titleWidth}
          aria-hidden
          data-slot="session-skeleton-row"
          className="flex h-8 min-w-0 items-center gap-1.5 pl-5 pr-8"
        >
          <div className="min-w-0 flex-[7_1_0%]">
            <Skeleton className={cn("h-2.5 rounded-sm bg-muted", titleWidth)} />
          </div>
          <div className="min-w-0 flex-[3_1_0%]">
            <Skeleton className="h-2.5 rounded-sm bg-muted" />
          </div>
          <Skeleton className="ml-3 h-2.5 w-4 shrink-0 rounded-sm bg-muted" />
        </div>
      ))}
    </div>
  );
}

/**
 * Holds the list's place while it first loads, then fades the sessions in.
 * A list that was ready from the start does not fade.
 */
export function SessionListReveal({
  loading,
  children,
}: {
  loading: boolean;
  children: ReactNode;
}) {
  const [startedLoading] = useState(loading);
  if (loading) return <SessionListSkeleton />;
  return (
    <div
      className={cn(
        "min-w-0 space-y-0.5",
        startedLoading &&
          "animate-in fade-in duration-150 motion-reduce:animate-none",
      )}
    >
      {children}
    </div>
  );
}
