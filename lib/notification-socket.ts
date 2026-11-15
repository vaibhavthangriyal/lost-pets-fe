import { io } from 'socket.io-client';
import { AppNotification, backendOrigin } from './api';

export function connectNotificationSocket(token: string, onNotification: (notification: AppNotification) => void) {
  const socket = io(`${backendOrigin || window.location.origin}/notifications`, { auth: { token }, transports: ['websocket', 'polling'], reconnection: true });
  socket.on('notification:new', onNotification);
  return () => { socket.disconnect(); };
}
