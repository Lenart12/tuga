import http from 'node:http';
import { attach_live } from './src/live.js';

process.env.BODY_SIZE_LIMIT ??= '4M';
const { handler } = await import('./build/handler.js');

const server = http.createServer(handler);
attach_live(server);
const port = Number(process.env.PORT ?? 3000);
server.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(`Tuga counter of doom na vratih ${port}`));
