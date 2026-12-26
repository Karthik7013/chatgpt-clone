"use client";

import * as React from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const Trace = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children }, ref) => (
  <div ref={ref} className={cn("w-full max-w-full overflow-hidden", className)}>
    {children}
  </div>
));
Trace.displayName = "Trace";

const TraceCollapsible = React.forwardRef<
  React.ElementRef<typeof Collapsible>,
  React.ComponentPropsWithoutRef<typeof Collapsible>
>(({ className, children, ...props }, ref) => (
  <Collapsible
    ref={ref}
    {...props}
    className={cn(
      "overflow-hidden rounded-xl border border-border bg-surface",
      className,
    )}
  >
    {children}
  </Collapsible>
));
TraceCollapsible.displayName = "TraceCollapsible";

const TraceCollapsibleTrigger = React.forwardRef<
  React.ElementRef<typeof CollapsibleTrigger>,
  React.ComponentPropsWithoutRef<typeof CollapsibleTrigger>
>(({ className, children, ...props }, ref) => (
  <CollapsibleTrigger
    ref={ref}
    {...props}
    asChild
    className={cn(
      "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2",
      className,
    )}
  >
    {children}
  </CollapsibleTrigger>
));
TraceCollapsibleTrigger.displayName = "TraceCollapsibleTrigger";

const TraceCollapsibleContent = React.forwardRef<
  React.ElementRef<typeof CollapsibleContent>,
  React.ComponentPropsWithoutRef<typeof CollapsibleContent>
>(({ className, children, ...props }, ref) => (
  <CollapsibleContent
    ref={ref}
    {...props}
    className={cn("border-t border-border px-3.5 py-3", className)}
  >
    {children}
  </CollapsibleContent>
));
TraceCollapsibleContent.displayName = "TraceCollapsibleContent";

const TraceIcon = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, children }, ref) => (
  <span ref={ref} className={cn("size-4 shrink-0", className)}>
    {children}
  </span>
));
TraceIcon.displayName = "TraceIcon";

const TraceLine = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    status?: "running" | "error";
  }
>(({ className, status, children }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center gap-1.5 text-xs",
      status === "running" && "text-primary",
      status === "error" && "text-destructive",
      className,
    )}
  >
    {children}
  </div>
));
TraceLine.displayName = "TraceLine";

const TraceTitle = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, children }, ref) => (
  <span ref={ref} className={cn("text-sm font-medium", className)}>
    {children}
  </span>
));
TraceTitle.displayName = "TraceTitle";

export {
  Trace,
  TraceCollapsible,
  TraceCollapsibleTrigger,
  TraceCollapsibleContent,
  TraceIcon,
  TraceLine,
  TraceTitle,
};
