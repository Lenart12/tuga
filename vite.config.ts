import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';
import { attach_live } from './src/live.js';

const live: Plugin = {
  name: 'tuga-live',
  apply: 'serve',
  configureServer(server) {
    if (server.httpServer) attach_live(server.httpServer);
  },
};

export default defineConfig({
  plugins: [sveltekit({ adapter: adapter() }), live],
});
