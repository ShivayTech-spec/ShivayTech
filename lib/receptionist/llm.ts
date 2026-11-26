/**
 * AI provider switch: Anthropic (paid, small cost) or Google Gemini (has a free tier).
 * Put at: lib/receptionist/llm.ts
 *
 * Env:
 *   AI_PROVIDER      "local", "anthropic" or "gemini". "local" = the built-in brain: no AI, no key, no cost.
 *                    If you leave it out, it uses whichever key you set (Anthropic first), and with no key at all
 *                    it uses the built-in local brain.
 *   ANTHROPIC_API_KEY, ANTHROPIC_MODEL   (model default: claude-haiku-5-5)
 *   GEMINI_API_KEY,    GEMINI_MODEL      (model default: gemini-flash-latest)
 *   GEMINI_FALLBACK_MODEL                (default: gemini-flash-lite-latest, used when the main model keeps failing;
 *                                         set to the same value as GEMINI_MODEL, or "none", to disable)
 */

export type ToolDef = { name: string; description: string; input_schema: Record<string, unknown> };
export type ToolCall = { id: string; name: string; input: Record<string, unknown> };
export type ToolResult = { id: string; name: string; result: string };
export type Turn = { text: string; calls: ToolCall[] };
export type HistoryMsg = { role: "user" | "assistant"; content: string };

export interface Session {
  /** Asks the AI for its next move: some text, and/or tools it wants to run. */
  step(): Promise<Turn>;
  /** Gives the AI the results of the tools it asked for, so the next step() can continue. */
  addToolResults(results: ToolResult[]): void;
}

export class LlmError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Provider = "anthropic" | "gemini" | "local";

export function provider(): Provider {
  const p = (process.env.AI_PROVIDER || "").toLowerCase();
  if (p === "local") return "local";
  if (p === "gemini") return process.env.GEMINI_API_KEY ? "gemini" : "local";
  if (p === "anthropic") return process.env.ANTHROPIC_API_KEY ? "anthropic" : "local";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return "local";
}

/** The built-in local brain is always available, so the bot always works. */
export const aiConfigured = () => true;

export function createSession(system: string, history: HistoryMsg[], tools: ToolDef[]): Session {
  const p = provider();
  if (p === "gemini") return geminiSession(system, history, tools);
  if (p === "anthropic") return anthropicSession(system, history, tools);
  throw new LlmError(500, "createSession() was called without an AI provider. The built-in local brain does not use sessions.");
}

/* ───────────────────────── Retry helper ───────────────────────── */

/** Transient failures worth retrying: timeout, rate limit, server errors, overload. */
const RETRYABLE = new Set([0, 408, 429, 500, 502, 503, 504, 529]);
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

/**
 * POSTs JSON and retries transient failures (overload, rate limit, network blips) with backoff.
 * Tries each target in order (e.g. main model, then fallback model); each gets `attemptsPerTarget` tries.
 * Gives up early once `deadlineMs` has passed, because a visitor is waiting for the reply.
 * Returns the first ok Response. Throws an LlmError otherwise.
 */
async function postWithRetry(
  label: string,
  targets: { url: string; tag: string }[],
  headers: Record<string, string>,
  makeBody: (tag: string) => string,
  { attemptsPerTarget = 2, perAttemptMs = 8_000, deadlineMs = 12_000 } = {}
): Promise<Response> {
  const started = Date.now();
  let last = new LlmError(500, `${label}: no attempt was made`);

  for (const { url, tag } of targets) {
    for (let attempt = 0; attempt < attemptsPerTarget; attempt++) {
      if (Date.now() - started > deadlineMs) throw last;
      try {
        const r = await fetch(url, {
          method: "POST",
          headers,
          body: makeBody(tag),
          signal: AbortSignal.timeout(perAttemptMs),
        });
        if (r.ok) return r;
        const text = (await r.text()).slice(0, 300);
        last = new LlmError(r.status, `${label}(${tag}) ${r.status}: ${text}`);
        // 400/401/403/404 and similar: retrying will not help, so fail straight away.
        if (!RETRYABLE.has(r.status)) throw last;
      } catch (e) {
        if (e instanceof LlmError) throw e; // non-retryable, thrown just above
        // Timeout or network error.
        last = new LlmError(0, `${label}(${tag}) network/timeout: ${(e as Error).message}`);
      }
      // Backoff with jitter, but don't sleep after the last attempt of the last target.
      await sleep(400 * 2 ** attempt + Math.random() * 200);
    }
  }
  throw last;
}

/* ───────────────────────── Anthropic ───────────────────────── */

type AnthBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };

function anthropicSession(system: string, history: HistoryMsg[], tools: ToolDef[]): Session {
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
  const convo: { role: "user" | "assistant"; content: string | unknown[] }[] = [...history];
  let lastContent: AnthBlock[] = [];

  return {
    async step() {
      const r = await postWithRetry(
        "anthropic",
        [{ url: "https://api.anthropic.com/v1/messages", tag: model }],
        {
          "content-type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY as string,
          "anthropic-version": "2023-06-01",
        },
        () => JSON.stringify({ model, max_tokens: 400, system, tools, messages: convo })
      );
      const data = (await r.json()) as { content: AnthBlock[]; stop_reason: string };
      lastContent = data.content;
      const text = data.content
        .filter((b): b is Extract<AnthBlock, { type: "text" }> => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      const calls: ToolCall[] =
        data.stop_reason === "tool_use"
          ? data.content
              .filter((b): b is Extract<AnthBlock, { type: "tool_use" }> => b.type === "tool_use")
              .map((b) => ({ id: b.id, name: b.name, input: b.input }))
          : [];
      return { text, calls };
    },
    addToolResults(results) {
      convo.push({ role: "assistant", content: lastContent });
      convo.push({
        role: "user",
        content: results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.result })),
      });
    },
  };
}

/* ───────────────────────── Google Gemini ───────────────────────── */

type GPart = {
  text?: string;
  thought?: boolean;
  functionCall?: { name: string; args?: Record<string, unknown> };
  [key: string]: unknown;
};
type GContent = { role: "user" | "model"; parts: GPart[] };

const cleanModel = (m: string) => m.replace(/^models\//, "");
const geminiUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

function geminiSession(system: string, history: HistoryMsg[], tools: ToolDef[]): Session {
  const model = cleanModel(process.env.GEMINI_MODEL || "gemini-flash-latest");
  const fallbackRaw = cleanModel(process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest");
  const fallback = fallbackRaw && fallbackRaw.toLowerCase() !== "none" && fallbackRaw !== model ? fallbackRaw : null;

  const contents: GContent[] = history.map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.content }],
  }));
  let lastModel: GContent | null = null;

  return {
    async step() {
      const targets = [{ url: geminiUrl(model), tag: model }];
      if (fallback) targets.push({ url: geminiUrl(fallback), tag: fallback });

      const r = await postWithRetry(
        "gemini",
        targets,
        { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY as string },
        () =>
          JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            tools: [
              {
                functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: t.input_schema })),
              },
            ],
            // Gemini counts its internal thinking inside this limit, so keep it roomy. Replies are short by instruction.
            generationConfig: { maxOutputTokens: 2048, temperature: 0.4 },
          })
      );

      const data = (await r.json()) as { candidates?: { content?: GContent }[] };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      // Keep the model's parts exactly as received: Gemini 3+ needs its "thoughtSignature" sent back after a tool call.
      lastModel = parts.length ? { role: "model", parts } : null;

      const text = parts
        .filter((p) => typeof p.text === "string" && !p.thought)
        .map((p) => p.text as string)
        .join("\n")
        .trim();
      const calls: ToolCall[] = parts
        .filter((p) => p.functionCall)
        .map((p, i) => ({ id: `${p.functionCall!.name}-${i}`, name: p.functionCall!.name, input: p.functionCall!.args ?? {} }));
      return { text, calls };
    },
    addToolResults(results) {
      if (lastModel) contents.push(lastModel);
      contents.push({
        role: "user",
        parts: results.map((r) => ({ functionResponse: { name: r.name, response: { result: r.result } } })),
      });
    },
  };
}