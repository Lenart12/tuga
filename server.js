import http from 'node:http';
import { attach_live } from './src/live.js';

// Videos of incidents. Everything else is held to 4 MB in hooks.server.ts.
process.env.BODY_SIZE_LIMIT ??= '101M';
const { handler } = await import('./build/handler.js');

const server = http.createServer(handler);
// A video over a weak signal takes longer than the default five minutes.
server.requestTimeout = 20 * 60_000;
attach_live(server);
const port = Number(process.env.PORT ?? 3000);
server.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(`Tuga counter of doom na vratih ${port}`));
