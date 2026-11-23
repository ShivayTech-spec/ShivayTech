/**
 * Shared by the WhatsApp and Instagram webhooks.
 * Put at: lib/receptionist/meta.ts
 */

import { createHmac, timingSafeEqual } from "node:crypto";

/** Checks Meta's X-Hub-Signature-256 header. Fails closed when the secret is missing. */
export function verifyMetaSignature(raw: string, header: string | null, secret: string | undefined): boolean {
  if (!secret || !header || !header.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(header.slice(7));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Answers Meta's one-time GET handshake when you register the webhook URL. */
export function metaChallenge(req: Request, verifyToken: string | undefined): Response {
  const u = new URL(req.url);
  if (
    verifyToken &&
    u.searchParams.get("hub.mode") === "subscribe" &&
    u.searchParams.get("hub.verify_token") === verifyToken
  ) {
    return new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}
