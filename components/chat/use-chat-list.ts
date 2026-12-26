"use client";

import * as React from "react";

import {
  createChat,
  listChats,
  PAGE_SIZE,
  type ChatPage,
  type ChatSummary,
} from "@/lib/chat-store";
import { writeChatUrl } from "@/lib/chat-url";
import { CHAT_ERROR } from "@/components/chat/chat-errors";

/**
 * Owns the chat list and bootstrap lifecycle: loading chats once, deciding
 * which chat opens first (deep link, newest, or fresh), and surfacing storage
 * errors. Exposes `chats` and `setChats` so other hooks can read/mutate the
 * list. Returns `activeTitle` as a derived value.
 *
 * Pagination is cursor-based: boot loads page 1, and `loadMore()` appends
 * subsequent pages as the user scrolls. A deep link not present on page 1
 * triggers repeated `loadMore()` calls until the chat is found or pages are
 * exhausted.
 */
export function useChatList(initialChatId?: string) {
  const [chats, setChats] = React.useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  const [storageError, setStorageError] = React.useState<string | null>(null);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const isLoadingMoreRef = React.useRef(false);

  const activeTitle =
    chats.find((chat) => chat.id === activeChatId)?.title ?? "New chat";

  const initialChatIdRef = React.useRef(initialChatId);
  const cursorRef = React.useRef<string | null>(null);
  const hasMoreRef = React.useRef(false);

  const loadMore = React.useCallback(async (): Promise<ChatPage | null> => {
    if (isLoadingMoreRef.current || !hasMoreRef.current) return null;
    const nextCursor = cursorRef.current;
    if (!nextCursor) return null;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      const page = await listChats({ cursor: nextCursor, limit: PAGE_SIZE });
      setChats((prev) => [...prev, ...page.chats]);
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
      cursorRef.current = page.nextCursor;
      hasMoreRef.current = page.hasMore;
      return page;
    } catch (err) {
      console.error("Failed to load more chats:", err);
      setStorageError(CHAT_ERROR.loadMore);
      hasMoreRef.current = false;
      return null;
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const page = await listChats({ limit: PAGE_SIZE });
        if (cancelled) return;

        setCursor(page.nextCursor);
        setHasMore(page.hasMore);
        cursorRef.current = page.nextCursor;
        hasMoreRef.current = page.hasMore;

        const requested = initialChatIdRef.current
          ? page.chats.find((chat) => chat.id === initialChatIdRef.current)
          : undefined;

        if (requested) {
          setChats(page.chats);
          setActiveChatId(requested.id);
          return;
        }

        if (page.chats.length > 0) {
          setChats(page.chats);
          setActiveChatId(page.chats[0].id);
          writeChatUrl(page.chats[0].id, "replace");

          // Deep link not on page 1: keep loading pages until found or
          // exhausted, then fall back to the first chat already loaded.
          if (initialChatIdRef.current) {
            while (hasMoreRef.current) {
              const next = await loadMore();
              if (!next) break;
              const found = next.chats.find(
                (chat) => chat.id === initialChatIdRef.current,
              );
              if (found) {
                setActiveChatId(found.id);
                break;
              }
            }
          }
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
  }, [loadMore]);

  return {
    chats,
    setChats,
    activeChatId,
    setActiveChatId,
    ready,
    storageError,
    setStorageError,
    activeTitle,
    cursor,
    hasMore,
    isLoadingMore,
    loadMore,
  };
}
