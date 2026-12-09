import { openDatabase } from './db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
const db = openDatabase(process.env.DATABASE_PATH ?? 'data/healthtrack.sqlite');

createApp(db, { serveFrontend: true }).listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`HealthTrack is listening on port ${port}`);
});
