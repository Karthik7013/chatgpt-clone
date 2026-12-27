"use client";

import Link from "next/link";

import { Settings } from "@/components/settings/settings";
import { useChats } from "@/components/chat/use-chats";

export default function SettingsPage() {
  const { deleteAllChats } = useChats();
  return (
    <main className="h-dvh w-full p-4">
        <div className="flex items-center gap-2 mb-6">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md p-2"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-4"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
        </div>
        <Settings deleteAllChats={deleteAllChats} />
    </main>
  );
}
