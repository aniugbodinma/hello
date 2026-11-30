import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { handleRequest, isBodyTooLarge, resetForTests } from "../src/index.js";

const ORIGIN = "https://dinmaaniugbo.com";
const SECRET = "test-secret-value-123456";
const SHEET = "https://script.google.com/macros/s/TEST/exec";

function envFor(fetchImpl, overrides = {}) {
  return {
    OPENAI_API_KEY: "sk-test-key-not-real-000000",
    APPS_SCRIPT_URL: SHEET,
    APPS_SCRIPT_SECRET: SECRET,
    ALLOWED_ORIGINS: "https://dinmaaniugbo.com,https://www.dinmaaniugbo.com",
    RATE_LIMIT: "20",
    fetchImpl,
    ...overrides,
  };
}

function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function formRequest(fields, { ip = "203.0.113.10", origin = ORIGIN, files = {} } = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  for (const [key, file] of Object.entries(files)) form.set(key, file);
  return new Request("https://survey.example/survey", {
    method: "POST",
    headers: { origin, "cf-connecting-ip": ip },
    body: form,
  });
}

function validFields(overrides = {}) {
  return {
    first_name: " Ada ",
    last_name: "King  Lovelace",
    email: "Ada@Example.com",
    country: "United Kingdom",
    stage: "Applying but no interviews",
    frustration_text: "I never hear why I was rejected.",
    fix_text: "Tell me what was missing from my application.",
    pay: "Yes, under £30",
    consent: "yes",
    hp_leave_blank: "",
    ...overrides,
  };
}

function webm(size = 1200) {
  const bytes = new Uint8Array(size);
  bytes[0] = 0x1a;
  bytes[1] = 0x45;
  bytes[2] = 0xdf;
  bytes[3] = 0xa3;
  return new File([bytes], "note.webm", { type: "audio/webm" });
}

describe("survey worker", { concurrency: 1 }, () => {
  test("body size guard", () => {
    assert.equal(isBodyTooLarge({ headers: new Headers({ "content-length": String(9 * 1024 * 1024 + 1) }) }), true);
    assert.equal(isBodyTooLarge({ headers: new Headers({ "content-length": "1000" }) }), false);
  });

  test("GET explains the endpoint without secrets", async () => {
    resetForTests();
    const res = await handleRequest(new Request("https://survey.example/"), envFor(async () => {
      throw new Error("should not call out");
    }));
    const text = await res.text();
    assert.equal(res.status, 200);
    assert.match(text, /endpoint is running/);
    assert.doesNotMatch(text, /sk-|secret/i);
  });

  test("preflight allows only her site", async () => {
    resetForTests();
    const ok = await handleRequest(new Request("https://survey.example/", {
      method: "OPTIONS",
      headers: { origin: ORIGIN },
    }), envFor(async () => { throw new Error("no"); }));
    assert.equal(ok.status, 204);
    assert.equal(ok.headers.get("access-control-allow-origin"), ORIGIN);

    const blocked = await handleRequest(new Request("https://survey.example/", {
      method: "OPTIONS",
      headers: { origin: "https://evil.example" },
    }), envFor(async () => { throw new Error("no"); }));
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers.get("access-control-allow-origin"), null);
  });

  test("rejects a foreign origin before any outbound call", async () => {
    resetForTests();
    let called = 0;
    const res = await handleRequest(formRequest(validFields(), { origin: "https://evil.example" }), envFor(async () => {
      called += 1;
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 403);
    assert.equal(called, 0);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  });

  test("saves a typed answer and follows the Apps Script redirect", async () => {
    resetForTests();
    const seen = [];
    let firstBody;
    const res = await handleRequest(formRequest(validFields(), { ip: "203.0.113.20" }), envFor(async (input, init) => {
      seen.push(String(input));
      if (seen.length === 1) {
        assert.equal(init.method, "POST");
        firstBody = init.body;
        return new Response(null, {
          status: 302,
          headers: { location: "https://script.googleusercontent.com/macros/echo?user=abc" },
        });
      }
      assert.equal(init.method, "GET", "the Apps Script redirect is followed with GET");
      assert.equal(init.body, undefined);
      const body = JSON.parse(firstBody);
      assert.equal(body.firstName, "Ada");
      assert.equal(body.lastName, "King Lovelace");
      assert.equal(body.email, "ada@example.com");
      assert.equal(body.country, "United Kingdom");
      assert.equal(body.stage, "Applying but no interviews");
      assert.match(body.typedAnswers, /I never hear why I was rejected/);
      assert.match(body.typedAnswers, /Tell me what was missing/);
      assert.equal(body.payAnswer, "Yes, under £30");
      assert.equal(body.secret, SECRET);
      assert.match(body.timestamp, /Z$/);
      return jsonResponse({ ok: true });
    }));
    const payload = await res.json();
    assert.equal(res.status, 200);
    assert.equal(payload.ok, true);
    assert.equal(seen.length, 2);
    assert.match(seen[1], /googleusercontent\.com/);
    assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
  });

  test("accepts www.dinmaaniugbo.com", async () => {
    resetForTests();
    const res = await handleRequest(formRequest(validFields(), {
      origin: "https://www.dinmaaniugbo.com",
      ip: "203.0.113.21",
    }), envFor(async () => jsonResponse({ ok: true })));
    assert.equal((await res.json()).ok, true);
    assert.equal(res.headers.get("access-control-allow-origin"), "https://www.dinmaaniugbo.com");
  });

  test("honeypot pretends to succeed and does not call OpenAI or the sheet", async () => {
    resetForTests();
    let called = 0;
    const res = await handleRequest(formRequest(validFields({ hp_leave_blank: "https://spam.example" }), {
      ip: "203.0.113.22",
      files: { frustration_audio: webm() },
    }), envFor(async () => {
      called += 1;
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ok, true);
    assert.equal(called, 0);
  });

  test("adds the person to Kit and tags them after saving", async () => {
    resetForTests();
    const calls = [];
    const res = await handleRequest(formRequest(validFields(), { ip: "203.0.113.80" }), envFor(async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.includes("api.kit.com")) return jsonResponse({ subscriber: { id: 1 } }, 201);
      return jsonResponse({ ok: true });
    }, { KIT_API_KEY: "kit_test_key_not_real_0000", KIT_TAG_ID: "12345" }));
    assert.equal(res.status, 200);
    const kit = calls.filter((c) => c.url.includes("api.kit.com"));
    assert.equal(kit.length, 2);
    assert.equal(kit[0].url, "https://api.kit.com/v4/subscribers");
    assert.equal(kit[0].init.headers["X-Kit-Api-Key"], "kit_test_key_not_real_0000");
    assert.deepEqual(JSON.parse(kit[0].init.body), { email_address: "ada@example.com", state: "active", first_name: "Ada", fields: { country: "United Kingdom", job_search_stage: "Applying but no interviews" } });
    assert.equal(kit[1].url, "https://api.kit.com/v4/tags/12345/subscribers");
    assert.deepEqual(JSON.parse(kit[1].init.body), { email_address: "ada@example.com" });
    const sheetIndex = calls.findIndex((c) => !c.url.includes("api.kit.com"));
    assert.ok(sheetIndex < calls.indexOf(kit[0]), "sheet is saved before Kit");
  });

  test("still thanks the visitor when Kit fails", async () => {
    resetForTests();
    const res = await handleRequest(formRequest(validFields(), { ip: "203.0.113.81" }), envFor(async (input) => {
      if (String(input).includes("api.kit.com")) return jsonResponse({ errors: ["nope"] }, 500);
      return jsonResponse({ ok: true });
    }, { KIT_API_KEY: "kit_test_key_not_real_0000", KIT_TAG_ID: "12345" }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ok, true);
  });

  test("skips Kit when it is not configured", async () => {
    resetForTests();
    let kitCalls = 0;
    const res = await handleRequest(formRequest(validFields(), { ip: "203.0.113.82" }), envFor(async (input) => {
      if (String(input).includes("api.kit.com")) kitCalls++;
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.equal(kitCalls, 0);
  });

  test("stores an Other stage with its text", async () => {
    resetForTests();
    let saved;
    const res = await handleRequest(formRequest(validFields({ stage: "Other", stage_other: "  Changing careers  into tech " }), { ip: "203.0.113.70" }), envFor(async (input, init) => {
      saved = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.equal(saved.stage, "Other: Changing careers into tech");
  });

  test("requires consent, a real stage, and a short fix", async () => {
    resetForTests();
    const cases = [
      validFields({ consent: "" }),
      validFields({ stage: "Hired" }),
      validFields({ stage: "Other" }),
      validFields({ stage: "Other", stage_other: "x".repeat(121) }),
      validFields({ fix_text: "No" }),
      validFields({ email: "not-an-email" }),
      validFields({ country: "https://evil.example" }),
      validFields({ pay: "Yes, £1,000,000" }),
    ];
    for (let i = 0; i < cases.length; i++) {
      const res = await handleRequest(formRequest(cases[i], { ip: "203.0.113." + (30 + i) }), envFor(async () => {
        throw new Error("should not save an invalid form");
      }));
      assert.equal(res.status, 400, JSON.stringify(cases[i]));
    }
  });

  test("transcribes voice notes, prefixes formula-like text, and keeps the typed answer", async () => {
    resetForTests();
    const wav = new Uint8Array(900);
    wav.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    let sheet;
    const res = await handleRequest(formRequest(validFields({
      frustration_text: "The forms take forever.",
    }), {
      ip: "203.0.113.40",
      files: {
        frustration_audio: webm(),
        fix_audio: new File([wav], "fix.bin", { type: "application/octet-stream" }),
      },
    }), envFor(async (input, init) => {
      if (String(input).includes("api.openai.com")) {
        const file = init.body.get("file");
        const text = String(file.name).startsWith("fix.")
          ? "A real person should read my CV."
          : "=cmd spoken answer";
        assert.equal(init.body.get("model"), "whisper-1");
        assert.equal(init.headers.Authorization, "Bearer sk-test-key-not-real-000000");
        return jsonResponse({ text });
      }
      sheet = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }));
    assert.equal((await res.json()).ok, true);
    assert.equal(sheet.transcript.startsWith("'=cmd spoken answer"), true);
    assert.match(sheet.transcript, /One thing to fix \(voice\): A real person should read my CV/);
    assert.match(sheet.typedAnswers, /The forms take forever/);
  });

  test("rejects an oversized or non-audio file before calling OpenAI", async () => {
    resetForTests();
    let called = 0;
    const fetchImpl = async () => {
      called += 1;
      return jsonResponse({ ok: true });
    };
    const big = new Uint8Array(4 * 1024 * 1024 + 8);
    const tooBig = await handleRequest(formRequest(validFields(), {
      ip: "203.0.113.50",
      files: { frustration_audio: new File([big], "big.webm", { type: "audio/webm" }) },
    }), envFor(fetchImpl));
    assert.equal(tooBig.status, 400);
    const pdf = new Uint8Array(800);
    pdf.set([0x25, 0x50, 0x44, 0x46]);
    const bad = await handleRequest(formRequest(validFields(), {
      ip: "203.0.113.51",
      files: { frustration_audio: new File([pdf], "note.pdf", { type: "application/pdf" }) },
    }), envFor(fetchImpl));
    assert.equal(bad.status, 400);
    assert.equal(called, 0);
  });

  test("does not post the secret to a non-Google address", async () => {
    resetForTests();
    let called = 0;
    const res = await handleRequest(formRequest(validFields(), { ip: "203.0.113.60" }), envFor(async () => {
      called += 1;
      return jsonResponse({ ok: true });
    }, { APPS_SCRIPT_URL: "https://evil.example/collect" }));
    assert.equal(res.status, 502);
    assert.equal(called, 0);
    const payload = await res.json();
    assert.match(payload.error, /couldn't save/i);
    assert.doesNotMatch(payload.error, /secret|unauthorized/i);
  });

  test("rate limit trips before another save", async () => {
    resetForTests();
    const fetchImpl = async () => jsonResponse({ ok: true });
    const limited = envFor(fetchImpl, { RATE_LIMIT: "2" });
    const first = await handleRequest(formRequest(validFields(), { ip: "198.51.100.8" }), limited);
    const second = await handleRequest(formRequest(validFields(), { ip: "198.51.100.8" }), limited);
    const third = await handleRequest(formRequest(validFields(), { ip: "198.51.100.8" }), limited);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(third.status, 429);
  });

  test("keeps a typed answer when transcription fails", async () => {
    resetForTests();
    let sheet;
    const res = await handleRequest(formRequest(validFields(), {
      ip: "203.0.113.70",
      files: { frustration_audio: webm() },
    }), envFor(async (input, init) => {
      if (String(input).includes("api.openai.com")) return jsonResponse({ error: "nope" }, 500);
      sheet = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.match(sheet.transcript, /could not be transcribed/);
    assert.match(sheet.typedAnswers, /never hear why/);
  });

  test("accepts a voice-only answer for the one thing to help with", async () => {
    resetForTests();
    let sheet;
    const res = await handleRequest(formRequest(validFields({ fix_text: "" }), {
      ip: "203.0.113.72",
      files: { fix_audio: webm() },
    }), envFor(async (input, init) => {
      if (String(input).includes("api.openai.com")) return jsonResponse({ text: "Help me prepare for interviews" });
      sheet = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.match(sheet.transcript, /Help me prepare for interviews/);
  });

  test("saves a voice-only help answer with its recording when transcription fails", async () => {
    resetForTests();
    let sheet;
    const res = await handleRequest(formRequest(validFields({ fix_text: "" }), {
      ip: "203.0.113.73",
      files: { fix_audio: webm() },
    }), envFor(async (input, init) => {
      if (String(input).includes("api.openai.com")) return jsonResponse({ error: "nope" }, 500);
      sheet = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.match(sheet.transcript, /could not be transcribed/);
    assert.equal(sheet.fixAudio.mimeType, "audio/webm");
    assert.match(sheet.fixAudio.name, / - help\.webm$/);
    assert.equal(sheet.frustrationAudio, undefined);
  });

  test("saves the only voice note even when transcription fails", async () => {
    resetForTests();
    let sheet;
    const note = webm(1500);
    const res = await handleRequest(formRequest(validFields({ frustration_text: "" }), {
      ip: "203.0.113.71",
      files: { frustration_audio: note },
    }), envFor(async (input, init) => {
      if (String(input).includes("api.openai.com")) return jsonResponse({ error: "nope" }, 401);
      sheet = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }));
    assert.equal(res.status, 200);
    assert.match(sheet.transcript, /could not be transcribed/);
    const saved = Buffer.from(sheet.frustrationAudio.data, "base64");
    assert.equal(saved.length, 1500);
    assert.deepEqual([...saved.subarray(0, 4)], [0x1a, 0x45, 0xdf, 0xa3]);
    assert.match(sheet.frustrationAudio.name, /^\d{4}-\d{2}-\d{2} \d{2}-\d{2} Ada King Lovelace - frustration\.webm$/);
  });

  test("saves recordings when there is no OpenAI key", async () => {
    resetForTests();
    let sheet;
    const res = await handleRequest(formRequest(validFields({ frustration_text: "" }), {
      ip: "203.0.113.74",
      files: { frustration_audio: webm() },
    }), envFor(async (input, init) => {
      if (String(input).includes("api.openai.com")) throw new Error("should not call OpenAI without a key");
      sheet = JSON.parse(init.body);
      return jsonResponse({ ok: true });
    }, { OPENAI_API_KEY: "" }));
    assert.equal(res.status, 200);
    assert.ok(sheet.frustrationAudio.data.length > 0);
  });
});
