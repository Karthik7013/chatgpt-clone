"use client";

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
    nameFromFirstMessage,
  } = useChatActions({
    chats,
    activeChatId,
    setChats,
    setActiveChatId,
    setStorageError,
  });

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
    nameFromFirstMessage,
  };
}
