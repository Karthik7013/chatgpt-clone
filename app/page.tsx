import { ChatApp } from "@/components/chat";
import { Suspense } from "react";

export default function Home() {
  return (
    <Suspense fallback={
      <div className="flex h-dvh w-full items-center justify-center bg-background">
        <span className="size-6 animate-spin rounded-full border-4 border-border border-t-primary" />
      </div>
    }>
      <ChatApp />
    </Suspense>
  );
}
