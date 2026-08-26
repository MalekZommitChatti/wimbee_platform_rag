"use client";

import { useEffect } from "react";
import { onMessage } from "firebase/messaging";
import { getFirebaseMessaging } from "@/lib/firebase/client";

export function FCMNotificationHandler() {
    useEffect(() => {
        if (
            typeof window === "undefined" ||
            !("Notification" in window) ||
            !("serviceWorker" in navigator)
        ) {
            return;
        }

        let unsubscribe: (() => void) | null = null;

        async function setupForegroundListener() {
            try {
                const messaging = await getFirebaseMessaging();
                if (!messaging) return;

                unsubscribe = onMessage(messaging, (payload) => {
                    console.log("[FCM] Foreground push message received:", payload);

                    if (Notification.permission !== "granted") return;

                    const title =
                        payload.notification?.title ||
                        payload.data?.title ||
                        "WimSocialBee";

                    const body =
                        payload.notification?.body ||
                        payload.data?.body ||
                        "You have a new notification.";

                    const link =
                        payload.data?.link ||
                        payload.fcmOptions?.link ||
                        "/";

                    const notification = new Notification(title, {
                        body,
                        icon: payload.notification?.icon || payload.data?.icon || "/icon-192.png",
                        data: { link },
                    });

                    notification.onclick = (event) => {
                        event.preventDefault();
                        window.focus();
                        if (link) {
                            window.location.href = link;
                        }
                        notification.close();
                    };
                });
            } catch (err) {
                console.error("[FCM] Failed to setup foreground listener:", err);
            }
        }

        setupForegroundListener();

        return () => {
            if (unsubscribe) {
                unsubscribe();
            }
        };
    }, []);

    return null;
}
