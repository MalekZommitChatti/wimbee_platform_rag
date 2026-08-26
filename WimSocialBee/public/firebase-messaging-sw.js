importScripts(
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"
);
importScripts(
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js"
);

firebase.initializeApp({
    apiKey: "AIzaSyCo_UKOqryvJ-eWf9yQAf5xO5HZm3L1adE",
    authDomain: "wimsocialbee.firebaseapp.com",
    projectId: "wimsocialbee",
    storageBucket: "wimsocialbee.firebasestorage.app",
    messagingSenderId: "207879889722",
    appId: "1:207879889722:web:dcb2ac147cf99ce819a603",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    console.log(
        "[firebase-messaging-sw.js] Background message received:",
        payload
    );

    const title =
        payload.notification?.title ||
        payload.data?.title ||
        "WimSocialBee";

    const options = {
        body:
            payload.notification?.body ||
            payload.data?.body ||
            "You have a new notification.",
        icon: payload.notification?.icon || payload.data?.icon || "/icon-192.png",
        badge: "/icon-192.png",
        data: {
            link: payload.data?.link || payload.fcmOptions?.link || "/",
            ...payload.data,
        },
    };

    return self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();

    const link =
        event.notification?.data?.link ||
        event.notification?.data?.url ||
        "/";

    event.waitUntil(
        clients
            .matchAll({ type: "window", includeUncontrolled: true })
            .then((windowClients) => {
                for (const client of windowClients) {
                    if (client.url && client.url.includes(self.location.origin) && "focus" in client) {
                        return client.focus().then(() => {
                            if ("navigate" in client) {
                                return client.navigate(link);
                            }
                        });
                    }
                }
                if (clients.openWindow) {
                    return clients.openWindow(link);
                }
            })
    );
});