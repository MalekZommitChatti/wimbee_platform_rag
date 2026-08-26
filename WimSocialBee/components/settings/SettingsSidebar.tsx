"use client";

import React from "react";
import {
  Bell,
  BrushCleaning,
  Lock,
  Mail,
  Shield,
  User,
  Sparkles,
} from "lucide-react";

type Item = {
  key: string;
  label: string;
  disabled?: boolean;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
};

export default function SettingsSidebar({
  active,
  onSelect,
}: {
  active: string;
  onSelect: (key: string) => void;
}) {
  const items: Item[] = [
    { key: "profile", label: "Profile", description: "Personal details", icon: User },
    { key: "notifications", label: "Notifications", description: "Alerts & preferences", icon: Bell },
    { key: "appearance", label: "Appearance", description: "Theme & look", icon: BrushCleaning },
    { key: "security", label: "Security", description: "Sign-in controls", icon: Shield, disabled: true },
    { key: "email", label: "Email", description: "Inbox settings", icon: Mail, disabled: true },
    { key: "privacy", label: "Privacy", description: "Data controls", icon: Lock, disabled: true },
  ];

  return (
    <nav className="w-full">
      <div className="rounded-2xl border border-border bg-card/80 p-2 shadow-sm backdrop-blur-sm">
        <div className="px-3 pb-2 pt-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Workspace
          </p>
        </div>

        <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.key;

            return (
              <li key={item.key} className="min-w-[180px] lg:min-w-0">
                <button
                  type="button"
                  onClick={() => !item.disabled && onSelect(item.key)}
                  disabled={item.disabled}
                  aria-pressed={isActive}
                  className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition-all duration-200 ${
                    isActive
                      ? "border-primary/40 bg-primary/10 text-primary shadow-sm"
                      : item.disabled
                        ? "cursor-not-allowed border-transparent bg-transparent text-muted-foreground opacity-60"
                        : "border-transparent bg-transparent text-foreground/80 hover:border-border hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                        isActive
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : item.disabled
                            ? "border-muted bg-muted text-muted-foreground"
                            : "border-border bg-muted/50 text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{item.label}</span>
                      {item.description && (
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                          {item.description}
                        </span>
                      )}
                    </span>
                  </span>

                  {item.disabled ? (
                    <span className="rounded-full border border-dashed border-muted-foreground/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      Soon
                    </span>
                  ) : isActive ? (
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
