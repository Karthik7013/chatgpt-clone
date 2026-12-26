import type { FileUIPart, UIMessage } from "ai";

import { isBinaryFile, isIngestibleFile } from "@/lib/file-types";
import { fetchTextContent } from "@/lib/file-reader";
import {
  buildExtractionScript,
  formatExtractionResult,
} from "@/lib/file-extraction";
import { runWithVercel } from "@/lib/sandbox/runner";

/** Client adds `tmpUrl` to file parts; the AI SDK type does not declare it. */
type PendingFilePart = FileUIPart & { tmpUrl?: string };

const PARSE_TIMEOUT_MS = 30_000;

function filePartsOf(message: UIMessage): PendingFilePart[] {
  return message.parts.filter(
    (part): part is PendingFilePart => part.type === "file",
  );
}

function resolveUrl(file: PendingFilePart, origin?: string): string | undefined {
  const raw = file.tmpUrl || file.url;
  if (!raw) return undefined;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (origin && raw.startsWith("/")) return `${origin}${raw}`;
  return raw;
}

function block(filename: string, content: string): string {
  return `--- File: ${filename} ---\n${content}\n--- End of file ---`;
}

function detail(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function inlineText(
  file: PendingFilePart,
  url: string,
  filename: string,
): Promise<string> {
  try {
    return block(filename, await fetchTextContent(url));
  } catch (error) {
    return block(filename, `[Failed to read file: ${detail(error)}]`);
  }
}

async function inlineBinary(
  file: PendingFilePart,
  url: string,
  filename: string,
): Promise<string> {
  const script = buildExtractionScript(filename, file.mediaType);
  if (!script) {
    return block(
      filename,
      `[No automatic parser is available for this file type. Use run_code with fileUrl: "${url}" and extraction code for ${filename} to read it.]`,
    );
  }

  try {
    const result = await runWithVercel({
      code: script,
      language: "python",
      timeoutMs: PARSE_TIMEOUT_MS,
      fileUrl: url,
    });
    return formatExtractionResult(result, filename, url);
  } catch (error) {
    return block(filename, `[Failed to extract text: ${detail(error)}]`);
  }
}

/**
 * Inlines the content of every attached file into the user message that carries
 * it, so the model sees the file content rather than just a URL.
 *
 * Text files keep the existing fast path (server fetch + UTF-8 decode, capped
 * at 50 KB). Binary files are parsed by the Vercel sandbox: the runner downloads
 * the file URL, writes it to /vercel/sandbox/input.bin, and a type-specific
 * Python extractor prints the text. Files are processed in parallel and a
 * failure becomes an inline placeholder, so the request never fails and no
 * attachment is dropped silently.
 *
 * Runs per message and never throws. Callers must invoke this before
 * `withoutFileParts`, which strips the original file parts.
 */
export async function attachFileContents(
  messages: UIMessage[],
  origin?: string,
): Promise<UIMessage[]> {
  return Promise.all(
    messages.map(async (message) => {
      if (message.role !== "user") return message;

      const files = filePartsOf(message);
      if (files.length === 0) return message;

      const contents = await Promise.all(
        files.map(async (file) => {
          const filename = file.filename ?? "attachment";
          const url = resolveUrl(file, origin);
          if (!url) {
            return block(filename, "[Attachment has no downloadable URL.]");
          }
          if (isBinaryFile(file.mediaType, file.filename)) {
            return inlineBinary(file, url, filename);
          }
          if (isIngestibleFile(file.mediaType, file.filename)) {
            return inlineText(file, url, filename);
          }
          return block(filename, "[Unsupported file type.]");
        }),
      );

      const textParts = message.parts.filter((part) => part.type === "text");
      return {
        ...message,
        parts: [
          ...textParts,
          { type: "text" as const, text: contents.join("\n\n") },
        ],
      };
    }),
  );
}

/**
 * Strips file parts, leaving text-only messages for the model. File content
 * has already been inlined as text by `attachFileContents`.
 */
export function withoutFileParts(messages: UIMessage[]): UIMessage[] {
  return messages.map((message) => ({
    ...message,
    parts: message.parts.filter((part) => part.type !== "file"),
  }));
}
