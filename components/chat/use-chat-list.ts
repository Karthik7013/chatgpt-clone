"use client";

import * as React from "react";

import {
  createChat,
  listChats,
  type ChatSummary,
} from "@/lib/chat-store";
import { writeChatUrl } from "@/lib/chat-url";
import { CHAT_ERROR } from "@/components/chat/chat-errors";

/**
 * Owns the chat list and bootstrap lifecycle: loading chats once, deciding
 * which chat opens first (deep link, newest, or fresh), and surfacing storage
 * errors. Exposes `chats` and `setChats` so other hooks can read/mutate the
 * list. Returns `activeTitle` as a derived value.
 */
export function useChatList(initialChatId?: string) {
  const [chats, setChats] = React.useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  const [storageError, setStorageError] = React.useState<string | null>(null);

  const activeTitle =
    chats.find((chat) => chat.id === activeChatId)?.title ?? "New chat";

  const initialChatIdRef = React.useRef(initialChatId);
  React.useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const existing = await listChats();
        if (cancelled) return;

        const requested = initialChatIdRef.current
          ? existing.find((chat) => chat.id === initialChatIdRef.current)
          : undefined;

        if (requested) {
          setChats(existing);
          setActiveChatId(requested.id);
          return;
        }

        if (existing.length > 0) {
          setChats(existing);
          setActiveChatId(existing[0].id);
          writeChatUrl(existing[0].id, "replace");
          return;
        }

        const chat = await createChat();
        if (cancelled) return;
        setChats([chat]);
        setActiveChatId(chat.id);
        writeChatUrl(chat.id, "replace");
      } catch (err) {
        console.error("Failed to bootstrap chats:", err);
        if (cancelled) return;
        setStorageError(CHAT_ERROR.bootstrap);
      } finally {
        if (!cancelled) setReady(true);
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    chats,
    setChats,
    activeChatId,
    setActiveChatId,
    ready,
    storageError,
    setStorageError,
    activeTitle,
  };
}
