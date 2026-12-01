import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Best-effort limit. It applies per serverless instance, not globally.
const hits = new Map();

function rateLimit(key, limit, windowMs = 60000) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) throw new AppError("Too many requests. Please wait a minute.", 429);
  recent.push(now);
  hits.set(key, recent);
}

/** Wraps a route handler with rate limiting, the access code check and safe error messages. */
export function handler(name, { limit = 20, ai = false } = {}, fn) {
  return async (request) => {
    try {
      const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
      rateLimit(`${name}:${ip}`, limit);
      const code = process.env.APP_ACCESS_CODE;
      if (ai && code && request.headers.get("x-access-code") !== code) {
        throw new AppError("Access code is missing or incorrect.", 401);
      }
      return NextResponse.json(await fn(request));
    } catch (error) {
      if (error instanceof ZodError) {
        const issue = error.issues[0];
        return NextResponse.json(
          { error: `Invalid input: ${issue.path.join(".") || "request"} - ${issue.message}` },
          { status: 400 }
        );
      }
      if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      console.error(`[${name}]`, error?.status || "", error?.message);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function readJson(request, maxChars = 200000) {
  const text = await request.text();
  if (text.length > maxChars) throw new AppError("Request is too large.", 413);
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("Request body is not valid JSON.");
  }
}

export async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const response = await fetch(url, {
    ...options,
    headers: { "User-Agent": "TravelAI-India/1.0", ...(options.headers || {}) },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).host}`);
  return response.json();
}
