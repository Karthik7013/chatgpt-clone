"use client";

import * as React from "react";
import type { UIMessage } from "ai";

import {
  createChat,
  deleteAllChats,
  deleteChat,
  loadMessages,
  renameChat,
  titleFromMessage,
  type ChatSummary,
} from "@/lib/chat-store";
import { dedupeById } from "@/lib/chat-list";
import { writeChatUrl } from "@/lib/chat-url";
import { CHAT_ERROR } from "@/components/chat/chat-errors";

/**
 * Every operation on the chat list: opening, creating, renaming, deleting,
 * and naming a chat after its first message.
 *
 * `storageError` is surfaced to the user rather than thrown, because most of
 * these failures (an unreachable database) should leave the app usable.
 */
export function useChatActions({
  chats,
  activeChatId,
  setChats,
  setActiveChatId,
  setStorageError,
}: {
  chats: ChatSummary[];
  activeChatId: string | null;
  setChats: React.Dispatch<React.SetStateAction<ChatSummary[]>>;
  setActiveChatId: React.Dispatch<React.SetStateAction<string | null>>;
  setStorageError: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  /** Opens a chat and records it in history so Back returns to the previous one. */
  function selectChat(id: string) {
    // Re-selecting the open chat must not stack up history entries.
    if (id === activeChatId) return;
    setActiveChatId(id);
    writeChatUrl(id, "push");
  }

  async function newChat() {
    // Already sitting on an empty chat: stay put rather than stacking up
    // empty chats the user cannot tell apart. Staying put also means leaving
    // the URL alone.
    if (activeChatId) {
      try {
        const messages = await loadMessages(activeChatId);
        if (messages.length === 0) return;
      } catch {
        // If we cannot tell whether it is empty, go ahead and create one.
      }
    }

    try {
      const chat = await createChat();
      setChats((prev) => dedupeById([chat, ...prev]));
      setActiveChatId(chat.id);
      writeChatUrl(chat.id, "push");
    } catch (err) {
      console.error("Failed to create chat:", err);
      setStorageError(CHAT_ERROR.create);
    }
  }

  async function renameChatById(id: string, title: string) {
    try {
      await renameChat(id, title);
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === id ? { ...chat, title, updatedAt: Date.now() } : chat,
        ),
      );
    } catch (err) {
      console.error("Failed to rename chat:", err);
      setStorageError(CHAT_ERROR.rename);
    }
  }

  async function deleteChatById(id: string) {
    try {
      await deleteChat(id);

      if (id !== activeChatId) {
        setChats((prev) => prev.filter((chat) => chat.id !== id));
        return;
      }

      // The open chat was deleted, so move to another one, creating a fresh
      // chat if that was the last one. Replacing the URL keeps the deleted
      // chat's id out of the history, where it could only 404.
      const remaining = chats.filter((chat) => chat.id !== id);
      if (remaining.length > 0) {
        setChats(remaining);
        setActiveChatId(remaining[0].id);
        writeChatUrl(remaining[0].id, "replace");
      } else {
        const chat = await createChat();
        setChats([chat]);
        setActiveChatId(chat.id);
        writeChatUrl(chat.id, "replace");
      }
    } catch (err) {
      console.error("Failed to delete chat:", err);
      setStorageError(CHAT_ERROR.remove);
    }
  }

  async function deleteAllChatsAction() {
    try {
      await deleteAllChats();

      setChats([]);
      setActiveChatId(null);

      const chat = await createChat();
      setChats([chat]);
      setActiveChatId(chat.id);
      writeChatUrl(chat.id, "replace");
    } catch (err) {
      console.error("Failed to delete all chats:", err);
      setStorageError(CHAT_ERROR.remove);
    }
  }

  function sanitizeFileName(title: string) {
    return title.replace(/[\\/:*?"<>|]+/g, "").trim() || "chat";
  }

function messagesToMarkdown(title: string, messages: UIMessage[]) {
  const lines: string[] = [`# ${title}`, "", `Exported ${new Date().toISOString()}`, ""];
  for (const message of messages) {
    const role =
      message.role === "user"
        ? "User"
        : message.role === "assistant"
          ? "Assistant"
          : message.role;
    lines.push(`## ${role}`, "");
    for (const part of message.parts) {
      if (part.type === "text") {
        lines.push(part.text, "");
      } else if (part.type === "reasoning") {
        lines.push(
          part.text
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n"),
          "",
        );
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}

  async function exportChatById(id: string, title: string) {
    try {
      const messages = await loadMessages(id);
      const content = messagesToMarkdown(title, messages);
      const blob = new Blob([content], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${sanitizeFileName(title)}.md`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export chat:", err);
      setStorageError(CHAT_ERROR.export);
    }
  }

  /** Names the chat after its first user message, so the sidebar is readable. */
  async function nameFromFirstMessage(id: string, message: UIMessage) {
    try {
      const title = titleFromMessage(message);
      await renameChat(id, title);
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === id ? { ...chat, title, updatedAt: Date.now() } : chat,
        ),
      );
    } catch (err) {
      console.error("Failed to update chat:", err);
      setStorageError(CHAT_ERROR.renameFromMessage);
    }
  }

  return {
    newChat,
    selectChat,
    renameChatById,
    deleteChatById,
    deleteAllChats: deleteAllChatsAction,
    exportChatById,
    nameFromFirstMessage,
  };
}
