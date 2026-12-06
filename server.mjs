// Entry file for hosts that start a plain .js/.mjs file (e.g. Hostinger "Node.js web app": Entry file = server.mjs).
// It runs the TypeScript server (server.ts) through tsx, in production mode unless NODE_ENV says otherwise.
import { register } from 'tsx/esm/api';

process.env.NODE_ENV ||= 'production';
register();
await import('./server.ts');
