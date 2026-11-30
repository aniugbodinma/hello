/**
 * Dinma's job search survey.
 *
 * The browser posts the form here. This Worker checks the submission,
 * sends any voice note to OpenAI Whisper, then appends one row to the
 * Google Sheet via the Apps Script in /apps-script.
 *
 * Secrets (Cloudflare dashboard or `wrangler secret put`), never in the site:
 *   OPENAI_API_KEY
 *   APPS_SCRIPT_URL
 *   APPS_SCRIPT_SECRET
 *
 * Paste this whole file into the Cloudflare editor. See SETUP.md.
 */

const DEFAULT_ORIGINS = [
  "https://dinmaaniugbo.com",
  "https://www.dinmaaniugbo.com",
];

const STAGES = [
  "Just starting",
  "Applying but no interviews",
  "Getting interviews but no offers",
  "Negotiating offers",
  "Other",
];
const MAX_STAGE_OTHER = 120;

const PAY_ANSWERS = [
  "",
  "Yes, under £30",
  "Yes, £30-50",
  "Yes, £50+ with a live session",
  "Not sure",
];

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const MAX_BODY_BYTES = 9 * 1024 * 1024;
const MAX_NAME = 60;
const MAX_EMAIL = 254;
const MAX_COUNTRY = 80;
const MAX_FRUSTRATION = 2000;
const MAX_FIX = 600;
const MAX_TRANSCRIPT = 8000;
const MIN_AUDIO_BYTES = 400;
const DEFAULT_RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60 * 60 * 1000;

// whisper-1 is the Whisper API. OpenAI plans to turn it off on 26 Feb 2027.
// The replacement on the same endpoint is "gpt-transcribe".
const WHISPER_MODEL = "whisper-1";

const buckets = new Map();

export function resetForTests() {
  buckets.clear();
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  },
};

export async function handleRequest(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = allowedOrigin(origin, env);

  if (request.method === "OPTIONS") {
    if (!allowed) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: corsHeaders(allowed),
    });
  }

  if (request.method === "GET") {
    return new Response(
      "Dinma's job search survey endpoint is running. The form on dinmaaniugbo.com/jobsearch sends answers here.",
      {
        status: 200,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }

  if (request.method !== "POST") {
    return text(405, "Method not allowed");
  }

  if (!allowed) {
    return json(403, { ok: false, error: "This form only accepts answers from dinmaaniugbo.com." }, "");
  }

  if (isBodyTooLarge(request)) {
    return json(413, { ok: false, error: "That submission is too large. Please record a shorter note or type your answer." }, allowed);
  }

  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  if (!allowRate(ip, env)) {
    return json(429, { ok: false, error: "Too many submissions from this network. Please try again in about an hour." }, allowed);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, error: "That submission could not be read. Please try again." }, allowed);
  }

  // Filled by bots. Pretend it worked so they don't try a different trick.
  if (field(form, "hp_leave_blank") !== "") {
    return json(200, { ok: true }, allowed);
  }

  // Optional on the server so a page cached from before the name fields still submits.
  const firstName = field(form, "first_name").replace(/\s+/g, " ").trim();
  const lastName = field(form, "last_name").replace(/\s+/g, " ").trim();
  const email = field(form, "email").trim().toLowerCase();
  const country = field(form, "country").replace(/\s+/g, " ").trim();
  const stage = field(form, "stage").trim();
  const stageOther = field(form, "stage_other").replace(/\s+/g, " ").trim();
  const frustrationText = cleanText(field(form, "frustration_text"));
  const fixText = cleanText(field(form, "fix_text"));
  const pay = field(form, "pay").trim();
  const consent = field(form, "consent").trim().toLowerCase();

  if (firstName.length > MAX_NAME || lastName.length > MAX_NAME) {
    return json(400, { ok: false, error: "That name is too long." }, allowed);
  }
  if (!validEmail(email)) {
    return json(400, { ok: false, error: "Enter a valid email address." }, allowed);
  }
  if (!validCountry(country)) {
    return json(400, { ok: false, error: "Choose a country name without extra symbols." }, allowed);
  }
  if (!STAGES.includes(stage)) {
    return json(400, { ok: false, error: "Choose where you are in your job search." }, allowed);
  }
  if (stage === "Other" && (!stageOther || stageOther.length > MAX_STAGE_OTHER)) {
    return json(400, { ok: false, error: "Tell us where you are in your job search, in a few words." }, allowed);
  }
  if (frustrationText.length > MAX_FRUSTRATION || fixText.length > MAX_FIX) {
    return json(400, { ok: false, error: "One of the written answers is too long." }, allowed);
  }
  if (!PAY_ANSWERS.includes(pay)) {
    return json(400, { ok: false, error: "Choose one of the payment options, or leave that question blank." }, allowed);
  }
  if (consent !== "yes") {
    return json(400, { ok: false, error: "Tick the box to store your answer and join the newsletter." }, allowed);
  }

  const frustrationAudio = await readAudio(form, "frustration_audio");
  const fixAudio = await readAudio(form, "fix_audio");
  if (frustrationAudio.error || fixAudio.error) {
    const reason = frustrationAudio.error || fixAudio.error;
    const message = reason === "too_big"
      ? "That voice note is too long to send. Please record under 3 minutes, or type your answer."
      : "That recording format isn't supported. Please type your answer instead.";
    return json(400, { ok: false, error: message }, allowed);
  }

  if (!frustrationAudio.audio && frustrationText.length < 3) {
    return json(400, { ok: false, error: "Record a voice note, type the frustrating part, or do both." }, allowed);
  }
  if (!fixAudio.audio && fixText.length < 3) {
    return json(400, { ok: false, error: "Record a voice note or type the one thing you want help with." }, allowed);
  }

  let frustrationVoice = "";
  let fixVoice = "";
  let frustrationVoiceFailed = false;
  let fixVoiceFailed = false;

  if (frustrationAudio.audio || fixAudio.audio) {
    // The recording itself is saved to Drive with the answer, so a failed
    // transcription never loses it: mark it and carry on.
    if (!usableKey(env && env.OPENAI_API_KEY)) {
      console.error("missing_openai_key length=" + String(env && env.OPENAI_API_KEY || "").trim().length);
      frustrationVoiceFailed = Boolean(frustrationAudio.audio);
      fixVoiceFailed = Boolean(fixAudio.audio);
    } else {
      if (frustrationAudio.audio) {
        try {
          frustrationVoice = await transcribe(env, frustrationAudio.audio, "frustration." + frustrationAudio.audio.ext);
        } catch (err) {
          console.error("whisper_failed", safeError(err));
          frustrationVoiceFailed = true;
        }
      }
      if (fixAudio.audio) {
        try {
          fixVoice = await transcribe(env, fixAudio.audio, "fix." + fixAudio.audio.ext);
        } catch (err) {
          console.error("whisper_failed", safeError(err));
          fixVoiceFailed = true;
        }
      }
    }
  }

  const transcript = buildTranscript({ frustrationVoice, fixVoice, frustrationVoiceFailed, fixVoiceFailed });
  const typedAnswers = buildTyped(frustrationText, fixText);
  const row = {
    secret: String(env.APPS_SCRIPT_SECRET || ""),
    timestamp: new Date().toISOString(),
    email: asCell(email),
    country: asCell(country),
    firstName: asCell(firstName),
    lastName: asCell(lastName),
    stage: asCell(stage === "Other" ? "Other: " + stageOther : stage),
    transcript: asCell(transcript),
    typedAnswers: asCell(typedAnswers),
    payAnswer: asCell(pay),
  };
  // Apps Script saves these to a private Drive folder and links them in the sheet.
  const stamp = row.timestamp.slice(0, 16).replace("T", " ").replace(":", "-");
  const who = (firstName + " " + lastName).replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 60) || "Anonymous";
  if (frustrationAudio.audio) row.frustrationAudio = audioPayload(frustrationAudio.audio, stamp + " " + who + " - frustration");
  if (fixAudio.audio) row.fixAudio = audioPayload(fixAudio.audio, stamp + " " + who + " - help");

  try {
    await postToSheet(env, row);
  } catch (err) {
    console.error("sheet_failed", safeError(err));
    return json(502, { ok: false, error: "We couldn't save your answer. Please try again in a moment." }, allowed);
  }

  console.log("survey_saved");

  // The answer is safe in the sheet. Adding to Kit sends the welcome email;
  // if Kit is down, log it and still thank the visitor.
  try {
    const added = await addToKit(env, { email, firstName, country, stage: stage === "Other" ? "Other: " + stageOther : stage });
    if (added) console.log("kit_added");
  } catch (err) {
    console.error("kit_failed", safeError(err));
  }

  return json(200, { ok: true }, allowed);
}

function field(form, name) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function cleanText(value) {
  return String(value || "").replace(/\r\n/g, "\n").trim();
}

function validEmail(value) {
  if (!value || value.length > MAX_EMAIL) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function validCountry(value) {
  if (!value || value.length > MAX_COUNTRY) return false;
  return /^[\p{L}\p{M}\p{N} .,'’()\-&]+$/u.test(value);
}

function asCell(value) {
  const text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) return "'" + text;
  return text;
}

function buildTranscript(parts) {
  const lines = [];
  if (parts.frustrationVoice) lines.push(parts.frustrationVoice);
  else if (parts.frustrationVoiceFailed) lines.push("[Voice note could not be transcribed. Listen to it with the voice note link.]");
  if (parts.fixVoice) lines.push("One thing to fix (voice): " + parts.fixVoice);
  else if (parts.fixVoiceFailed) lines.push("One thing to fix (voice): [could not be transcribed. Listen to it with the voice note link.]");
  return lines.join("\n\n").slice(0, MAX_TRANSCRIPT);
}

function audioPayload(audio, name) {
  return { name: name + "." + audio.ext, mimeType: audio.mime, data: toBase64(audio.bytes) };
}

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function buildTyped(frustration, fix) {
  const lines = [];
  if (frustration) lines.push("Frustration: " + frustration);
  if (fix) lines.push("One thing to fix: " + fix);
  return lines.join("\n\n");
}

async function readAudio(form, name) {
  const value = form.get(name);
  if (!value || typeof value === "string" || typeof value.arrayBuffer !== "function" || !value.size) {
    return { audio: null };
  }
  if (value.size > MAX_AUDIO_BYTES) return { error: "too_big" };
  if (value.size < MIN_AUDIO_BYTES) return { error: "bad_type" };
  const bytes = new Uint8Array(await value.arrayBuffer());
  const described = describeAudio(bytes, value.type);
  if (!described) return { error: "bad_type" };
  return { audio: { bytes, mime: described.mime, ext: described.ext } };
}

function describeAudio(bytes, declaredType) {
  const declared = String(declaredType || "").toLowerCase().split(";")[0].trim();
  const sniffed = sniffAudio(bytes);
  if (declared.startsWith("audio/")) {
    const ext = extFromMime(declared) || (sniffed && sniffed.ext);
    if (!ext) return null;
    return { mime: declared, ext };
  }
  if (declared === "" || declared === "application/octet-stream") return sniffed;
  return null;
}

function extFromMime(mime) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac") || mime.includes("x-m4a")) return "m4a";
  if (mime.includes("flac")) return "flac";
  return null;
}

function sniffAudio(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { mime: "audio/webm", ext: "webm" };
  }
  const head = ascii(bytes, 0, 4);
  if (head === "RIFF" && ascii(bytes, 8, 12) === "WAVE") return { mime: "audio/wav", ext: "wav" };
  if (head === "OggS") return { mime: "audio/ogg", ext: "ogg" };
  if (head === "fLaC") return { mime: "audio/flac", ext: "flac" };
  if (ascii(bytes, 4, 8) === "ftyp") return { mime: "audio/mp4", ext: "m4a" };
  if (head === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  return null;
}

function ascii(bytes, start, end) {
  let out = "";
  for (let i = start; i < end && i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function usableKey(value) {
  return typeof value === "string" && value.trim().length >= 20;
}

async function transcribe(env, audio, filename) {
  const body = new FormData();
  body.append("file", new File([audio.bytes], filename, { type: audio.mime }));
  body.append("model", WHISPER_MODEL);
  const res = await outbound(env)("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.OPENAI_API_KEY },
    body,
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error("status " + res.status);
  const raw = await res.text();
  let text = "";
  try {
    text = String(JSON.parse(raw).text || "").trim();
  } catch {
    text = raw.trim();
  }
  if (!text) throw new Error("empty transcript");
  return text.slice(0, MAX_TRANSCRIPT);
}

async function postToSheet(env, row) {
  const url = String(env && env.APPS_SCRIPT_URL || "");
  const secret = String(env && env.APPS_SCRIPT_SECRET || "");
  if (!isSheetHost(url)) throw new Error("sheet url rejected");
  if (secret.length < 16) throw new Error("sheet secret missing");

  const body = JSON.stringify(row);
  let current = url;
  for (let hop = 0; hop < 3; hop++) {
    // Apps Script runs doPost on the first request, then answers with a 302 to
    // script.googleusercontent.com. That result URL only accepts GET (a POST
    // there returns 405), so redirects are followed with GET and no body.
    const res = await outbound(env)(current, hop === 0
      ? {
          method: "POST",
          redirect: "manual",
          headers: { "content-type": "application/json" },
          body,
          // Longer when voice notes are being saved to Drive.
          signal: AbortSignal.timeout(45000),
        }
      : {
          method: "GET",
          redirect: "manual",
          signal: AbortSignal.timeout(15000),
        });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (res.body && res.body.cancel) await res.body.cancel();
      if (!location) throw new Error("sheet redirect missing location");
      const next = new URL(location, current).href;
      if (!isSheetHost(next)) throw new Error("sheet redirect rejected");
      current = next;
      continue;
    }
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }
    if (!res.ok || data.ok !== true) {
      // Apps Script answers with a short code such as "unauthorized" (secrets
      // don't match) or "save_failed" (the sheet couldn't be opened or written).
      const reason = typeof data.error === "string" ? " " + data.error.replace(/[^a-z_]/gi, "").slice(0, 40) : "";
      throw new Error("sheet status " + res.status + reason);
    }
    return;
  }
  throw new Error("sheet too many redirects");
}

const KIT_API = "https://api.kit.com/v4";

// Creates (or updates) the subscriber in Kit, then adds the tag whose
// "tag added" automation sends the welcome email. Returns false when Kit
// is not configured yet, so the survey keeps working without it.
async function addToKit(env, person) {
  const key = String(env && env.KIT_API_KEY || "").trim();
  const tagId = String(env && env.KIT_TAG_ID || "").trim();
  if (!usableKey(key) || !/^\d+$/.test(tagId)) {
    console.error("kit_not_configured key_length=" + key.length + " tag_ok=" + /^\d+$/.test(tagId));
    return false;
  }
  const headers = {
    "content-type": "application/json",
    accept: "application/json",
    "X-Kit-Api-Key": key,
  };
  const subscriber = { email_address: person.email, state: "active" };
  if (person.firstName) subscriber.first_name = person.firstName;
  const fields = {};
  if (person.country) fields.country = person.country;
  if (person.stage) fields.job_search_stage = person.stage;
  if (Object.keys(fields).length) subscriber.fields = fields;

  const created = await outbound(env)(KIT_API + "/subscribers", {
    method: "POST",
    headers,
    body: JSON.stringify(subscriber),
    signal: AbortSignal.timeout(10000),
  });
  if (!created.ok) throw new Error("kit subscriber status " + created.status);

  const tagged = await outbound(env)(KIT_API + "/tags/" + tagId + "/subscribers", {
    method: "POST",
    headers,
    body: JSON.stringify({ email_address: person.email }),
    signal: AbortSignal.timeout(10000),
  });
  if (!tagged.ok) throw new Error("kit tag status " + tagged.status);
  return true;
}

function isSheetHost(url) {
  try {
    const host = new URL(url).hostname;
    return host === "script.google.com" || host === "script.googleusercontent.com" || host.endsWith(".googleusercontent.com");
  } catch {
    return false;
  }
}

function outbound(env) {
  return env && typeof env.fetchImpl === "function" ? env.fetchImpl : fetch;
}

function originList(env) {
  const raw = env && env.ALLOWED_ORIGINS;
  const source = raw == null || String(raw).trim() === "" ? DEFAULT_ORIGINS.join(",") : String(raw);
  return source.split(",").map((item) => item.trim()).filter(Boolean);
}

function allowedOrigin(origin, env) {
  if (!origin) return "";
  return originList(env).includes(origin) ? origin : "";
}

function corsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Content-Type",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}

function json(status, payload, origin) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  };
  if (origin) Object.assign(headers, corsHeaders(origin));
  return new Response(JSON.stringify(payload), { status, headers });
}

function text(status, message) {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export function isBodyTooLarge(request) {
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const size = Number(raw);
  return Number.isFinite(size) && size > MAX_BODY_BYTES;
}

function allowRate(ip, env) {
  const limit = positiveInt(env && env.RATE_LIMIT, DEFAULT_RATE_LIMIT);
  const now = Date.now();
  const recent = (buckets.get(ip) || []).filter((stamp) => now - stamp < RATE_WINDOW_MS);
  if (recent.length >= limit) {
    buckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  buckets.set(ip, recent);
  if (buckets.size > 2000) {
    for (const [key, stamps] of buckets) {
      if (!stamps.some((stamp) => now - stamp < RATE_WINDOW_MS)) buckets.delete(key);
    }
  }
  return true;
}

function positiveInt(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : fallback;
}

function safeError(err) {
  const message = String((err && err.message) || err || "error");
  if (/sk-|bearer|api[_-]?key|secret/i.test(message)) return "redacted";
  return message.slice(0, 180);
}
