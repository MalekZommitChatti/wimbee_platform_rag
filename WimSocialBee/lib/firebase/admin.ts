import { cert, getApps, initializeApp, App } from "firebase-admin/app";
import { getMessaging, Messaging } from "firebase-admin/messaging";

function formatPrivateKey(key: string | undefined): string | undefined {
    if (!key) return undefined;
    let formatted = key.replace(/\\n/g, "\n");
    // Strip external quotes if any
    formatted = formatted.replace(/^["']|["']$/g, "").trim();

    if (!formatted.includes("-----BEGIN PRIVATE KEY-----")) {
        formatted = `-----BEGIN PRIVATE KEY-----\n${formatted}\n-----END PRIVATE KEY-----\n`;
    }
    return formatted;
}

let adminApp: App | null = null;
let adminMessaging: Messaging | null = null;

function getFirebaseAdmin(): { app: App; messaging: Messaging } {
    if (adminMessaging && adminApp) {
        return { app: adminApp, messaging: adminMessaging };
    }

    const existingApps = getApps();
    if (existingApps.length > 0) {
        adminApp = existingApps[0];
        adminMessaging = getMessaging(adminApp);
        return { app: adminApp, messaging: adminMessaging };
    }

    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;
    const privateKey = formatPrivateKey(rawPrivateKey);

    if (!projectId || !clientEmail || !privateKey) {
        throw new Error(
            "Missing Firebase Admin environment variables."
        );
    }

    adminApp = initializeApp({
        credential: cert({
            projectId,
            clientEmail,
            privateKey,
        }),
    });

    adminMessaging = getMessaging(adminApp);
    return { app: adminApp, messaging: adminMessaging };
}

// Export messaging as a proxy object to allow lazy initialization and avoid SSR build-time errors
export const messaging = new Proxy({} as Messaging, {
    get(_target, prop) {
        const { messaging: instance } = getFirebaseAdmin();
        const value = (instance as any)[prop];
        if (typeof value === "function") {
            return value.bind(instance);
        }
        return value;
    },
});