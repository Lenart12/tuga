import { io, type Socket } from 'socket.io-client';
import type { LiveEvent } from './server/rooms.ts';

let socket: Socket | undefined;

/** Calls back on every change, and after the phone wakes up or gets its signal back. */
export function watch(channel: string, on_event: (event: LiveEvent) => void) {
  const connection = (socket ??= io());
  const refresh = () => on_event({ kind: 'change' });
  const connected = () => {
    connection.emit('watch', channel);
    refresh();
  };
  const visible = () => {
    if (document.visibilityState === 'visible') refresh();
  };
  if (connection.connected) connected();
  connection.on('connect', connected);
  connection.on('live', on_event);
  document.addEventListener('visibilitychange', visible);

  return () => {
    connection.emit('unwatch', channel);
    connection.off('connect', connected);
    connection.off('live', on_event);
    document.removeEventListener('visibilitychange', visible);
  };
}

export function keep_awake() {
  let lock: WakeLockSentinel | undefined;
  const request = async () => {
    if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
  };
  request();
  document.addEventListener('visibilitychange', request);
  return () => {
    document.removeEventListener('visibilitychange', request);
    lock?.release();
  };
}
