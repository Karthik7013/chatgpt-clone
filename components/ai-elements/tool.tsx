"use client";

import * as React from "react";
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleAlertIcon,
  LoaderCircleIcon,
  WrenchIcon,
} from "lucide-react";

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import {
  CodeBlock,
  CodeBlockContent,
} from "@/components/ui/code-block";
import { cn } from "@/lib/utils";

export type ToolState =
  | "input-streaming"
  | "input-available"
  | "output-available"
  | "output-error";

export function Tool({
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  className,
  children,
}: {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Trace className={className}>
      <TraceCollapsible
        open={controlledOpen}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
      >
        {children}
      </TraceCollapsible>
    </Trace>
  );
}

const STATE_META: Record<
  ToolState,
  { label: string; icon: React.ReactNode; tone: string }
> = {
  "input-streaming": {
    label: "Preparing…",
    icon: <LoaderCircleIcon className="size-3.5 animate-spin" />,
    tone: "text-muted-foreground",
  },
  "input-available": {
    label: "Running…",
    icon: <LoaderCircleIcon className="size-3.5 animate-spin" />,
    tone: "text-primary",
  },
  "output-available": {
    label: "Completed",
    icon: <CheckCircle2Icon className="size-3.5" />,
    tone: "text-primary",
  },
  "output-error": {
    label: "Error",
    icon: <CircleAlertIcon className="size-3.5" />,
    tone: "text-danger",
  },
};

export function ToolHeader({
  type,
  state,
  className,
}: {
  type: string;
  state: ToolState;
  className?: string;
}) {
  const meta = STATE_META[state];
  const name = type.replace(/^tool-/, "").replace(/_/g, " ");

  return (
    <TraceCollapsibleTrigger className={className}>
      <div className="flex gap-1.5">
        <TraceLine>
          <TraceIcon>
            <WrenchIcon className="size-3.5 text-muted-foreground" />
          </TraceIcon>
          <TraceTitle className="capitalize">{name}</TraceTitle>
        </TraceLine>
        <TraceLine className="flex items-center gap-3">
          <span className={cn("flex items-center gap-1.5 text-xs", meta.tone)}>
            {meta.icon}
            {meta.label}
          </span>
          <ChevronDownIcon
            className={cn(
              "size-3.5 text-muted-foreground transition-transform",
              "data-[state=open]:rotate-180",
            )}
          />
        </TraceLine>
      </div>
    </TraceCollapsibleTrigger>
  );
}

export function ToolContent({ children }: { children: React.ReactNode }) {
  return <TraceCollapsibleContent>{children}</TraceCollapsibleContent>;
}

export function ToolInput({ input }: { input: unknown }) {
  const text = typeof input === "string" ? input : JSON.stringify(input, null, 2);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Input
      </span>
      <CodeBlock size="sm">
        <CodeBlockContent wrap className="max-h-64">{text}</CodeBlockContent>
      </CodeBlock>
    </div>
  );
}

export function ToolOutput({
  output,
  errorText,
}: {
  output?: unknown;
  errorText?: string;
}) {
  if (errorText) {
    return (
      <div className="mt-3 flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-danger">
          Error
        </span>
        <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {errorText}
        </div>
      </div>
    );
  }
  if (output === undefined) return null;
  const text = typeof output === "string" ? output : JSON.stringify(output, null, 2);
  return (
    <div className="mt-3 flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Output
      </span>
      <CodeBlock size="sm">
        <CodeBlockContent wrap className="max-h-64">{text}</CodeBlockContent>
      </CodeBlock>
    </div>
  );
}
