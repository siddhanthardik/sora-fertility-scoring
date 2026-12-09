import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  confirmConsumerAuth,
  getConsumerSession,
  logAuthTiming,
  sanitizeConsumerRedirectPath,
  syncConsumerProfileSafe,
} from "../src/lib/consumer-auth.js";

describe("Consumer Authentication, Confirmation & Email Synchronisation", () => {
  it("sanitizes post-login and post-confirmation redirects safely", () => {
    assert.equal(sanitizeConsumerRedirectPath("/my-journey"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("/my-journey/cycle"), "/my-journey/cycle");
    assert.equal(sanitizeConsumerRedirectPath("//evil.com"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("https://evil.com/my-journey"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("/\\evil"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath("/superadmin"), "/my-journey");
    assert.equal(sanitizeConsumerRedirectPath(null), "/my-journey");
  });

  it("handles successful confirmation via code and syncs authoritative email to consumer_profiles", async () => {
    const upsertedRows = [];
    const mockAnon = {
      auth: {
        exchangeCodeForSession: async (code) => {
          assert.equal(code, "valid-code");
          return {
            data: {
              user: {
                id: "user-123",
                email: "ananya@example.com",
                user_metadata: { display_name: "Ananya" },
              },
              session: {
                access_token: "at-123",
                refresh_token: "rt-123",
                expires_in: 3600,
              },
            },
            error: null,
          };
        },
      },
    };
    const mockAuthedFactory = () => ({
      from: (table) => {
        assert.equal(table, "consumer_profiles");
        return {
          upsert: async (rows) => {
            upsertedRows.push(...rows);
            return { error: null };
          },
        };
      },
    });

    const res = await confirmConsumerAuth(
      { code: "valid-code", next: "/my-journey/cycle" },
      { anonClient: mockAnon, createAuthedClient: mockAuthedFactory }
    );
    assert.equal(res.ok, true);
    assert.equal(res.status, 200);
    assert.equal(res.redirectTo, "/my-journey/cycle");
    assert.equal(res.user.email, "ananya@example.com");
    assert.equal(upsertedRows.length, 1);
    assert.equal(upsertedRows[0].user_id, "user-123");
    assert.equal(upsertedRows[0].email, "ananya@example.com");
  });

  it("rejects expired or invalid confirmation links with 401", async () => {
    const mockAnon = {
      auth: {
        verifyOtp: async () => ({
          data: null,
          error: { message: "Token has expired or is invalid" },
        }),
      },
    };
    const res = await confirmConsumerAuth(
      { tokenHash: "expired-hash", type: "signup" },
      { anonClient: mockAnon }
    );
    assert.equal(res.ok, false);
    assert.equal(res.status, 401);
  });

  it("syncs consumer profile safely on duplicate retries and falls back if email column is unmigrated", async () => {
    const calls = [];
    const mockClient = {
      from: () => ({
        upsert: async (rows, opts) => {
          calls.push({ rows, opts });
          if (rows[0].email) {
            return { error: { message: 'column "email" of relation "consumer_profiles" does not exist' } };
          }
          return { error: null };
        },
      }),
    };

    const res = await syncConsumerProfileSafe(
      mockClient,
      { id: "u1", email: "user@example.com", user_metadata: { display_name: "Test" } },
      { includeConsent: true, ignoreDuplicates: false }
    );
    assert.equal(res.ok, true);
    assert.equal(res.fallback, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].opts.onConflict, "user_id");
    assert.equal(calls[1].rows[0].email, undefined);
  });

  it("does not throw when profile loading/sync throws a network error", async () => {
    const failingClient = {
      from: () => ({
        upsert: async () => {
          throw new Error("PostgREST timeout");
        },
      }),
    };
    const res = await syncConsumerProfileSafe(failingClient, {
      id: "u2",
      email: "u2@example.com",
    });
    assert.equal(res.ok, false);
  });

  it("establishes consumer session via access token or refresh token and rejects invalid tokens", async () => {
    const cookieStore = new Map([
      ["sora_consumer_at", { value: "expired-at" }],
      ["sora_consumer_rt", { value: "valid-rt" }],
    ]);
    const mockAnon = {
      auth: {
        getUser: async () => ({ data: null, error: { message: "expired" } }),
        refreshSession: async ({ refresh_token }) => {
          assert.equal(refresh_token, "valid-rt");
          return {
            data: {
              user: { id: "u3", email: "u3@example.com" },
              session: { access_token: "new-at", refresh_token: "new-rt", expires_in: 3600 },
            },
            error: null,
          };
        },
      },
    };

    const session = await getConsumerSession({
      cookieStoreOverride: cookieStore,
      supabaseAnonOverride: mockAnon,
    });
    assert.equal(session.user?.id, "u3");
    assert.equal(session.accessToken, "new-at");
    assert.equal(session.refreshedSession?.refresh_token, "new-rt");
  });

  it("never logs sensitive keys in logAuthTiming", () => {
    const origInfo = console.info;
    let captured = "";
    console.info = (...args) => {
      captured += args.join(" ");
    };
    try {
      logAuthTiming("test_stage", Date.now() - 5, {
        ok: true,
        password: "secret-password",
        accessToken: "secret-token",
        email: "hidden@example.com",
      });
    } finally {
      console.info = origInfo;
    }
    assert.ok(captured.includes("stage=test_stage"));
    assert.equal(captured.includes("secret-password"), false);
    assert.equal(captured.includes("secret-token"), false);
    assert.equal(captured.includes("hidden@example.com"), false);
  });

  it("enforces timeout, duplicate-submit protection, and safe redirect in LoginClient and ConfirmAccountPage", () => {
    const loginSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/my-account/login/LoginClient.js"),
      "utf8"
    );
    assert.ok(loginSrc.includes("AbortController"));
    assert.ok(loginSrc.includes("sanitizeConsumerRedirectPath"));
    assert.ok(loginSrc.includes("window.location.assign(safeNext)"));

    const confirmSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/my-account/confirm/page.js"),
      "utf8"
    );
    assert.ok(confirmSrc.includes("AbortController"));
    assert.ok(confirmSrc.includes("Retry Verification"));
  });

  it("defines additive email column, backfill, auth.users sync trigger, and anti-spoofing guard in SQL migration", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase/phase7_consumer_profile_email_sync.sql"),
      "utf8"
    );
    assert.ok(sql.includes("ADD COLUMN IF NOT EXISTS email TEXT"));
    assert.ok(sql.includes("FROM auth.users AS u"));
    assert.ok(sql.includes("ON CONFLICT (user_id) DO UPDATE"));
    assert.ok(sql.includes("COALESCE(public.consumer_profiles.display_name, EXCLUDED.display_name)"));
    assert.ok(sql.includes("SECURITY DEFINER"));
    assert.ok(sql.includes("SET search_path = ''"));
    assert.ok(sql.includes("REVOKE ALL ON FUNCTION public.sync_consumer_profile_from_auth() FROM PUBLIC, anon, authenticated"));
    assert.ok(sql.includes("AFTER INSERT OR UPDATE OF email, raw_user_meta_data ON auth.users"));
    assert.ok(sql.includes("protect_consumer_profile_email"));
    assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY"));
  });
});
