"use client";

import * as React from "react";

import { dedupeById } from "@/lib/chat-list";
import { chatIdFromPath, writeChatUrl } from "@/lib/chat-url";
import type { ChatSummary } from "@/lib/chat-store";
import { listChats, PAGE_SIZE } from "@/lib/chat-store";

/**
 * Handles Back/Forward navigation between chats. The browser has already
 * written the URL by the time `popstate` fires, so this only opens the chat
 * at the current URL — writing history again here would trap the user.
 */
export function useChatNavigation({
  chats,
  activeChatId,
  setChats,
  setActiveChatId,
  ready,
}: {
  chats: ChatSummary[];
  activeChatId: string | null;
  setChats: React.Dispatch<React.SetStateAction<ChatSummary[]>>;
  setActiveChatId: React.Dispatch<React.SetStateAction<string | null>>;
  ready: boolean;
}) {
  React.useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    async function onPopState() {
      const id = chatIdFromPath(window.location.pathname);
      if (!id || id === activeChatId) return;

      const known = chats.some((chat) => chat.id === id);
      if (known) {
        setActiveChatId(id);
        return;
      }

      try {
        const existing = dedupeById(
          (await listChats({ limit: PAGE_SIZE })).chats,
        );
        if (cancelled) return;

        const requested = existing.find((chat) => chat.id === id);
        if (requested) {
          setChats(existing);
          setActiveChatId(requested.id);
          return;
        }

        if (existing.length === 0) return;
        setChats(existing);
        setActiveChatId(existing[0].id);
        writeChatUrl(existing[0].id, "replace");
      } catch (err) {
        console.error("Failed to open chat from history:", err);
      }
    }

    window.addEventListener("popstate", onPopState);
    return () => {
      cancelled = true;
      window.removeEventListener("popstate", onPopState);
    };
  }, [chats, activeChatId, ready, setChats, setActiveChatId]);
}
