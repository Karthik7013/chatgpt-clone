"use client";

import * as React from "react";

import { CircleAlert, Loader2 } from "lucide-react";

import { Settings } from "@/components/settings/settings";
import { ChatSidebar } from "@/components/chat/sidebar";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatWindow } from "@/components/chat/window";
import { ErrorBanner } from "@/components/chat/error-banner";
import { useChats } from "@/components/chat/use-chats";
import { chatPath } from "@/lib/chat-url";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

/**
 * The chat screen: the chat list on the left, the open conversation on the
 * right. All of the state lives in `useChats`; this component only decides
 * what to show for each state and wires the pieces together.
 */
export function ChatApp({ initialChatId }: { initialChatId?: string } = {}) {
  const {
    chats,
    activeChatId,
    activeTitle,
    ready,
    storageError,
    dismissStorageError,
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
  } = useChats(initialChatId);

  const [settingsOpen, setSettingsOpen] = React.useState(false);

  if (!ready) return <FullPageSpinner />;

  if (!activeChatId) {
    return <StorageErrorScreen message={storageError ?? "No chat available."} />;
  }

  return (
    <>
      <SidebarProvider className="sidebar-inset-wrapper">
        <ChatSidebar
          chats={chats}
          activeChatId={activeChatId}
          pinnedIds={pinnedIds}
          onSelect={selectChat}
          onNewChat={() => void newChat()}
          onRename={(id, title) => void renameChatById(id, title)}
          onDelete={(id) => void deleteChatById(id)}
          onPin={(id) => void togglePin(id)}
          onExport={(id, title) => void exportChatById(id, title)}
          onOpenSettings={() => setSettingsOpen(true)}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          loadMore={loadMore}
        />

        <SidebarInset className="md:p-3 bg-sidebar md:pl-0">
          <div className="flex h-full flex-1 flex-row overflow-hidden bg-background md:rounded-md">
            <div className="flex flex-1 flex-col overflow-hidden">
              <ChatHeader
                title={activeTitle}
                pinned={pinnedIds.has(activeChatId)}
                onRename={(title) => void renameChatById(activeChatId, title)}
                onDelete={() => void deleteChatById(activeChatId)}
                onPin={() => void togglePin(activeChatId)}
                onExport={() => void exportChatById(activeChatId, activeTitle)}
                onShare={() =>
                  `${window.location.origin}${chatPath(activeChatId)}`
                }
              />

              {storageError ? (
                <ErrorBanner message={storageError} className="mx-4 mt-2">
                  <button
                    type="button"
                    onClick={dismissStorageError}
                    className="rounded hover:underline"
                  >
                    Dismiss
                  </button>
                </ErrorBanner>
              ) : null}

              <div className="flex flex-1 flex-col overflow-hidden">
              <ChatWindow
                key={activeChatId}
                chatId={activeChatId}
                onFirstMessage={(message) =>
                  void nameFromFirstMessage(activeChatId, message)
                }
                onTitleGenerated={(title) =>
                  void renameChatById(activeChatId, title)
                }
              />
              </div>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-[640px]">
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
            <DialogDescription>
              Your profile, how the app looks and which alerts reach you.
            </DialogDescription>
          </DialogHeader>
          <Settings deleteAllChats={deleteAllChats} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function FullPageSpinner() {
  return (
    <div className="flex h-dvh w-full items-center justify-center bg-background">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/** Shown when there is no chat to open, e.g. the database is unreachable. */
function StorageErrorScreen({ message }: { message: string }) {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center gap-3 bg-background">
      <CircleAlert className="size-8 text-danger" />
      <p className="max-w-sm text-center text-sm text-muted-foreground">{message}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Retry
      </button>
    </div>
  );
}
