import { generateText } from "ai";
import { z } from "zod";

import { createModel } from "@/lib/providers/factory";
import { getDefaultModelId } from "@/lib/providers/provider-config";
import { apiError, apiOk } from "@/lib/api-response";
import { getChat, updateChatTitle } from "@/lib/server/chat-repository";

export const runtime = "nodejs";
export const maxDuration = 30;

const bodySchema = z.object({
  messages: z.array(z.any()).min(1),
  model: z.string().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ chatId: string }> },
) {
  const { chatId } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("api/chats/title", "Invalid request body.", 400);
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("api/chats/title", "Invalid request body.", 400);
  }

  const chat = await getChat(chatId);
  if (!chat) return apiError("api/chats/title", "Chat not found.", 404);

  const selectedModel = parsed.data.model ?? getDefaultModelId();

  try {
    const text = parsed.data.messages
      .map((m: { parts?: { type: string; text?: string }[] }) =>
        (m.parts ?? [])
          .filter((p) => p.type === "text")
          .map((p) => p.text ?? "")
          .join(" "),
      )
      .join("\n")
      .slice(0, 2000);

    const result = await generateText({
      model: createModel(selectedModel),
      system:
        "Summarize the conversation into a concise chat title of 3-6 words. No quotes, no punctuation, no trailing period.",
      prompt: text,
    });

    const title = (result.text ?? "").trim().replace(/^["'`]+|["'`]+$/g, "").slice(0, 120);
    if (!title) return apiOk({ title: chat.title });

    await updateChatTitle(chatId, title);
    return apiOk({ title });
  } catch (err) {
    console.error("[api/chats/title] failed:", err);
    return apiOk({ title: chat.title });
  }
}
