/**
 * Instagram DM webhook (Instagram API with Instagram Login): GET (verify) and POST (messages).
 * Put at: app/api/instagram/route.ts
 *
 * Env: INSTAGRAM_VERIFY_TOKEN, INSTAGRAM_APP_SECRET, INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_ACCOUNT_ID
 */

import { handleClientMessage, handleNonText } from "@/lib/receptionist/brain";
import { sendInstagram } from "@/lib/receptionist/channels";
import { metaChallenge, verifyMetaSignature } from "@/lib/receptionist/meta";
import { incr, setNX } from "@/lib/receptionist/store";

export const maxDuration = 60;

type IgEvent = {
  sender?: { id?: string };
  recipient?: { id?: string };
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    attachments?: { type?: string }[];
  };
};
type IgPayload = { entry?: { id?: string; messaging?: IgEvent[] }[] };

export async function GET(req: Request) {
  return metaChallenge(req, process.env.INSTAGRAM_VERIFY_TOKEN);
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!process.env.INSTAGRAM_APP_SECRET) return new Response("INSTAGRAM_APP_SECRET is not set", { status: 500 });
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), process.env.INSTAGRAM_APP_SECRET)) {
    return new Response("Bad signature", { status: 401 });
  }

  let payload: IgPayload;
  try {
    payload = JSON.parse(raw) as IgPayload;
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  for (const entry of payload.entry ?? []) {
    for (const ev of entry.messaging ?? []) {
      try {
        const msg = ev.message;
        const sender = ev.sender?.id;
        if (!msg || !sender || msg.is_echo) continue; // echoes are messages WE sent
        if (sender === entry.id || sender === ev.recipient?.id) continue;
        if (msg.mid && !(await setNX(`ig:msg:${msg.mid}`, 172800))) continue; // Meta retries
        if ((await incr(`rl:ig:${sender}`, 60)) > 12) continue;

        const out = msg.text
          ? await handleClientMessage({ channel: "instagram", userId: sender, text: msg.text })
          : await handleNonText({ channel: "instagram", userId: sender, kind: msg.attachments?.[0]?.type || "attachment" });

        if (out.reply) await sendInstagram(sender, out.reply);
      } catch (err) {
        console.error("[receptionist] instagram message failed", err);
      }
    }
  }
  return new Response("ok", { status: 200 });
}
