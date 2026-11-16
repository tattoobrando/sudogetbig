import { createHmac, timingSafeEqual } from "node:crypto";
import { step } from "@/lib/phone";

/*
  Twilio voice webhook for the Gains Support Line.
  In Twilio: Phone Numbers → your number → "A call comes in" → Webhook,
  https://sudogetbig.com/api/phone, HTTP POST.

  Every request must carry a valid X-Twilio-Signature (signed with your
  Twilio Auth Token), so only real calls through your Twilio account can
  drive the menu. Env (Vercel): TWILIO_AUTH_TOKEN.
*/

const xml = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" } });

/** Twilio's scheme: base64(HMAC-SHA1(authToken, url + each POST param as key+value, keys sorted)). */
function signatureOk(url: string, params: URLSearchParams, header: string, token: string) {
  const keys = [...new Set(params.keys())].sort();
  let data = url;
  for (const k of keys) for (const v of params.getAll(k)) data += k + v;
  const want = Buffer.from(createHmac("sha1", token).update(data, "utf8").digest("base64"));
  const got = Buffer.from(header);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** The URL Twilio signed: what it requested, as seen through Vercel's proxy. */
function candidateUrls(req: Request) {
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || u.host;
  const proto = (req.headers.get("x-forwarded-proto") || u.protocol.replace(":", "")).split(",")[0];
  const base = process.env.PHONE_PUBLIC_URL?.replace(/\/$/, "");
  return [...new Set([req.url, `${proto}://${host}${u.pathname}${u.search}`, base ? `${base}${u.pathname}${u.search}` : ""])].filter(Boolean);
}

export async function POST(req: Request) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) return xml("<Response><Say>This line is not set up yet.</Say><Hangup/></Response>", 503);

  const params = new URLSearchParams(await req.text());
  const sig = req.headers.get("x-twilio-signature") || "";
  if (!sig || !candidateUrls(req).some((u) => signatureOk(u, params, sig, token))) {
    return new Response("Forbidden\n", { status: 403 });
  }

  const q = new URL(req.url).searchParams;
  const s = (q.get("s") || "start").replace(/[^a-z]/g, "").slice(0, 12);
  const v = Math.max(0, Math.min(99, Number(q.get("v")) || 0));
  const digits = (params.get("Digits") || "").replace(/[^0-9*#]/g, "").slice(0, 8);
  return xml(step(s, v, digits));
}

export function GET() {
  return new Response("The Gains Support Line answers phone calls, not browsers. Go hit legs.\n", {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
