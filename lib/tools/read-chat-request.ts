import type { UIMessage } from "ai";
import { z } from "zod";

import { apiError } from "@/lib/api-response";

export type ChatRequest = {
  messages: UIMessage[];
  model?: string;
  webSearchEnabled?: boolean;
};

const messagePartSchema = z.object({
  type: z.string(),
});

const messageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant", "system"]),
  parts: z.array(messagePartSchema),
});

const chatRequestSchema = z.object({
  messages: z.array(messageSchema).nonempty(),
  model: z.string().optional(),
  webSearchEnabled: z.boolean().optional(),
});

/**
 * Parses and validates the POST body. Returns the parsed value, or a `Response`
 * ready to return to the client.
 *
 * Message parts are validated shallowly (role + parts array with type fields)
 * to catch malformed requests before they reach the AI SDK, where errors would
 * be harder to surface. Deep part-shape validation is intentionally skipped —
 * the SDK coerces on conversion.
 */
export async function readChatRequest(
  req: Request,
): Promise<{ data: ChatRequest } | { response: Response }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { response: apiError("api/chat", "Invalid request body", 400) };
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return {
      response: apiError(
        "api/chat",
        `Invalid request body: ${parsed.error.errors.map((e) => e.message).join(", ")}`,
        400,
      ),
    };
  }

  const { messages, model, webSearchEnabled } = parsed.data as {
    messages: UIMessage[];
    model?: string;
    webSearchEnabled?: boolean;
  };

  return { data: { messages, model, webSearchEnabled } };
}
