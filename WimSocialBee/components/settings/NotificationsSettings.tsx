"use client";

import React, { useEffect, useState } from "react";
import { getEmailNotificationPreference, updateEmailNotificationPreference, getPushNotificationPreference, updatePushNotificationPreference } from "@/actions/user";
import { enablePushNotifications, disablePushNotifications, getPushStatus } from "@/lib/push";

export default function NotificationsSettings() {
  const [loading, setLoading] = useState(true);
  const [emailPref, setEmailPref] = useState<boolean | null>(null);
  const [pushPref, setPushPref] = useState<boolean | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPush, setSavingPush] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const e = await getEmailNotificationPreference();
        const p = await getPushNotificationPreference();
        const permission = await getPushStatus();
        if (!mounted) return;
        setEmailPref(e === null ? null : e);
        setPushPref(p === null ? (permission === "granted") : p);
      } catch (err) {
        console.warn("Failed to load notification prefs", err);
        if (!mounted) return;
        setEmailPref(null);
        setPushPref(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => { mounted = false; };
  }, []);

  const toggleEmail = async () => {
    setMessage(null);
    setSavingEmail(true);
    try {
      const next = !(emailPref === null ? true : emailPref);
      const result = await updateEmailNotificationPreference(next);
      // updateEmailNotificationPreference throws on failure; if it returns null it means column missing
      setEmailPref(result === null ? next : result);
      setMessage("Email preference saved.");
    } catch (err: unknown) {
      console.error(err);
      setMessage(
        err instanceof Error ? err.message : "Failed to save email preference."
      );
    } finally {
      setSavingEmail(false);
    }
  };

  const togglePush = async () => {
    setMessage(null);
    setSavingPush(true);
    try {
      const next = !(pushPref === null ? false : pushPref);
      if (next) {
        const ok = await enablePushNotifications();
        if (!ok) throw new Error("Browser denied push permission or not supported");
      } else {
        await disablePushNotifications();
      }
      const permission = await getPushStatus();
      const effective = permission === "granted" && next;
      const dbResult = await updatePushNotificationPreference(effective);
      setPushPref(dbResult === null ? effective : dbResult);
      setMessage(next ? "Push enabled" : "Push disabled");
    } catch (err: unknown) {
      console.error(err);
      setMessage(
        err instanceof Error ? err.message : "Failed to update push preference."
      );
    } finally {
      setSavingPush(false);
    }
  };

  if (loading) return <div className="p-6">Loading notification settings…</div>;

  return (
    <div className="p-6">
      <h3 className="text-lg font-medium">Notifications</h3>
      <p className="text-sm text-muted-foreground mt-1">Manage how the application notifies you.</p>

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium">Email notifications</div>
            <div className="text-sm text-muted-foreground">Receive important updates by email.</div>
          </div>
          <div>
            <button
              onClick={toggleEmail}
              disabled={savingEmail}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm ${savingEmail ? 'opacity-50' : 'bg-secondary hover:bg-secondary/90'}`}
            >
              {emailPref === null ? 'Unknown' : (emailPref ? 'On' : 'Off')}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium">Push notifications</div>
            <div className="text-sm text-muted-foreground">Browser push alerts (requires permission).</div>
          </div>
          <div>
            <button
              onClick={togglePush}
              disabled={savingPush}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm ${savingPush ? 'opacity-50' : 'bg-secondary hover:bg-secondary/90'}`}
            >
              {pushPref === null ? 'Unknown' : (pushPref ? 'On' : 'Off')}
            </button>
          </div>
        </div>

        {message ? <div className="text-sm text-muted-foreground">{message}</div> : null}
      </div>
    </div>
  );
}
