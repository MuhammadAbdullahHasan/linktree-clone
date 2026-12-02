"use server";

import { timingSafeEqual } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, profiles, sessions, users } from "@/db";
import {
  clearFailedAttempts,
  createSession,
  destroySession,
  currentSessionId,
  getCurrentUser,
  getDummyHash,
  hashPassword,
  isRateLimited,
  pruneAuthTables,
  recordFailedAttempt,
  verifyPassword,
} from "@/lib/auth";
import type { ActionResult } from "@/lib/types";

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(200, "Use 200 characters or fewer");

function inviteCodeMatches(given: string) {
  const expected = process.env.INVITE_CODE;
  if (!expected) return true;
  const a = Buffer.from(given.trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export async function signUp(input: { email: string; password: string; inviteCode: string }): Promise<ActionResult> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) return { ok: false, error: email.error.issues[0].message };
  const password = passwordSchema.safeParse(input.password);
  if (!password.success) return { ok: false, error: password.error.issues[0].message };

  const ipKey = `ip:${await clientIp()}`;
  if (await isRateLimited([ipKey])) {
    return { ok: false, error: "Too many attempts. Please wait 15 minutes and try again." };
  }
  if (!inviteCodeMatches(input.inviteCode)) {
    await recordFailedAttempt([ipKey]);
    return { ok: false, error: "That invite code isn't right" };
  }

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email.data)).limit(1);
  if (existing.length) return { ok: false, error: "An account with this email already exists. Try logging in." };

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password.data);
  try {
    await db.batch([
      db.insert(users).values({ id: userId, email: email.data, passwordHash }),
      db.insert(profiles).values({ id: userId }),
    ]);
  } catch {
    return { ok: false, error: "Couldn't create your account. Please try again." };
  }

  await createSession(userId);
  return { ok: true, data: null };
}

export async function signIn(input: { email: string; password: string }): Promise<ActionResult> {
  const generic = { ok: false as const, error: "Email/username or password is incorrect" };
  if (typeof input.email !== "string" || typeof input.password !== "string" || input.password.length > 200) return generic;
  // Customers sign in with their page username (the admin gives them a password); everyone else with email.
  const login = input.email.trim().toLowerCase().replace(/^@/, "");
  const byUsername = !login.includes("@");
  const email = byUsername ? null : emailSchema.safeParse(login);
  if (byUsername ? !/^[a-z0-9._-]{1,40}$/.test(login) : !email?.success) return generic;

  const emailKey = byUsername ? `user:${login}` : `email:${login}`;
  const ipKey = `ip:${await clientIp()}`;
  if (await isRateLimited([emailKey, ipKey])) {
    return { ok: false, error: "Too many attempts. Please wait 15 minutes and try again." };
  }

  const [user] = byUsername
    ? await db
        .select({ id: users.id, passwordHash: users.passwordHash })
        .from(users)
        .innerJoin(profiles, eq(profiles.id, users.id))
        .where(eq(profiles.username, login))
        .limit(1)
    : await db
        .select({ id: users.id, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.email, login))
        .limit(1);
  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await getDummyHash()));

  if (!user || !valid) {
    await recordFailedAttempt([emailKey, ipKey]);
    return generic;
  }

  await clearFailedAttempts(emailKey);
  await pruneAuthTables();
  await createSession(user.id);
  return { ok: true, data: null };
}

/** Changes the signed-in account's own password. Signs out its other sessions. */
export async function changePassword(input: { current: string; next: string }): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in again" };
  if (user.actingAs) return { ok: false, error: "Switch back to your own profile first" };
  const next = passwordSchema.safeParse(input.next);
  if (!next.success) return { ok: false, error: next.error.issues[0].message };
  const key = `pw:${user.realId}`;
  if (await isRateLimited([key])) return { ok: false, error: "Too many attempts. Please wait 15 minutes and try again." };
  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.realId)).limit(1);
  if (!row || typeof input.current !== "string" || !(await verifyPassword(input.current, row.passwordHash))) {
    await recordFailedAttempt([key]);
    return { ok: false, error: "Your current password isn't right" };
  }
  await db.update(users).set({ passwordHash: await hashPassword(next.data) }).where(eq(users.id, user.realId));
  await db.delete(sessions).where(and(eq(sessions.userId, user.realId), ne(sessions.id, await currentSessionId())));
  return { ok: true, data: null };
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
