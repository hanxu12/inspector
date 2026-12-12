import { Copy } from "lucide-react";
import { Button } from "@mcpjam/design-system/button";
import { copyToClipboard } from "@/lib/clipboard";
import { toast } from "@/lib/toast";

export function TracePayloadHeader({
  label,
  value,
}: {
  label: "Input" | "Output";
  value: unknown;
}) {
  const copy = async () => {
    const text =
      typeof value === "string" ? value : JSON.stringify(value, null, 2);
    if (text === undefined) return;
    if (await copyToClipboard(text)) toast.success(`${label} copied`);
    else toast.error(`Could not copy ${label.toLowerCase()}. Try again.`);
  };

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-6 w-6"
        aria-label={`Copy ${label.toLowerCase()}`}
        title={`Copy ${label.toLowerCase()}`}
        disabled={value == null}
        onClick={copy}
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
