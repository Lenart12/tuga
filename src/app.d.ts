import type { Server } from 'socket.io';
import type { Player } from '#lib/server/players.ts';

declare global {
  namespace App {
    interface Locals {
      player: Player | undefined;
    }
  }
  // eslint-disable-next-line no-var
  var tuga_io: Server | undefined;
}
