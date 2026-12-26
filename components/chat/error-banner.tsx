"use client";

import * as React from "react";
import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

/** One shared danger banner; callers add actions (Dismiss, Reload) as children. */
export function ErrorBanner({
  message,
  children,
  className,
}: {
  message: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Alert variant="destructive" className={cn(className)}>
      <CircleAlert className="size-3.5 shrink-0" />
      <AlertDescription>{message}</AlertDescription>
      {children}
    </Alert>
  );
}
