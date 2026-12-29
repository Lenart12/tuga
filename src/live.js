import { Server } from 'socket.io';

/**
 * Sockets only announce that something changed. Every write goes through the HTTP API.
 * @param {any} http_server
 */
export function attach_live(http_server) {
  const io = new Server(http_server);
  io.on('connection', (socket) => {
    socket.on('watch', (channel) => {
      if (typeof channel === 'string') socket.join(channel);
    });
    socket.on('unwatch', (channel) => {
      if (typeof channel === 'string') socket.leave(channel);
    });
  });
  globalThis.tuga_io = io;
}
