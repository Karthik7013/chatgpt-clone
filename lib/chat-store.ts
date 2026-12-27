import type { UIMessage } from "ai";

/**
 * Client-safe chat API wrapper.
 *
 * This module is imported by client components (`use client`), so it must
 * NEVER import `mongodb`, `node:*`, or any other server-only module.
 * All persistence goes through `/api/chats/*` fetch calls. Server-side
 * MongoDB logic lives in `lib/server/chat-repository.ts`.
 */

export type ChatSummary = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

export type ChatPage = {
  chats: ChatSummary[];
  hasMore: boolean;
  nextCursor: string | null;
};

export const PAGE_SIZE = 20;

const JSON_HEADERS = { "Content-Type": "application/json" };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // non-JSON error body; keep the status-based message
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function listChats({
  cursor,
  limit = PAGE_SIZE,
}: { cursor?: string; limit?: number } = {}): Promise<ChatPage> {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  if (limit !== PAGE_SIZE) params.set("limit", String(limit));
  const path = `/api/chats${params.toString() ? `?${params.toString()}` : ""}`;
  return request<ChatPage>(path);
}

export async function createChat(): Promise<ChatSummary> {
  return request<ChatSummary>("/api/chats", {
    method: "POST",
    headers: JSON_HEADERS,
  });
}

export async function renameChat(id: string, title: string): Promise<void> {
  await request<unknown>(`/api/chats/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify({ title }),
  });
}

export async function generateChatTitle(
  id: string,
  messages: UIMessage[],
  model?: string,
): Promise<string> {
  const data = await request<{ title: string }>(
    `/api/chats/${encodeURIComponent(id)}/title`,
    {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ messages, model }),
    },
  );
  return data.title;
}

export async function deleteChat(id: string): Promise<void> {
  await request<unknown>(`/api/chats/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function deleteAllChats(): Promise<void> {
  await request<unknown>("/api/chats", { method: "DELETE" });
}

export async function loadMessages(id: string): Promise<UIMessage[]> {
  return request<UIMessage[]>(
    `/api/chats/${encodeURIComponent(id)}/messages`,
  );
}

export async function saveMessages(
  id: string,
  messages: UIMessage[],
): Promise<void> {
  await request<unknown>(`/api/chats/${encodeURIComponent(id)}/messages`, {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify(messages),
  });
}

/** Derives a short chat title from the first user message's text parts. */
export function titleFromMessage(message: UIMessage): string {
  const text = message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .trim();
  if (!text) return "New chat";
  return text.length > 48 ? `${text.slice(0, 48)}…` : text;
}

/** Trims a rename draft. Returns the new title, or null when empty/unchanged. */
export function renameTitle(draft: string, current: string): string | null {
  const trimmed = draft.trim();
  return trimmed && trimmed !== current ? trimmed : null;
}
