"use client";

import { Loader2 } from "lucide-react";

import type { ToolCardProps } from "@/components/tool-cards/types";

export function ReadFileCard({ state, errorText }: ToolCardProps) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 py-1 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" />
        Reading attached files…
      </div>
    );
  }

  if (state === "output-error") {
    return (
      <p role="status" className="text-sm text-danger">
        Couldn&apos;t read the attached file{errorText ? `: ${errorText}` : "."}
      </p>
    );
  }

  return null;
}
