import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  getConsumerSession,
  isValidEmail,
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
