"use client";

import { SparklesIcon } from "lucide-react";

export function EmptyHome() {
  return (
    <div className="empty-home flex min-h-[60svh] w-full flex-col items-center justify-center gap-4 px-6 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-2xl bg-primary/10">
        <SparklesIcon className="size-5 text-primary" />
      </span>
      <h2 className="text-2xl font-medium font-sans tracking-tight text-foreground">
        Let it snow
      </h2>
    </div>
  );
}
