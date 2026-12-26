import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
} from "ai";

import { createModel } from "@/lib/providers/factory";
import { getDefaultModelId } from "@/lib/providers/provider-config";
import { apiError } from "@/lib/api-response";
import { streamErrorMessage } from "@/lib/errors";
import { loadTools } from "@/lib/tools/tool-registry";
import { MAX_STEPS, SYSTEM_PROMPT } from "@/lib/tools/system-prompt";
import { readChatRequest } from "@/lib/tools/read-chat-request";
import {
  attachFileContents,
  withoutFileParts,
} from "@/lib/tools/attach-file-contents";

// Tool calls and reasoning can take a while, so allow a long stream.
export const maxDuration = 60;

export async function POST(req: Request) {
  const request = await readChatRequest(req);
  if ("response" in request) return request.response;

  const { messages, model, webSearchEnabled } = request.data;
  const selectedModel = model ?? getDefaultModelId();

  // A bad model id or missing API key is the client's fault, not ours.
  let result: ReturnType<typeof streamText>;
  try {
    const messagesWithFiles = await attachFileContents(
      messages,
      new URL(req.url).origin,
    );
    const modelMessages = await convertToModelMessages(
      withoutFileParts(messagesWithFiles),
    );
    const { tools } = loadTools(!!webSearchEnabled);

    result = streamText({
      model: createModel(selectedModel),
      system: SYSTEM_PROMPT,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(MAX_STEPS),
      onError: ({ error }) => {
        console.error("[api/chat] stream error:", error);
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("Unknown provider") || message.includes("API key not configured") || message.includes("No free models configured")) {
      return apiError("api/chat", message, 400);
    }
    return apiError("api/chat", "Failed to generate response", 500, err);
  }

  return createUIMessageStreamResponse({
    // The SDK masks stream failures as "An error occurred." by default,
    // which hides actionable cases like 429s. Translate known failures to
    // safe messages here; full details stay in the server log above.
    stream: toUIMessageStream({
      stream: result.stream,
      sendReasoning: true,
      sendSources: true,
      onError: streamErrorMessage,
    }),
  });
}
