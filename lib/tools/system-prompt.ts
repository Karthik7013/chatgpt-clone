/**
 * Instructions sent to the model on every request. Tool descriptions in
 * `lib/tools/tool-registry.ts` carry each tool's purpose, schema, and return
 * shape; this prompt adds only cross-cutting behaviour not covered there.
 */
export const SYSTEM_PROMPT = `You are a helpful, direct assistant.
Format answers in GitHub-flavored markdown when it helps readability (lists, tables, code fences with a language tag).
Attached files are automatically inlined into your context as text before you respond — you do not need to call a tool to read plain-text attachments. For binary files (PDF, DOCX, images, etc.) whose text was not extracted automatically, you may call the run code tool with the file URL as fileUrl and write code tailored to the file type. Generate files within a single run; the sandbox does not persist files between calls. Files it produces are uploaded and returned with downloadable links.`;

/** How many tool-call round trips the model may take before it must answer. */
export const MAX_STEPS = 10;
