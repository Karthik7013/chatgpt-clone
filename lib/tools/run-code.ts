/**
 * `run_code` tool: executes Python/Node/TypeScript in a Vercel Sandbox and
 * uploads generated files to Cloudflare R2. The runner guarantees a structured
 * result and never throws, so the model always receives a usable message.
 *
 * Server-only. Add the returned object to the tool registry in
 * `lib/tools/tool-registry.ts` and the card in `components/tool-cards`.
 */

import { asSchema, tool } from "ai";
import { z } from "zod";

import { runWithVercel } from "@/lib/sandbox/runner";
import type { SandboxRunResult } from "@/lib/sandbox/types";

const LANGUAGES = ["python", "node", "javascript", "typescript"] as const;

export const runCodeTool = tool({
  description:
    "Execute Python or JavaScript/TypeScript code in an isolated sandbox and return the output. Use it for calculations, data analysis, generating charts/CSVs/images, and any task that requires running code. The sandbox has no network access and no persistent files between calls.",
  inputSchema: asSchema(
    z.object({
      code: z.string().describe("The code to execute"),
      language: z
        .enum(LANGUAGES)
        .describe("Language of the code: python, node, javascript, or typescript"),
      timeoutMs: z
        .number()
        .min(1000)
        .max(30000)
        .optional()
        .describe("Timeout in milliseconds (default 15000, max 30000)"),
    }),
  ),
  async execute({ code, language, timeoutMs }): Promise<SandboxRunResult> {
    const result = await runWithVercel({ code, language, timeoutMs });
    return result;
  },
});
