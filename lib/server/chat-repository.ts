import { randomUUID } from "node:crypto";
import type { UIMessage } from "ai";

import { getDb, type ChatDoc, type MessageDoc } from "@/lib/mongodb";
import { PAGE_SIZE } from "@/lib/chat-store";
import type { ChatPage, ChatSummary } from "@/lib/chat-store";

// Server-only chat persistence.
//
// NEVER import this module (or lib/mongodb / node builtins) from client
// components. Client code talks to the /api/chats routes, implemented in
// app/api/chats route handlers, which delegate here. This keeps all
// MongoDB collection logic in one maintainable place.

function toSummary(doc: ChatDoc): ChatSummary {
  return {
    id: doc._id,
    title: doc.title,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export type ListChatsParams = {
  cursor?: string;
  limit?: number;
};

function encodeCursor(updatedAt: number, id: string): string {
  return Buffer.from(JSON.stringify({ updatedAt, id })).toString("base64url");
}

function decodeCursor(cursor: string): { updatedAt: number; id: string } {
  const payload = JSON.parse(
    Buffer.from(cursor, "base64url").toString("utf8"),
  ) as { updatedAt: number; id: string };
  return payload;
}

export async function listChats({
  cursor,
  limit = PAGE_SIZE,
}: ListChatsParams = {}): Promise<ChatPage> {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (cursor) {
    const { updatedAt, id } = decodeCursor(cursor);
    filter.$or = [
      { updatedAt: { $lt: updatedAt } },
      { updatedAt, _id: { $lt: id } },
    ];
  }
  const docs = await db
    .collection<ChatDoc>("chats")
    .find(filter)
    .sort({ updatedAt: -1, _id: -1 })
    .limit(limit + 1)
    .toArray();

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const last = page[page.length - 1];
  return {
    chats: page.map(toSummary),
    hasMore,
    nextCursor: hasMore && last ? encodeCursor(last.updatedAt, last._id) : null,
  };
}

export async function createChat(): Promise<ChatSummary> {
  const db = await getDb();
  const now = Date.now();
  const doc: ChatDoc = {
    _id: randomUUID(),
    title: "New chat",
    createdAt: now,
    updatedAt: now,
    userId: null,
  };
  await db.collection<ChatDoc>("chats").insertOne(doc);
  return toSummary(doc);
}

export async function getChat(id: string): Promise<ChatSummary | null> {
  const db = await getDb();
  const chat = await db.collection<ChatDoc>("chats").findOne({ _id: id });
  return chat ? toSummary(chat) : null;
}

export async function updateChatTitle(
  id: string,
  title: string,
): Promise<ChatSummary | null> {
  const db = await getDb();
  const chat = await db.collection<ChatDoc>("chats").findOne({ _id: id });
  if (!chat) return null;
  const now = Date.now();
  await db
    .collection<ChatDoc>("chats")
    .updateOne({ _id: id }, { $set: { title, updatedAt: now } });
  return { id, title, createdAt: chat.createdAt, updatedAt: now };
}

export async function deleteChat(id: string): Promise<void> {
  const db = await getDb();
  await db.collection<ChatDoc>("chats").deleteOne({ _id: id });
  // One document per chat holds the whole message list (see saveMessages),
  // so deleteMany is belt-and-braces against a future schema change.
  await db.collection<MessageDoc>("messages").deleteMany({ _id: id });
}

export async function deleteAllChats(): Promise<void> {
  const db = await getDb();
  await db.collection<ChatDoc>("chats").deleteMany({});
  await db.collection<MessageDoc>("messages").deleteMany({});
}

export async function loadMessages(id: string): Promise<UIMessage[]> {
  const db = await getDb();
  const doc = await db
    .collection<MessageDoc>("messages")
    .findOne({ _id: id });
  return doc?.messages ?? [];
}

/** Runs `fn` up to `attempts` times with exponential backoff on failure. */
async function withRetry<T>(
  fn: () => Promise<T>,
  { attempts = 3, baseMs = 200 }: { attempts?: number; baseMs?: number } = {},
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i === attempts - 1) break;
      await new Promise((resolve) =>
        setTimeout(resolve, baseMs * 2 ** i),
      );
    }
  }
  throw lastErr;
}

export async function saveMessages(
  id: string,
  messages: UIMessage[],
): Promise<void> {
  const db = await getDb();
  await withRetry(async () => {
    await db
      .collection<MessageDoc>("messages")
      .updateOne(
        { _id: id },
        { $set: { messages, updatedAt: Date.now() } },
        { upsert: true },
      );
  });
}
