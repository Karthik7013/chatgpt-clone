"use client";

import * as React from "react";
import { MessageCirclePlus, Trash2 } from "lucide-react";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { renameTitle } from "@/lib/chat-store";
import { cn } from "@/lib/utils";

export function ChatHeader({
  title,
  onRename,
  onDelete,
  onNewChat,
}: {
  title: string;
  onRename: (title: string) => void;
  onDelete: () => void;
  onNewChat?: () => void;
}) {
  const [isRenaming, setIsRenaming] = React.useState(false);
  const [draft, setDraft] = React.useState(title);

  function startRenaming() {
    setDraft(title);
    setIsRenaming(true);
  }

  function commitRename() {
    setIsRenaming(false);
    const next = renameTitle(draft, title);
    if (next) onRename(next);
  }

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 bg-background px-4">
      <SidebarTrigger />
      <span
        onClick={startRenaming}
        className={cn(
          "truncate text-sm font-medium cursor-pointer select-none hover:text-foreground",
          isRenaming ? "hidden" : undefined,
        )}
      >
        {title}
      </span>
      {isRenaming ? (
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitRename}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitRename();
            if (event.key === "Escape") setIsRenaming(false);
          }}
          aria-label="Rename chat"
          className="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-sm text-foreground focus:outline-none"
        />
      ) : null}

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {onNewChat ? (
          <button
            type="button"
            aria-label="New chat"
            onClick={onNewChat}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <MessageCirclePlus className="size-4" />
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Delete chat"
          onClick={onDelete}
          className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </header>
  );
}
