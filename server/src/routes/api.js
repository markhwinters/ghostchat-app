import { Router } from "express";
import { db } from "../db/client.js";
import { users, SESSION_TTL_MS } from "../db/schema.js";
import { eq, and, gt } from "drizzle-orm";
import {
  arcjetMiddleware,
  profileUpdateProtection,
} from "../middleware/arcjet.js";

export const router = Router();

// ─── Health ───────────────────────────────────────────────────────────────────

router.get("/health", (_req, res) => {
  res.json({ status: "ok", ts: new Date().toISOString() });
});

// ─── Ephemeral Sessions ───────────────────────────────────────────────────────

/**
 * POST /api/users
 * Join a session — creates a temporary user that auto-expires.
 */
router.post("/users", arcjetMiddleware(profileUpdateProtection), async (req, res) => {
  try {
    const { email, displayName } = req.body;

    if (!email || !displayName) {
      return res.status(400).json({ error: "email and displayName are required" });
    }

    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    // Check if user already exists and session is active
    const [existingUser] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), gt(users.expiresAt, new Date())));

    if (existingUser) {
      console.log(`[POST /users] Resuming session for: ${email}`);
      const [updated] = await db
        .update(users)
        .set({ displayName, expiresAt })
        .where(eq(users.id, existingUser.id))
        .returning();
      return res.status(200).json(updated);
    }

    const [user] = await db
      .insert(users)
      .values({ email, displayName, expiresAt })
      .returning();

    res.status(201).json(user);
  } catch (err) {
    if (err.code === "23505") {
      // This should ideally not happen now with the check above, but keep for safety
      return res.status(409).json({ error: "Email already registered" });
    }
    console.error("[POST /users]", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/users/:id
 * Fetch a user — only if their session hasn't expired.
 */
router.get("/users/:id", async (req, res) => {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, req.params.id), gt(users.expiresAt, new Date())));

    if (!user) return res.status(404).json({ error: "User not found or session expired" });
    res.json(user);
  } catch (err) {
    console.error("[GET /users/:id]", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * PATCH /api/users/:id
 * Update session — keywords, jobTitle, displayName. Also refreshes TTL.
 */
router.patch(
  "/users/:id",
  arcjetMiddleware(profileUpdateProtection),
  async (req, res) => {
    try {
      const { displayName } = req.body;
      const updates = {};

      if (displayName !== undefined) updates.displayName = displayName;

      // Always refresh the session TTL on update
      updates.expiresAt = new Date(Date.now() + SESSION_TTL_MS);

      const [updated] = await db
        .update(users)
        .set(updates)
        .where(and(eq(users.id, req.params.id), gt(users.expiresAt, new Date())))
        .returning();

      if (!updated) return res.status(404).json({ error: "User not found or session expired" });
      res.json(updated);
    } catch (err) {
      console.error("[PATCH /users/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

/**
 * DELETE /api/users/:id
 * Self-destruct — immediately removes user + cascades to matches.
 */
router.delete("/users/:id", async (req, res) => {
  try {
    const [deleted] = await db
      .delete(users)
      .where(eq(users.id, req.params.id))
      .returning({ id: users.id });

    if (!deleted) return res.status(404).json({ error: "User not found" });
    res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    console.error("[DELETE /users/:id]", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/heartbeat/:userId
 * Keep session alive — extends expiresAt by another SESSION_TTL.
 */
router.post("/heartbeat/:userId", async (req, res) => {
  try {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const [refreshed] = await db
      .update(users)
      .set({ expiresAt })
      .where(and(eq(users.id, req.params.userId), gt(users.expiresAt, new Date())))
      .returning({ id: users.id, expiresAt: users.expiresAt });

    if (!refreshed) return res.status(404).json({ error: "User not found or session expired" });
    res.json(refreshed);
  } catch (err) {
    console.error("[POST /heartbeat]", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


