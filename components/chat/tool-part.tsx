"use client";

import type { ComponentType } from "react";

import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
  type ToolState,
} from "@/components/ai-elements/tool";
import { RunCodeCard } from "@/components/tool-cards/run-code-card";
import { ReadFileCard } from "@/components/tool-cards/read-file-card";
import { TimeCard } from "@/components/tool-cards/time-card";
import { WebFetchCard } from "@/components/tool-cards/web-fetch-card";
import type { ToolCardProps } from "@/components/tool-cards/types";
import { baseToolName, partToolName } from "@/lib/tool-names";

/** A tool result, as it reaches the UI. `input`/`output` are tool-specific. */
export type ToolPartLike = {
  type: string;
  toolName?: string;
  state: ToolState;
  input?: unknown;
  output?: unknown;
  errorText?: string;
};

const TOOL_CARDS: Record<string, ComponentType<ToolCardProps>> = {
  "get-time": TimeCard,
  "web-fetch": WebFetchCard,
  "run-code": RunCodeCard,
  "read-file": ReadFileCard,
};

export function ToolPart({
  part,
  isStreamingTarget,
}: {
  part: ToolPartLike;
  isStreamingTarget: boolean;
}) {
  const toolName = partToolName(part);
  // The generic header labels the tool from this string, so it keeps the
  // `tool-` prefix that MCP names do not carry.
  const typeLabel =
    part.type === "dynamic-tool" ? `tool-${part.toolName ?? "unknown"}` : part.type;

  // Known tools get a rich card. The lookup uses the base name because MCP
  // namespaces tools as `<server>__<tool>`, and both spellings should resolve
  // to the same card. Unknown tools fall through to the generic renderer.
  const Card = TOOL_CARDS[baseToolName(toolName)];
  if (Card) {
    return <Card name={toolName} state={part.state} input={part.input} output={part.output} errorText={part.errorText} />;
  }

  // Force the generic card open while the tool runs so the Preparing/Running
  // state is visible, then hand control back to the user.
  const isLive =
    isStreamingTarget &&
    (part.state === "input-streaming" || part.state === "input-available");

  return (
    <Tool defaultOpen={part.state === "output-error"} open={isLive ? true : undefined}>
      <ToolHeader type={typeLabel} state={part.state} streaming={isStreamingTarget} />
      <ToolContent>
        <ToolInput input={part.input} />
        <ToolOutput output={part.output} errorText={part.errorText} />
      </ToolContent>
    </Tool>
  );
}
