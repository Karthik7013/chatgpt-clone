"use client";

import * as React from "react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Bell,
  Loader2,
  Monitor,
  Moon,
  Sun,
  Shield,
  Trash2,
  User,
} from "lucide-react";


type Section = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const SECTIONS: Section[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Monitor },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "danger", label: "Danger zone", icon: Shield },
];

function Row({
  label,
  description,
  children,
  controlClassName,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
  controlClassName?: string;
}) {
  return (
    <div className="flex flex-col gap-2 border-b py-4 first:border-t-0 last:border-b-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {description && (
          <span className="text-sm text-muted-foreground">{description}</span>
        )}
      </div>
      <div className={controlClassName ?? "w-full shrink-0 sm:w-64 lg:w-80"}>
        {children}
      </div>
    </div>
  );
}

export function Settings({
  deleteAllChats,
}: {
  deleteAllChats: () => Promise<void>;
}) {
  const { theme, setTheme } = useTheme();
  const [activeSection, setActiveSection] = React.useState<string>("profile");
  const [deleteConfirm, setDeleteConfirm] = React.useState(false);

  return (
    <div className="flex flex-col gap-6">

      {/* Full width: nav rail left, content right */}
      <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-6">
        {/* Left section navigation */}
        <nav className="flex hidden flex-col gap-1 lg:flex sticky top-24">
          {SECTIONS.map((section) => {
            const active = activeSection === section.id;
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveSection(section.id)}
                className={`
                  flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 outline-none
                  ${active
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"}
                `}
              >
                <Icon className="size-4 shrink-0 transition-colors duration-150" />
                {section.label}
              </button>
            );
          })}
        </nav>

        {/* Mobile section selector */}
        <div className="lg:hidden">
          <div className="mb-4 flex flex-wrap gap-2">
            {SECTIONS.map((section) => {
              const active = activeSection === section.id;
              const Icon = section.icon;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  aria-pressed={active}
                  className={`
                    inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors
                    ${active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-border hover:bg-accent"}
                  `}
                >
                  <Icon className="size-4 shrink-0" />
                  {section.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main content */}
        <main className="flex flex-col gap-6 overflow-y-auto overflow-x-hidden h-150">
          {activeSection === "profile" && <ProfileSection />}
          {activeSection === "appearance" && (
            <AppearanceSection theme={theme} setTheme={setTheme} />
          )}
          {activeSection === "notifications" && <NotificationsSection />}
          {activeSection === "danger" && (
            <DangerSection onOpenDelete={() => setDeleteConfirm(true)} />
          )}
        </main>
      </div>

      {/* Delete all dialog */}
      <DeleteAllDialog
        open={deleteConfirm}
        onOpenChange={setDeleteConfirm}
        onDeleteAll={deleteAllChats}
      />
    </div>
  );
}

function ProfileSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>
          Your name, photo and bio appear on tasks you own and in notes you
          leave on conversations.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Row label="Full name" description="Your public display name.">
          <Input placeholder="Your name" />
        </Row>
        <Row label="Email" description="A verified email to display.">
          <Input type="email" placeholder="you@example.com" />
        </Row>
        <Row label="Job title" description="Shown next to your name.">
          <Input placeholder="Title" />
        </Row>
        <Row
          label="Initials instead of a photo"
          description="Leave empty to use the first letters of your name."
        >
          <Input
            maxLength={2}
            placeholder="AB"
            className="font-mono uppercase"
          />
        </Row>
      </CardContent>
      <CardFooter>
        <Button>Save profile</Button>
      </CardFooter>
    </Card>
  );
}

function AppearanceSection({
  theme,
  setTheme,
}: {
  theme: string | undefined;
  setTheme: (theme: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>
          Colours for every surface and how the app looks on your device.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Row
          label="Color mode"
          description="System follows the setting on your device."
          controlClassName="w-full sm:flex-1"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {["light", "dark", "system"].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                className={`
                  flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors
                  ${theme === value
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-accent"}
                `}
              >
                {value === "system" ? (
                  <Monitor className="size-4 shrink-0" />
                ) : value === "dark" ? (
                  <Moon className="size-4 shrink-0" />
                ) : (
                  <Sun className="size-4 shrink-0" />
                )}
                {value.charAt(0).toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
        </Row>
      </CardContent>
    </Card>
  );
}

function NotificationsSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>
          Choose which alerts reach you and how they are delivered.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Notification settings are managed per conversation in the chat view.
        </p>
      </CardContent>
    </Card>
  );
}

function DangerSection({
  onOpenDelete,
}: {
  onOpenDelete: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Danger zone</CardTitle>
        <CardDescription>
          Actions that cannot be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Row label="Delete all chats">
          <Button
            variant="destructive"
            onClick={onOpenDelete}
            className="flex items-center gap-2"
          >
            <Trash2 className="size-4 shrink-0" />
            Delete everything
          </Button>
        </Row>
      </CardContent>
    </Card>
  );
}

export function DeleteAllDialog({
  open,
  onOpenChange,
  onDeleteAll,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleteAll: () => Promise<void>;
}) {
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  async function handleDelete() {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteAll();
      onOpenChange(false);
    } catch {
      setDeleteError("Could not delete all chats.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete all chats?</DialogTitle>
          <DialogDescription>
            This will permanently delete every conversation and its messages.
            This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {deleteError ? (
          <DialogContent className="sm:max-w-sm p-0">
            <DialogHeader>
              <DialogTitle>Delete failed</DialogTitle>
              <DialogDescription>{deleteError}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteError(null)}>
                Try again
              </Button>
              <Button variant="destructive" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 shrink-0 animate-spin" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 className="size-4 shrink-0" />
                  Delete everything
                </>
              )}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
