import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 60_000;

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export async function POST(req: NextRequest) {
  const configuredKey = process.env.ADMIN_SECURITY_KEY;
  if (!configuredKey) {
    return NextResponse.json(
      { ok: false, error: "Admin security key is not configured on the server." },
      { status: 503 }
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  const now = Date.now();
  const entry = attempts.get(ip);
  if (entry && now < entry.resetAt && entry.count >= MAX_ATTEMPTS) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Try again in a minute." },
      { status: 429 }
    );
  }

  let body: { key?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const provided = typeof body.key === "string" ? body.key.trim() : "";
  const isValid =
    provided.length > 0 && crypto.timingSafeEqual(sha256(provided), sha256(configuredKey));

  if (!isValid) {
    const next =
      entry && now < entry.resetAt
        ? { count: entry.count + 1, resetAt: entry.resetAt }
        : { count: 1, resetAt: now + WINDOW_MS };
    attempts.set(ip, next);
    return NextResponse.json(
      { ok: false, error: "Invalid admin security key." },
      { status: 401 }
    );
  }

  attempts.delete(ip);
  return NextResponse.json({ ok: true });
}
