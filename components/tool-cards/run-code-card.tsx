"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileImage,
  Loader2,
  Terminal,
} from "lucide-react";
import { codeToHtml } from "shiki";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ToolCardProps } from "@/components/tool-cards/types";
import { cn } from "@/lib/utils";

type RunCodeInput = {
  code?: string;
  language?: string;
  timeoutMs?: number;
};

type RunCodeFile = {
  path?: string;
  url?: string;
  size?: number;
  mimeType?: string;
};

type RunCodeOutput = {
  success?: boolean;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  durationMs?: number;
  error?: string;
  files?: RunCodeFile[];
};

const SHIKI_LANG: Record<string, string> = {
  python: "python",
  node: "typescript",
  typescript: "typescript",
  javascript: "javascript",
};

function formatBytes(bytes?: number): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Truncated HTML-highlighted code block, with a plain-text fallback. */
function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const lang = SHIKI_LANG[language ?? ""] ?? "plaintext";
    codeToHtml(code, { lang, theme: "github-dark" })
      .then((out) => {
        if (!cancelled) setHtml(out);
      })
      .catch(() => {
        if (!cancelled) setHtml(null);
      });
    return () => {
      cancelled = true;
    };
  }, [code, language]);

  if (html === null) {
    return (
      <pre className="overflow-x-auto rounded-lg bg-surface-2 p-3 text-xs leading-5 text-foreground/90">
        <code>{code}</code>
      </pre>
    );
  }
  return (
    <pre
      className="overflow-x-auto rounded-lg p-3 text-xs leading-5 [&_code]:font-mono"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Card for the `run_code` tool: code, status, stdout/stderr, and files. */
export function RunCodeCard({ state, input, output, errorText }: ToolCardProps) {
  const inData = input as RunCodeInput | undefined;
  const outData = output as RunCodeOutput | undefined;
  const code = typeof inData?.code === "string" ? inData.code : "";
  const language = typeof inData?.language === "string" ? inData.language : "python";

  const [copied, setCopied] = useState(false);
  const [stdoutCopied, setStdoutCopied] = useState(false);
  const [open, setOpen] = useState(state === "input-streaming" || state === "input-available" || state === "output-error");

  const isRunning = state === "input-streaming" || state === "input-available";
  const isError = state === "output-error" || outData?.success === false;
  const isDone = state === "output-available" && outData?.success !== false;

  const handleCopy = useMemo(
    () => async () => {
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        setCopied(false);
      }
    },
    [code],
  );

  const stdout = typeof outData?.stdout === "string" ? outData.stdout : "";
  const stderr = typeof outData?.stderr === "string" ? outData.stderr : "";
  const files = outData && Array.isArray(outData.files) ? outData.files : [];

  return (
    <Card className="w-full max-w-full overflow-hidden">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex items-center gap-2 border-border bg-sidebar px-3.5 py-2.5">
          <Terminal className="size-4 shrink-0 text-lime-400" />
          <span className="text-sm font-medium">Sandbox</span>
          <Badge variant="outline" className="text-[10px]">
            {language}
          </Badge>
          {isRunning && (
            <Badge variant="secondary" className="gap-1 text-[10px]">
              <Loader2 className="size-3 animate-spin" />
              Running
            </Badge>
          )}
          {isDone && !isError && (
            <Badge variant="outline" className="gap-1 text-[10px] text-green-600">
              <CheckCircle2 className="size-3" />
              Completed
            </Badge>
          )}
          {isError && (
            <Badge variant="destructive" className="gap-1 text-[10px]">
              <AlertCircle className="size-3" />
              {state === "output-error" ? "Error" : "Failed"}
            </Badge>
          )}
          {isDone && !isError && typeof outData?.durationMs === "number" && (
            <span className="text-[10px] tabular-nums text-muted-foreground">
              {(outData.durationMs / 1000).toFixed(1)}s
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            {state !== "input-streaming" && code && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={handleCopy}
                aria-label="Copy code"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </Button>
            )}
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Toggle details"
                >
                  <ChevronDown
                    className={cn("size-3.5 transition-transform", open && "rotate-180")}
                  />
                </Button>
              </CollapsibleTrigger>
          </div>
        </div>

        <CollapsibleContent className="bg-sidebar p-2 border-border">
          <div className="bg-surface space-y-3 rounded-md border-border px-3.5 py-3">
            {code && <CodeBlock code={code} language={language} />}

            {isRunning && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                <span>Executing in sandbox…</span>
              </div>
            )}

            {state === "output-error" && (
              <div className="flex items-start gap-2 text-sm text-danger">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{errorText || "The tool failed before producing output."}</span>
              </div>
            )}

            {isError && outData?.success === false && (
              <div className="space-y-2">
                {(outData.error || outData.stderr) && (
                  <div className="rounded-lg border border-danger/30 bg-danger/10 p-3">
                    <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-danger">
                      error
                    </div>
                    <pre className="whitespace-pre-wrap break-all text-xs leading-5 text-danger">
                      {outData.error || outData.stderr}
                    </pre>
                  </div>
                )}
                {outData.stderr && outData.error && outData.stderr !== outData.error && (
                  <div className="rounded-lg border border-danger/30 bg-danger/10 p-3">
                    <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-danger">
                      stderr
                    </div>
                    <pre className="whitespace-pre-wrap break-all text-xs leading-5 text-danger">
                      {outData.stderr}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {isDone && !isError && (
              <>
                {files.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {files.map((file, i) => {
                      const isImage = typeof file.mimeType === "string" && file.mimeType.startsWith("image/");
                      const name = file.path?.split("/").pop() ?? `file-${i}`;
                      if (isImage && file.url) {
                        return (
                          <a
                            key={`${file.url}-${i}`}
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative block overflow-hidden rounded-lg border border-border"
                          >
                            <img
                              src={file.url}
                              alt={name}
                              className="size-24 object-cover transition-opacity group-hover:opacity-80"
                            />
                            <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-0.5 text-[10px] text-white">
                              {name}
                            </span>
                          </a>
                        );
                      }
                      return (
                        <a
                          key={`${file.url}-${i}`}
                          href={file.url ?? "#"}
                          download
                          className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-surface-2"
                        >
                          {isImage ? (
                            <FileImage className="size-3.5" />
                          ) : (
                            <Download className="size-3.5" />
                          )}
                          <span className="max-w-[16rem] truncate">{name}</span>
                          <span className="text-muted-foreground/70">
                            ({formatBytes(file.size)})
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}

                {stdout && (
                  <div className="overflow-hidden rounded-lg border border-border">
                    <div className="flex items-center justify-between border-b border-border bg-surface-2 px-3 py-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        stdout
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-6"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(stdout);
                            setStdoutCopied(true);
                            setTimeout(() => setStdoutCopied(false), 1500);
                          } catch {
                            // ignore
                          }
                        }}
                        aria-label="Copy stdout"
                      >
                        {stdoutCopied ? <Check className="size-3" /> : <Copy className="size-3" />}
                      </Button>
                    </div>
                    <ScrollArea className="max-h-64">
                      <pre className="whitespace-pre-wrap break-all p-3 text-xs leading-5 text-foreground/90">
                        {stdout}
                      </pre>
                    </ScrollArea>
                  </div>
                )}

                {stderr && (
                  <div className="overflow-hidden rounded-lg border border-danger/30">
                    <div className="border-b border-danger/30 bg-danger/10 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-danger">
                      stderr
                    </div>
                    <ScrollArea className="max-h-48">
                      <pre className="whitespace-pre-wrap break-all p-3 text-xs leading-5 text-danger">
                        {stderr}
                      </pre>
                    </ScrollArea>
                  </div>
                )}

                {!stdout && !stderr && files.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No output. Code completed successfully
                    {typeof outData?.durationMs === "number" &&
                      ` in ${(outData.durationMs / 1000).toFixed(1)}s`}
                    .
                  </p>
                )}
              </>
            )}

            {isError && outData?.stdout && (
              <ScrollArea className="max-h-48 rounded-lg border border-border">
                <pre className="whitespace-pre-wrap break-all p-3 text-xs leading-5 text-foreground/90">
                  {outData.stdout}
                </pre>
              </ScrollArea>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
