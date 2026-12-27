"use client";

import * as React from "react";

import { useChatList } from "@/components/chat/use-chat-list";
import { useChatNavigation } from "@/components/chat/use-chat-navigation";
import { useChatActions } from "@/components/chat/use-chat-actions";

/**
 * Owns the chat list and every operation on it: which chat is open, creating,
 * renaming, deleting, and naming a chat after its first message.
 *
 * Bootstrap + list state live in `useChatList`; Back/Forward navigation lives
 * in `useChatNavigation`; row operations live in `useChatActions`. The return
 * shape is the component-facing API — `app.tsx` destructures it, so keep it
 * stable.
 */
export function useChats(initialChatId?: string) {
  const {
    chats,
    setChats,
    activeChatId,
    setActiveChatId,
    ready,
    storageError,
    setStorageError,
    activeTitle,
    hasMore,
    isLoadingMore,
    loadMore,
  } = useChatList(initialChatId);

  useChatNavigation({
    chats,
    activeChatId,
    setChats,
    setActiveChatId,
    ready,
  });

  const {
    newChat,
    selectChat,
    renameChatById,
    deleteChatById,
    deleteAllChats,
    exportChatById,
    nameFromFirstMessage,
  } = useChatActions({
    chats,
    activeChatId,
    setChats,
    setActiveChatId,
    setStorageError,
  });

  const [pinnedIds, setPinnedIds] = React.useState<ReadonlySet<string>>(
    new Set(),
  );

  function togglePin(id: string) {
    setPinnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return {
    chats,
    activeChatId,
    activeTitle,
    ready,
    storageError,
    dismissStorageError: () => setStorageError(null),
    newChat,
    selectChat,
    renameChatById,
    deleteChatById,
    deleteAllChats,
    exportChatById,
    pinnedIds,
    togglePin,
    nameFromFirstMessage,
    hasMore,
    isLoadingMore,
    loadMore,
  };
}
