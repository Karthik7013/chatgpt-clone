"use client";

import * as React from "react";
import {
  Download,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Share2,
  Trash2,
} from "lucide-react";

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
import { SidebarTrigger } from "@/components/ui/sidebar";
import { renameTitle } from "@/lib/chat-store";

export function ChatHeader({
  title,
  pinned,
  onRename,
  onDelete,
  onPin,
  onExport,
  onShare,
}: {
  title: string;
  pinned: boolean;
  onRename: (title: string) => void;
  onDelete: () => void;
  onPin: () => void;
  onExport: () => void;
  onShare: () => string;
}) {
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(title);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  function openRename() {
    setDraft(title);
    setRenameOpen(true);
  }

  function commitRename() {
    const next = renameTitle(draft, title);
    if (next) onRename(next);
    setRenameOpen(false);
  }

  function openShare() {
    setShareUrl(onShare());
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
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-2 bg-background px-4">
      <SidebarTrigger />
      <div className="flex-1">
        <span
          role="button"
          tabIndex={0}
          onClick={openRename}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openRename();
            }
          }}
          className="min-w-0 truncate max-w-60 cursor-pointer text-sm font-medium select-none hover:text-foreground"
          title="Rename chat"
        >
          {title}
        </span>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Chat options"
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <MoreVertical className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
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
            <Pencil className="size-3.5" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openShare}>
            <Share2 className="size-3.5" />
            Share
          </DropdownMenuItem>
          <DropdownMenuItem destructive onSelect={() => setDeleteOpen(true)}>
            <Trash2 className="size-3.5" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={renameOpen}
        onOpenChange={(open) => {
          if (!open) setDraft(title);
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
                setDraft(title);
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
              Delete &quot;{title}&quot;? This will remove the conversation and
              its messages.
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
            <Button
              variant="outline"
              onClick={() => setShareOpen(false)}
            >
              Close
            </Button>
            <Button onClick={copyLink}>
              {copied ? "Copied" : "Copy link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}