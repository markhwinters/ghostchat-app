import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

// ─── Default TTLs ─────────────────────────────────────────────────────────────

/** Session lifetime — users auto-expire after this window */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// ─── Users (ephemeral sessions) ───────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    displayName: varchar("display_name", { length: 100 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => ({
    expiresIdx: index("users_expires_idx").on(table.expiresAt),
  }),
);
