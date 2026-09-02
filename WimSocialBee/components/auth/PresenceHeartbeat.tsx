"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

const HEARTBEAT_MS = 60_000;

export function PresenceHeartbeat() {
    const { status } = useSession();

    useEffect(() => {
        if (status !== "authenticated") return;
        let lastBeat = 0;
        const beat = () => {
            const now = Date.now();
            if (now - lastBeat < 10_000) return;
            lastBeat = now;
            void fetch("/api/presence", { method: "POST", credentials: "same-origin" });
        };
        const onActivity = () => beat();
        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") beat();
        };
        beat();
        const timer = window.setInterval(beat, HEARTBEAT_MS);
        window.addEventListener("pointerdown", onActivity, { passive: true });
        window.addEventListener("keydown", onActivity, { passive: true });
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("pointerdown", onActivity);
            window.removeEventListener("keydown", onActivity);
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, [status]);

    return null;
}
