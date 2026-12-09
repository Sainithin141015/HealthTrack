import { openDatabase } from './db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
const allowDemo = process.env.ENABLE_DEMO === '1' || process.argv.includes('--demo');
const defaultPath = allowDemo ? 'data/healthtrack-demo.sqlite' : 'data/healthtrack.sqlite';
const db = openDatabase(process.env.DATABASE_PATH ?? defaultPath);

createApp(db, {
  serveFrontend: true,
  allowDemo,
  secureCookies: process.env.SECURE_COOKIES === '1',
}).listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`HealthTrack is listening on port ${port}`);
});
