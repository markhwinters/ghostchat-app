import { db } from './src/db/client.js';
import { sql } from 'drizzle-orm';

async function reset() {
  try {
    await db.execute(sql`DROP SCHEMA public CASCADE;`);
    await db.execute(sql`CREATE SCHEMA public;`);
    console.log("Database reset successful.");
  } catch (err) {
    console.error("Failed to reset:", err);
  }
  process.exit(0);
}
reset();
