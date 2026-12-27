"use client";

import * as React from "react";
import {
  Download,
  MessageSquareIcon,
  MoreHorizontalIcon,
  PanelLeftCloseIcon,
  PencilIcon,
  Pin,
  PinOff,
  PlusIcon,
  Settings2,
  Share2,
  SparklesIcon,
  Trash2Icon,
  Loader2,
} from "lucide-react";

import type { ChatSummary } from "@/lib/chat-store";
import { renameTitle } from "@/lib/chat-store";
import { chatPath } from "@/lib/chat-url";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function ChatSidebar({
  chats,
  activeChatId,
  pinnedIds,
  onSelect,
  onNewChat,
  onRename,
  onDelete,
  onPin,
  onExport,
  onOpenSettings,
  hasMore,
  isLoadingMore,
  loadMore,
}: {
  chats: ChatSummary[];
  activeChatId: string;
  pinnedIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onPin: (id: string) => void;
  onExport: (id: string, title: string) => void;
  onOpenSettings: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
}) {
  const { isMobile, open, setOpenMobile, toggleSidebar } = useSidebar();
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore) {
          void loadMore();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, loadMore]);

  const pinnedChats = chats.filter((chat) => pinnedIds.has(chat.id));
  const recentChats = chats.filter((chat) => !pinnedIds.has(chat.id));

  function closeOnMobile() {
    if (isMobile) setOpenMobile(false);
  }

  function handleNewChat() {
    onNewChat();
    closeOnMobile();
  }

  function handleSelect(id: string) {
    onSelect(id);
    closeOnMobile();
  }

  return (
    <Sidebar className="border-0 py-3">
      <SidebarHeader>
        {open ? (
          <div className="flex items-center gap-2 px-1 py-1">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10">
              <SparklesIcon className="size-4 text-primary" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">
              Open Chat
            </span>
            <button
              type="button"
              onClick={toggleSidebar}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="ml-auto rounded-md p-1.5 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <PanelLeftCloseIcon className="size-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1 py-1">
            <button
              type="button"
              onClick={toggleSidebar}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex size-7 items-center justify-center rounded-lg bg-primary/10 transition-colors hover:bg-primary/20"
            >
              <SparklesIcon className="size-4" />
            </button>
          </div>
        )}
      </SidebarHeader>

      {open && (
        <SidebarContent>
          <Button
            className="mb-1 w-full shrink-0 justify-start gap-2.5 rounded-xl bg-primary px-3 py-2.5 font-medium text-primary-foreground transition-all hover:opacity-90 active:scale-[0.98]"
            onClick={handleNewChat}
          >
            <PlusIcon className="size-4 shrink-0" />
            <span className="truncate">New chat</span>
          </Button>
          <SidebarMenu className="mt-4">
            {chats.length === 0 ? (
              <p className="px-2 py-4 text-xs text-muted-foreground">
                No conversations yet.
              </p>
            ) : (
              <>
                {pinnedChats.length > 0 ? (
                  <>
                    <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
                      Pinned
                    </p>
                    {pinnedChats.map((chat) => (
                      <ChatListItem
                        key={chat.id}
                        chat={chat}
                        active={chat.id === activeChatId}
                        pinned
                        onSelect={() => handleSelect(chat.id)}
                        onRename={(title) => onRename(chat.id, title)}
                        onDelete={() => onDelete(chat.id)}
                        onPin={() => onPin(chat.id)}
                        onExport={() => onExport(chat.id, chat.title)}
                      />
                    ))}
                  </>
                ) : null}
                {recentChats.length > 0 ? (
                  <>
                    <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
                      Recents
                    </p>
                    {recentChats.map((chat) => (
                      <ChatListItem
                        key={chat.id}
                        chat={chat}
                        active={chat.id === activeChatId}
                        pinned={false}
                        onSelect={() => handleSelect(chat.id)}
                        onRename={(title) => onRename(chat.id, title)}
                        onDelete={() => onDelete(chat.id)}
                        onPin={() => onPin(chat.id)}
                        onExport={() => onExport(chat.id, chat.title)}
                      />
                    ))}
                    {isLoadingMore && (
                      <SidebarMenuItem>
                        <div className="flex items-center gap-2 px-2 py-2 text-xs text-muted-foreground">
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Loading more…</span>
                        </div>
                      </SidebarMenuItem>
                    )}
                    {hasMore && (
                      <div ref={sentinelRef} className="px-2 py-1" />
                    )}
                  </>
                ) : null}
              </>
            )}
          </SidebarMenu>
        </SidebarContent>
      )}

      {open && (
        <SidebarFooter>
          <div className="flex items-center gap-1">
            <p
              title="Next.js · shadcn/ui · AI Elements · Vercel AI SDK"
              className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
            >
              Next.js · shadcn/ui · AI Elements · Vercel AI SDK
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="rounded-md"
            >
              <Settings2 className="size-4" />
            </Button>
          </div>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}

function ChatListItem({
  chat,
  active,
  pinned,
  onSelect,
  onRename,
  onDelete,
  onPin,
  onExport,
}: {
  chat: ChatSummary;
  active: boolean;
  pinned: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onPin: () => void;
  onExport: () => void;
}) {
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(chat.title);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  function openRename() {
    setDraft(chat.title);
    setRenameOpen(true);
  }

  function commitRename() {
    const next = renameTitle(draft, chat.title);
    if (next) onRename(next);
    setRenameOpen(false);
  }

  function openShare() {
    setShareUrl(`${window.location.origin}${chatPath(chat.id)}`);
    setCopied(false);
    setShareOpen(true);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={active} onClick={onSelect} title={chat.title} className="pr-8">
        <span className="min-w-0 flex-1 truncate">{chat.title}</span>
        {pinned ? <Pin className="size-3 shrink-0 text-primary" /> : null}
      </SidebarMenuButton>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuAction
            showOnHover
            aria-label="Chat options"
            className="chat-row-action"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontalIcon className="size-4" />
          </SidebarMenuAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={onPin}>
            {pinned ? (
              <PinOff className="size-3.5" />
            ) : (
              <Pin className="size-3.5" />
            )}
            {pinned ? "Unpin chat" : "Pin chat"}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onExport}>
            <Download className="size-3.5" />
            Export chat
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openRename}>
            <PencilIcon className="size-3.5" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openShare}>
            <Share2 className="size-3.5" />
            Share
          </DropdownMenuItem>
          <DropdownMenuItem destructive onSelect={() => setDeleteOpen(true)}>
            <Trash2Icon className="size-3.5" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={renameOpen}
        onOpenChange={(open) => {
          if (!open) setDraft(chat.title);
          setRenameOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename chat</DialogTitle>
            <DialogDescription>
              Give this conversation a new name.
            </DialogDescription>
          </DialogHeader>
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitRename();
              if (event.key === "Escape") setRenameOpen(false);
            }}
            aria-label="Chat title"
            className="w-full rounded-md border border-border bg-surface-2 px-2.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDraft(chat.title);
                setRenameOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button onClick={commitRename}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete chat?</DialogTitle>
            <DialogDescription>
              Delete &quot;{chat.title}&quot;? This will remove the conversation
              and its messages.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setDeleteOpen(false);
                onDelete();
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Share chat</DialogTitle>
            <DialogDescription>
              Copy this link to share the conversation.
            </DialogDescription>
          </DialogHeader>
          <input
            readOnly
            value={shareUrl}
            aria-label="Chat share link"
            className="w-full rounded-md border border-border bg-surface-2 px-2.5 py-2 text-sm text-foreground focus:outline-none"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShareOpen(false)}>
              Close
            </Button>
            <Button onClick={copyLink}>
              {copied ? "Copied" : "Copy link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarMenuItem>
  );
}