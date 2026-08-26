"use client";

import { requestFCMToken } from "@/lib/firebase/getToken";
import { saveFCMToken, deactivateFCMToken } from "@/actions/notification";

/**
 * Enable FCM push notifications for the current user.
 *
 * Flow:
 *   1. Check browser support
 *   2. Request notification permission (if not yet granted)
 *   3. Generate an FCM token via getToken (registers /firebase-messaging-sw.js)
 *   4. Persist the token to push_subscriptions with is_active = true
 *
 * @returns true on success, false otherwise
 */
export async function enablePushNotifications(): Promise<boolean> {
    if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        !("serviceWorker" in navigator)
    ) {
        console.warn("[FCM] Push notifications or Service Worker not supported in this browser.");
        return false;
    }

    // Request permission if not yet decided
    if (Notification.permission === "default") {
        const granted = await Notification.requestPermission();
        if (granted !== "granted") {
            console.warn("[FCM] Notification permission was denied by the user.");
            return false;
        }
    }

    if (Notification.permission !== "granted") {
        console.warn(`[FCM] Notification permission is "${Notification.permission}".`);
        return false;
    }

    // Generate FCM token (this also ensures /firebase-messaging-sw.js is registered and ready)
    const token = await requestFCMToken();
    if (!token) {
        console.error("[FCM] Failed to generate FCM token.");
        return false;
    }

    // Save to push_subscriptions via server action
    try {
        await saveFCMToken(token);
        console.log("[FCM] FCM Token successfully saved to push_subscriptions.");
        return true;
    } catch (saveErr) {
        console.error("[FCM] Failed to save token to database:", saveErr);
        return false;
    }
}

/**
 * Disable FCM push notifications for the current user.
 *
 * Deactivates the token in push_subscriptions (is_active = false).
 * Does NOT unregister the service worker — the token simply becomes inactive.
 *
 * @returns true on success, false otherwise
 */
export async function disablePushNotifications(): Promise<boolean> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
        return false;
    }

    // Attempt to get the current FCM token so we can deactivate it
    try {
        const token = await requestFCMToken();
        if (token) {
            await deactivateFCMToken(token);
            console.log("[FCM] Token deactivated in database.");
        }
    } catch (err) {
        console.error("[FCM] Failed to deactivate token:", err);
    }

    return true;
}

/**
 * Check the current browser notification permission status.
 */
export async function getPushStatus(): Promise<"granted" | "denied" | "default" | "unsupported"> {
    if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        !("serviceWorker" in navigator)
    ) {
        return "unsupported";
    }

    return Notification.permission;
}
