"use client";

import { Suspense, use } from "react";
import { ChatApp } from "@/components/chat";

export default function ChatPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = use(params);
  return (
    <Suspense fallback={
      <div className="flex h-dvh w-full items-center justify-center bg-background">
        <span className="size-6 animate-spin rounded-full border-4 border-border border-t-primary" />
      </div>
    }>
      <ChatApp initialChatId={chatId} />
    </Suspense>
  );
}
