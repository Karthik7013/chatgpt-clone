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
    "Execute Python or JavaScript/TypeScript code in an isolated Vercel Sandbox and return the output.\n\n" +
    "SANDBOX CONTEXT (read before writing code):\n" +
    "1. Each call starts a BRAND-NEW, EMPTY sandbox. NO packages are pre-installed. NO state or files persist between calls.\n" +
    "2. The sandbox has network access, so pip/npm can download packages from public registries.\n" +
    "3. If your code imports an external package, you MUST install it inside the script BEFORE the import statement. Do not assume any package exists.\n" +
    "4. Import name != package name (e.g., `import PIL` requires `pip install -q Pillow`). Use the correct package name.\n" +
    "5. Timeout: max 30 seconds (default 15s). Code that runs longer is killed.\n" +
    "6. Output is truncated: stdout capped at 10,000 chars, stderr at 5,000 chars.\n" +
    "7. Files generated during execution are uploaded and returned as public URLs in `files`.\n\n" +
    "PYTHON SELF-INSTALL PATTERN (copy exactly):\n" +
    "```python\n" +
    "import subprocess, sys\n" +
    "try:\n" +
    "    import <package>\n" +
    "except ImportError:\n" +
    "    subprocess.check_call([sys.executable, \"-m\", \"pip\", \"install\", \"-q\", \"<package>\"])\n" +
    "import <package>\n" +
    "# ... your code\n" +
    "```\n" +
    "Example: `import PIL` requires package `Pillow`: `pip install -q Pillow`\n\n" +
    "NODE / JAVASCRIPT / TYPESCRIPT SELF-INSTALL PATTERN (copy exactly):\n" +
    "```javascript\n" +
    "let <pkg>;\n" +
    "try {\n" +
    "  <pkg> = require(\"<package>\");\n" +
    "} catch {\n" +
    "  const { execSync } = require(\"child_process\");\n" +
    "  execSync(\"npm install -q <package>\", { stdio: \"inherit\" });\n" +
    "  <pkg> = require(\"<package>\");\n" +
    "}\n" +
    "// ... your code\n" +
    "```\n\n" +
    "Pass the code and a language (python, node, javascript, or typescript). Optionally pass fileUrl to read an uploaded file server-side. Returns { success, stdout, stderr, exitCode, files?: [{ url, size, mimeType }] }.",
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
      fileUrl: z
        .string()
        .url()
        .optional()
        .describe(
          "Optional URL of an uploaded file. The runner downloads it server-side and writes it to /vercel/sandbox/input.bin before running the code.",
        ),
    }),
  ),
  async execute({ code, language, timeoutMs, fileUrl }): Promise<SandboxRunResult> {
    const result = await runWithVercel({ code, language, timeoutMs, fileUrl });
    return result;
  },
});
