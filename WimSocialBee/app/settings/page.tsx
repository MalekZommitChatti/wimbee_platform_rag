"use client";

import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

import SettingsSidebar from "@/components/settings/SettingsSidebar";
import ProfileSettings from "@/components/settings/ProfileSettings";
import NotificationsSettings from "@/components/settings/NotificationsSettings";
import AppearanceSettings from "@/components/settings/AppearanceSettings";
import PrivacySettings from "@/components/settings/PrivacySettings";
import SecuritySettings from "@/components/settings/SecuritySettings";
import EmailSettings from "@/components/settings/EmailSettings";

export default function SettingsPage() {
  const { status } = useAuth();
  const [active, setActive] = useState<string>("profile");

  const sections = useMemo(
    () => ({
      profile: {
        label: "Profile",
        description: "Manage your personal information and profile picture.",
        element: <ProfileSettings />,
      },
      notifications: {
        label: "Notifications",
        description: "Control in-app and push notification alerts.",
        element: <NotificationsSettings />,
      },
      appearance: {
        label: "Appearance",
        description: "Choose your theme and visual preferences.",
        element: <AppearanceSettings />,
      },
      security: {
        label: "Security",
        description: "Manage authentication, passwords, 2FA, and security alerts.",
        element: <SecuritySettings />,
      },
      email: {
        label: "Email Preferences",
        description: "Configure email notifications and digest frequency.",
        element: <EmailSettings />,
      },
      privacy: {
        label: "Privacy & Visibility",
        description: "Control profile visibility, post audience, and contact privacy.",
        element: <PrivacySettings />,
      },
    }),
    []
  );

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-32 rounded bg-muted" />
          <div className="h-4 w-72 rounded bg-muted" />
          <div className="grid gap-6 pt-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div className="h-80 rounded-2xl border border-border bg-muted/40" />
            <div className="h-[520px] rounded-2xl border border-border bg-muted/40" />
          </div>
        </div>
      </div>
    );
  }

  const currentSection = sections[active as keyof typeof sections] ?? sections.profile;

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 rounded-2xl border border-border bg-card/80 px-5 py-6 shadow-sm backdrop-blur-sm sm:px-7">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">Workspace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage your account, preferences and privacy.
          </p>
        </header>

        <div className="space-y-6">
          <aside>
            <SettingsSidebar active={active} onSelect={setActive} />
          </aside>

          <main className="overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur-sm">
            <div className="border-b border-border bg-background/70 px-5 py-5 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Section
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-foreground">
                    {currentSection.label}
                  </h2>
                </div>
                <p className="max-w-md text-sm text-muted-foreground">{currentSection.description}</p>
              </div>
            </div>

            <div className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{currentSection.element}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
