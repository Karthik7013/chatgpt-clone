"use client";

import * as React from "react";
import { ArrowUpRightIcon, ChevronDownIcon, GlobeIcon } from "lucide-react";

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { cn } from "@/lib/utils";

export function Sources({
  sources,
  className,
}: {
  sources: { url: string; title?: string }[];
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  if (sources.length === 0) return null;

  return (
    <Trace className={cn("flex flex-col", className)}>
      <TraceCollapsible open={open} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine className="w-fit rounded-md py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <TraceIcon>
              <GlobeIcon className="size-3.5" />
            </TraceIcon>
            <TraceTitle>
              {sources.length} source{sources.length === 1 ? "" : "s"}
            </TraceTitle>
            <ChevronDownIcon
              className={cn(
                "size-3.5 transition-transform",
                open && "rotate-180",
              )}
            />
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {sources.map((source, i) => (
              <a
                key={`${source.url}-${i}`}
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                <TraceLine>
                  <TraceIcon>
                    <GlobeIcon />
                  </TraceIcon>
                  <TraceTitle>
                    {source.title ?? new URL(source.url).hostname}
                    <span className="sr-only">(opens in a new tab)</span>
                  </TraceTitle>
                  <TraceIcon>
                    <ArrowUpRightIcon />
                  </TraceIcon>
                </TraceLine>
              </a>
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
