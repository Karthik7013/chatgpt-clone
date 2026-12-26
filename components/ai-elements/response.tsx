import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import { mermaid } from "@streamdown/mermaid";
import { math } from "@streamdown/math";

import "katex/dist/katex.min.css";

import { cn } from "@/lib/utils";

export function Response({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <div className={cn("max-w-none [&_pre]:border [&_pre]:border-border", className)}>
      <Streamdown plugins={{ code, mermaid, math,  }}>{children}</Streamdown>
    </div>
  );
}
