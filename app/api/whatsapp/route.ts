/**
 * WhatsApp Cloud API webhook: GET (verify) and POST (messages).
 * Put at: app/api/whatsapp/route.ts
 *
 * Env: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID
 */

import { handleClientMessage, handleNonText } from "@/lib/receptionist/brain";
import { markWhatsAppRead, sendWhatsApp } from "@/lib/receptionist/channels";
import { metaChallenge, verifyMetaSignature } from "@/lib/receptionist/meta";
import { incr, setNX } from "@/lib/receptionist/store";

export const maxDuration = 60;

type WaMessage = {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  button?: { text?: string };
};
type WaPayload = {
  entry?: {
    changes?: {
      value?: {
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: WaMessage[];
      };
    }[];
  }[];
};

export async function GET(req: Request) {
  return metaChallenge(req, process.env.WHATSAPP_VERIFY_TOKEN);
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!process.env.WHATSAPP_APP_SECRET) return new Response("WHATSAPP_APP_SECRET is not set", { status: 500 });
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET)) {
    return new Response("Bad signature", { status: 401 });
  }

  let payload: WaPayload;
  try {
    payload = JSON.parse(raw) as WaPayload;
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value?.messages?.length) continue; // delivery/read statuses
      const names = new Map((value.contacts ?? []).map((c) => [c.wa_id ?? "", c.profile?.name ?? ""]));

      for (const m of value.messages) {
        try {
          // Meta retries webhooks, so each message id is processed once.
          if (!(await setNX(`wa:msg:${m.id}`, 172800))) continue;
          if ((await incr(`rl:wa:${m.from}`, 60)) > 12) continue; // ignore floods from one number

          void markWhatsAppRead(m.id);
          const name = names.get(m.from) || undefined;

          const text =
            m.type === "text"
              ? m.text?.body
              : m.type === "interactive"
                ? m.interactive?.button_reply?.title || m.interactive?.list_reply?.title
                : m.type === "button"
                  ? m.button?.text
                  : undefined;

          const out = text
            ? await handleClientMessage({ channel: "whatsapp", userId: m.from, text, name })
            : await handleNonText({ channel: "whatsapp", userId: m.from, kind: m.type === "audio" ? "voice note" : m.type, name });

          if (out.reply) await sendWhatsApp(m.from, out.reply, out.chips);
        } catch (err) {
          console.error("[receptionist] whatsapp message failed", err);
        }
      }
    }
  }
  return new Response("ok", { status: 200 });
}
