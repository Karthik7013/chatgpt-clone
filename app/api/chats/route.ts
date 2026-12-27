import { createChat, deleteAllChats, listChats } from "@/lib/server/chat-repository";
import { apiError, apiOk } from "@/lib/api-response";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get("cursor") || undefined;
    const limit = searchParams.get("limit");
    return apiOk(
      await listChats({
        cursor,
        limit: limit ? Number(limit) : undefined,
      }),
    );
  } catch (err) {
    return apiError("api/chats", "Failed to load chats.", 500, err);
  }
}

export async function POST() {
  try {
    return apiOk(await createChat(), 201);
  } catch (err) {
    return apiError("api/chats", "Failed to create chat.", 500, err);
  }
}

export async function DELETE() {
  try {
    await deleteAllChats();
    return apiOk({ ok: true });
  } catch (err) {
    return apiError("api/chats", "Failed to delete all chats.", 500, err);
  }
}
