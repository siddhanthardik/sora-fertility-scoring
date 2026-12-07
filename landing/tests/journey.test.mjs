import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  clearConsumerSessionCookies,
  confirmConsumerAuth,
  getConfiguredSiteUrl,
  getConsumerSession,
  isValidEmail,
  sanitizeConsumerRedirectPath,
  setConsumerSessionCookies,
  validatePasswordStrength,
} from "../src/lib/consumer-auth.js";
import {
  ALLOWED_DOC_MIME_TYPES,
  buildJourneyTimeline,
  MAX_DOC_SIZE_BYTES,
  sanitizeFileName,
  validateAppointmentPayload,
  validateCyclePayload,
  validateJournalPayload,
  validateMedicationPayload,
} from "../src/lib/journey/validation.js";
import { isPrivateRoute } from "../src/lib/tracking-routes.js";

describe("Phase 3 — Consumer Auth & Session Validation", () => {
  it("validates email and password strength rules", () => {
    assert.equal(isValidEmail("user@example.com"), true);
    assert.equal(isValidEmail("bad-email"), false);
    assert.equal(validatePasswordStrength("short1").ok, false);
    assert.equal(validatePasswordStrength("onlyletters").ok, false);
    assert.equal(validatePasswordStrength("12345678").ok, false);
    assert.equal(validatePasswordStrength("ValidPass1").ok, true);
  });

  it("rejects unauthenticated requests and refreshes expired access tokens", async () => {
    const emptyCookies = { get: () => undefined };
    const mockAnon = {
      auth: {
        async getUser() {
          return { data: { user: null }, error: new Error("invalid") };
        },
        async refreshSession({ refresh_token }) {
          if (refresh_token === "rt_valid") {
            return {
              data: {
                user: { id: "user_1", email: "user@example.com" },
                session: { access_token: "at_new", refresh_token: "rt_new", expires_in: 3600 },
              },
              error: null,
            };
          }
          return { data: { user: null, session: null }, error: new Error("expired") };
        },
      },
    };

    const unauth = await getConsumerSession({
      cookieStoreOverride: emptyCookies,
      supabaseAnonOverride: mockAnon,
    });
    assert.equal(unauth.user, null);

    const refreshCookies = {
      get: (name) => (name === "sora_consumer_rt" ? { value: "rt_valid" } : undefined),
    };
    const refreshed = await getConsumerSession({
      cookieStoreOverride: refreshCookies,
      supabaseAnonOverride: mockAnon,
    });
    assert.equal(refreshed.user?.id, "user_1");
    assert.equal(refreshed.accessToken, "at_new");
  });
});

describe("Phase 3 — Journal, Cycle, Medication, Vault & Appointment Validation", () => {
  it("validates cycle records and rejects end date before start date", () => {
    const bad = validateCyclePayload({
      period_start: "2026-11-10",
      period_end: "2026-11-05",
    });
    assert.equal(bad.ok, false);

    const good = validateCyclePayload({
      period_start: "2026-11-01",
      period_end: "2026-11-05",
      flow_intensity: "moderate",
      notes: "Normal cycle",
    });
    assert.equal(good.ok, true);
  });

  it("validates daily journal entries and energy bounds", () => {
    const badEnergy = validateJournalPayload({
      entry_date: "2026-11-05",
      energy_level: 9,
    });
    assert.equal(badEnergy.ok, false);

    const good = validateJournalPayload({
      entry_date: "2026-11-05",
      symptoms: ["Fatigue", "Cramps"],
      mood: "Calm",
      energy_level: 4,
      notes: "Rested well",
    });
    assert.equal(good.ok, true);
    assert.deepEqual(good.value.symptoms, ["Fatigue", "Cramps"]);
  });

  it("validates medication records and rejects end date before start date", () => {
    const bad = validateMedicationPayload({
      medication_name: "Folic Acid",
      start_date: "2026-11-10",
      end_date: "2026-11-01",
    });
    assert.equal(bad.ok, false);

    const good = validateMedicationPayload({
      medication_name: "Folic Acid",
      dosage_text: "400 mcg",
      start_date: "2026-11-01",
      status: "active",
    });
    assert.equal(good.ok, true);
  });

  it("validates appointments and sorts timeline chronologically", () => {
    const badAppt = validateAppointmentPayload({
      doctor_or_clinic: "",
      appointment_at: "2026-11-15T10:00:00Z",
    });
    assert.equal(badAppt.ok, false);

    const timeline = buildJourneyTimeline({
      cycles: [{ id: "1", period_start: "2026-11-01", period_end: "2026-11-05" }],
      journal: [{ id: "2", entry_date: "2026-11-10", mood: "Calm", symptoms: [] }],
      appointments: [{ id: "3", appointment_at: "2026-11-20T09:00:00Z", doctor_or_clinic: "Dr. Rao", status: "upcoming" }],
    });
    assert.equal(timeline.length, 3);
    assert.equal(timeline[0].date, "2026-11-20");
    assert.equal(timeline[2].date, "2026-11-01");
  });

  it("enforces document type/size limits and filename sanitization", () => {
    assert.equal(ALLOWED_DOC_MIME_TYPES.has("application/pdf"), true);
    assert.equal(ALLOWED_DOC_MIME_TYPES.has("application/x-msdownload"), false);
    assert.equal(MAX_DOC_SIZE_BYTES, 10 * 1024 * 1024);
    assert.equal(sanitizeFileName("../../secret report!.pdf"), ".._.._secret_report_.pdf");
  });
});

describe("Phase 3 — Privacy, Tracking Exclusion & SQL RLS Coverage", () => {
  it("excludes all /my-journey and /my-account routes from marketing trackers", () => {
    assert.equal(isPrivateRoute("/my-journey"), true);
    assert.equal(isPrivateRoute("/my-journey/reports"), true);
    assert.equal(isPrivateRoute("/my-account/login"), true);
    assert.equal(isPrivateRoute("/my-account/register"), true);
    assert.equal(isPrivateRoute("/tools"), false);
  });

  it("enforces RLS and auth.uid() = user_id across all 6 Phase 3 tables and private bucket", () => {
    const sqlPath = path.join(process.cwd(), "landing", "supabase", "phase3_consumer_journey.sql");
    const altPath = path.join(process.cwd(), "supabase", "phase3_consumer_journey.sql");
    const sql = fs.readFileSync(fs.existsSync(sqlPath) ? sqlPath : altPath, "utf8");

    for (const tbl of [
      "consumer_profiles",
      "cycle_records",
      "daily_journal_entries",
      "medication_records",
      "health_documents",
      "consumer_appointments",
    ]) {
      assert.match(sql, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`));
    }
    assert.match(sql, /auth\.uid\(\) = user_id/);
    assert.match(sql, /REVOKE ALL ON[\s\S]*FROM PUBLIC, anon/);
    assert.match(sql, /'consumer-health-docs', 'consumer-health-docs', false/);
  });
});

describe("Phase 3 — Email Confirmation Callback & Redirect Security", () => {
  it("resolves trusted site URL without reading untrusted request headers", () => {
    assert.equal(
      getConfiguredSiteUrl({
        env: {
          NODE_ENV: "production",
          NEXT_PUBLIC_SUPABASE_URL: "https://ivkxtuoaxbcerrckbwwt.supabase.co",
        },
      }),
      "http://localhost:3000"
    );
    assert.equal(
      getConfiguredSiteUrl({
        env: {
          NODE_ENV: "production",
          NEXT_PUBLIC_SUPABASE_URL: "https://prod.supabase.co",
        },
      }),
      "https://sorafertility.com"
    );
    assert.equal(
      getConfiguredSiteUrl({
        env: {
          NODE_ENV: "production",
          NEXT_PUBLIC_SITE_URL: "https://app.sorafertility.com/extra",
        },
      }),
      "https://app.sorafertility.com"
    );
  });

  it("handles valid PKCE code confirmation and ignores browser-supplied userId", async () => {
    const upsertedRows = [];
    const mockAnon = {
      auth: {
        async exchangeCodeForSession(code) {
          if (code === "pkce_valid") {
            return {
              data: {
                user: { id: "real_user_1", email: "real@example.com", user_metadata: { display_name: "Asha" } },
                session: { access_token: "at_pkce", refresh_token: "rt_pkce", expires_in: 3600 },
              },
              error: null,
            };
          }
          return { data: { user: null, session: null }, error: new Error("invalid code") };
        },
      },
    };
    const mockAuthed = () => ({
      from: () => ({
        upsert: async (rows) => {
          upsertedRows.push(...rows);
          return { error: null };
        },
      }),
    });

    const ok = await confirmConsumerAuth(
      { code: "pkce_valid", userId: "spoofed_user_999", user_id: "spoofed_user_999" },
      { anonClient: mockAnon, createAuthedClient: mockAuthed }
    );
    assert.equal(ok.ok, true);
    assert.equal(ok.user.id, "real_user_1");
    assert.equal(upsertedRows[0]?.user_id, "real_user_1");
    assert.equal(ok.redirectTo, "/my-journey");
  });

  it("handles valid implicit access_token confirmation and sets httpOnly cookies", async () => {
    const mockAnon = {
      auth: {
        async getUser(token) {
          if (token === "at_implicit_valid") {
            return {
              data: { user: { id: "user_implicit", email: "imp@example.com", user_metadata: {} } },
              error: null,
            };
          }
          return { data: { user: null }, error: new Error("expired") };
        },
      },
    };

    const res = await confirmConsumerAuth(
      { accessToken: "at_implicit_valid", refreshToken: "rt_implicit", expiresIn: 3600 },
      { anonClient: mockAnon, createAuthedClient: () => null }
    );
    assert.equal(res.ok, true);
    assert.equal(res.user.id, "user_implicit");

    const cookiesWritten = [];
    const mockResponse = {
      cookies: {
        set(name, value, opts) {
          cookiesWritten.push({ name, value, opts });
        },
      },
    };
    setConsumerSessionCookies(mockResponse, res.session);
    assert.equal(cookiesWritten.length, 2);
    assert.equal(cookiesWritten[0].name, "sora_consumer_at");
    assert.equal(cookiesWritten[0].opts.httpOnly, true);
    assert.equal(cookiesWritten[0].opts.sameSite, "lax");
    assert.equal(cookiesWritten[1].name, "sora_consumer_rt");
    assert.equal(cookiesWritten[1].opts.httpOnly, true);

    const cleared = [];
    clearConsumerSessionCookies({
      cookies: { set: (name, value, opts) => cleared.push({ name, value, opts }) },
    });
    assert.equal(cleared.length, 2);
    assert.equal(cleared[0].opts.maxAge, 0);
  });

  it("rejects missing, invalid, or expired confirmation codes and tokens", async () => {
    const mockAnon = {
      auth: {
        async exchangeCodeForSession() {
          return { data: { user: null, session: null }, error: new Error("expired") };
        },
        async getUser() {
          return { data: { user: null }, error: new Error("invalid") };
        },
      },
    };

    const missing = await confirmConsumerAuth({}, { anonClient: mockAnon });
    assert.equal(missing.ok, false);
    assert.equal(missing.status, 400);

    const badCode = await confirmConsumerAuth({ code: "bad" }, { anonClient: mockAnon });
    assert.equal(badCode.ok, false);
    assert.equal(badCode.status, 401);

    const badToken = await confirmConsumerAuth({ accessToken: "expired" }, { anonClient: mockAnon });
    assert.equal(badToken.ok, false);
    assert.equal(badToken.status, 401);
  });

  it("rejects open redirect targets and verifies URL hash scrubbing & no token leakage in confirm route/page", () => {
    assert.equal(sanitizeConsumerRedirectPath("https://evil.com"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("//evil.com/phish"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("/\\evil.com"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("/admin"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("/my-journey/cycle"), "/my-journey/cycle");

    const baseDir = fs.existsSync(path.join(process.cwd(), "landing"))
      ? path.join(process.cwd(), "landing")
      : process.cwd();
    const confirmPage = fs.readFileSync(
      path.join(baseDir, "src", "app", "my-account", "confirm", "page.js"),
      "utf8"
    );
    assert.match(confirmPage, /window\.history\.replaceState\(null,\s*"",\s*window\.location\.pathname\)/);
    assert.doesNotMatch(confirmPage, /\bif\s*\(\s*cancelled\s*\)/);
    assert.match(confirmPage, /window\.location\.assign/);

    const confirmRoute = fs.readFileSync(
      path.join(baseDir, "src", "app", "api", "my-account", "confirm", "route.js"),
      "utf8"
    );
    assert.doesNotMatch(confirmRoute, /access_token|refresh_token/);
    assert.match(confirmRoute, /setConsumerSessionCookies/);

    const registerRoute = fs.readFileSync(
      path.join(baseDir, "src", "app", "api", "my-account", "register", "route.js"),
      "utf8"
    );
    assert.match(registerRoute, /emailRedirectTo/);
    assert.doesNotMatch(registerRoute, /headers\.get\(["']host/i);
  });
});
