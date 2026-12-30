self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (data?.subject && data.text)
    event.waitUntil(
      self.registration.showNotification(data.subject, { body: data.text }),
    );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/alerts"));
});
