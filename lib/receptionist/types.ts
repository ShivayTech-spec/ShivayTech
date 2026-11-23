export type Channel = "web" | "whatsapp" | "instagram";
export type Role = "user" | "assistant" | "owner";

export type ConvMsg = { seq: number; role: Role; text: string; ts: number };

export type Conv = {
  key: string; // `${channel}:${userId}`
  channel: Channel;
  userId: string; // web: random id, whatsapp: phone number, instagram: IGSID
  name?: string;
  contact?: string;
  page?: string;
  humanUntil: number; // while now < humanUntil the bot stays silent and the owner answers
  msgs: ConvMsg[];
  nextSeq: number;
  alerts: number;
  createdAt: number;
  lastAt: number;
};

export type Score = "hot" | "warm" | "cold";

export type Lead = {
  id: string;
  convKey: string;
  channel: Channel;
  name?: string;
  contact?: string;
  service?: string;
  budget?: string;
  timeline?: string;
  details?: string;
  score: Score;
  status: "new" | "contacted";
  createdAt: number;
};

/** Maps a Telegram message to the client conversation it belongs to, so replies can be relayed. */
export type AlertRef = { convKey: string; question: string; ownerAnswer?: string };

export type TaughtAnswer = { q: string; a: string; ts: number };
