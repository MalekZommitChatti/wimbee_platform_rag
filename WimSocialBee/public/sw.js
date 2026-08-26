self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = { title: 'WimSocialBee', body: 'You have a new notification.', data: { url: '/notifications' } };

  try {
    payload = event.data ? JSON.parse(event.data.text()) : payload;
  } catch (error) {
    console.warn('Failed to parse push payload', error);
  }

  const title = payload.title || 'WimSocialBee';
  const options = {
    body: payload.body || 'You have a new notification.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: {
      url: payload.data?.url || payload.url || '/notifications',
      type: payload.data?.type || 'notification',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/notifications';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const existingClient = clientList.find((client) => client.url.includes(self.location.origin) && 'focus' in client);

      if (existingClient) {
        return existingClient.navigate(url).then((client) => client?.focus());
      }

      return clients.openWindow(url);
    })
  );
});
