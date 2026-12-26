"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CodeBlock = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    variant?: "default" | "destructive";
    size?: "default" | "sm";
  }
>(({ className, variant = "default", size = "default", children }, ref) => (
  <div
    ref={ref}
    className={cn(
      "overflow-hidden",
      variant === "destructive" && "border border-destructive/50 bg-destructive/10",
      size === "sm" && "p-3",
      className,
    )}
  >
    {children}
  </div>
));
CodeBlock.displayName = "CodeBlock";

const CodeBlockHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center justify-between gap-3 px-3.5 py-2.5 border-b border-border",
      className,
    )}
  >
    {children}
  </div>
));
CodeBlockHeader.displayName = "CodeBlockHeader";

const CodeBlockTitle = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, children }, ref) => (
  <span ref={ref} className={cn("text-sm font-medium truncate", className)}>
    {children}
  </span>
));
CodeBlockTitle.displayName = "CodeBlockTitle";

const CodeBlockActions = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children }, ref) => (
  <div ref={ref} className={cn("flex items-center gap-1", className)}>
    {children}
  </div>
));
CodeBlockActions.displayName = "CodeBlockActions";

const CodeBlockCopyButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof Button> & { value: string }
>(({ className, value, ...props }, ref) => (
  <Button
    ref={ref}
    variant="ghost"
    size="icon"
    onClick={() => {
      navigator.clipboard.writeText(value);
    }}
    aria-label="Copy"
    className={cn(className)}
    {...props}
  >
    Copy
  </Button>
));
CodeBlockCopyButton.displayName = "CodeBlockCopyButton";

const CodeBlockContent = React.forwardRef<
  HTMLPreElement,
  React.HTMLAttributes<HTMLPreElement> & {
    wrap?: boolean;
    className?: string;
  }
>(({ className, wrap = false, children }, ref) => (
  <pre
    ref={ref}
    className={cn(
      "max-h-64 overflow-auto rounded-lg bg-surface-2 p-3 text-xs leading-5 text-foreground/90 dir-ltr",
      wrap && "whitespace-pre-wrap",
      className,
    )}
  >
    <code>{children}</code>
  </pre>
));
CodeBlockContent.displayName = "CodeBlockContent";

export {
  CodeBlock,
  CodeBlockHeader,
  CodeBlockTitle,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockContent,
};
