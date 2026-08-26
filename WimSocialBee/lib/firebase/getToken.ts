"use client";

import { getToken } from "firebase/messaging";
import { getFirebaseMessaging } from "./client";

export async function requestFCMToken(): Promise<string | null> {
    try {
        const messaging = await getFirebaseMessaging();

        if (!messaging) {
            console.error(
                "[FCM] Firebase Messaging is not supported."
            );
            return null;
        }

        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            console.warn(
                "[FCM] Notification permission was not granted."
            );
            return null;
        }

        let serviceWorkerRegistration: ServiceWorkerRegistration | undefined;
        if (typeof window !== "undefined" && "serviceWorker" in navigator) {
            try {
                serviceWorkerRegistration = await navigator.serviceWorker.register(
                    "/firebase-messaging-sw.js"
                );
                await navigator.serviceWorker.ready;
            } catch (swErr) {
                console.warn("[FCM] Service worker registration error:", swErr);
            }
        }

        const token = await getToken(messaging, {
            vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
            serviceWorkerRegistration,
        });

        if (!token) {
            console.error("[FCM] No token generated.");
            return null;
        }

        console.log("[FCM] Generated Token:", token);

        return token;
    } catch (error) {
        console.error(
            "[FCM] Failed to generate token:",
            error
        );

        return null;
    }
}