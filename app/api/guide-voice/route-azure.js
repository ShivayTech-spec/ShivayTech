// app/api/guide-voice/route.ts   (Azure AI Speech version, free tier: 500K neural characters/month)
//
// Use this file INSTEAD of the ElevenLabs route.ts. GuideBot.tsx needs no changes.
//
// .env.local:
//   AZURE_SPEECH_KEY=...                       (Azure portal → your Speech resource → Keys and Endpoint)
//   AZURE_SPEECH_REGION=centralindia           (the region you picked when creating the resource)
//   AZURE_SPEECH_VOICE=en-IN-NeerjaNeural      (optional; female Indian English. Male: en-IN-PrabhatNeural)

export const runtime = "nodejs";

const cache = new Map<string, ArrayBuffer>();
const hits = new Map<string, { n: number; reset: number }>();

const audio = (buf: ArrayBuffer) =>
  new Response(buf, {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400" },
  });

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export async function POST(req: Request) {
  // same-origin only
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return new Response("Forbidden", { status: 403 });

  // light per-IP rate limit: 20 requests / minute (also keeps you inside Azure's free-tier limit)
  const ip = (req.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) hits.set(ip, { n: 1, reset: now + 60_000 });
  else if (++h.n > 20) return new Response("Too many requests", { status: 429 });

  let text = "";
  try {
    text = String((await req.json()).text ?? "").trim();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!text || text.length > 400) return new Response("Bad request", { status: 400 });

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  const voice = process.env.AZURE_SPEECH_VOICE || "en-IN-NeerjaNeural";
  if (!key || !region) return new Response("Voice not configured", { status: 503 });

  const cached = cache.get(text);
  if (cached) return audio(cached);

  const lang = voice.split("-").slice(0, 2).join("-");
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${voice}">${esc(text)}</voice></speak>`;

  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "shivaytech-guidebot",
    },
    body: ssml,
  });
  if (!r.ok) return new Response("TTS failed", { status: 502 });

  const buf = await r.arrayBuffer();
  if (cache.size > 300) cache.clear();
  cache.set(text, buf);
  return audio(buf);
}