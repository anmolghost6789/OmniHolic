import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqliteDb } from "@/lib/db/sqlite";

const schema = z.object({ email: z.string().trim().email("Enter a valid email address.") });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const db = getSqliteDb();
  db.prepare(
    `INSERT OR IGNORE INTO newsletter_subscribers (id, email, subscribed, created_at) VALUES (?, ?, 1, ?)`
  ).run(crypto.randomUUID(), parsed.data.email.toLowerCase(), new Date().toISOString());

  return NextResponse.json({ ok: true, message: "Subscribed to OMNIHOLIC updates." });
}
