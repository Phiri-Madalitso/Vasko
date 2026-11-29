/// <reference lib="webworker" />
import { precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope;

// Caches the app shell so the PWA opens instantly from the home screen.
precacheAndRoute(self.__WB_MANIFEST);

// Oppgave B4: add 'push' (showNotification) and 'notificationclick' (open /ordre/:id) handlers here.
