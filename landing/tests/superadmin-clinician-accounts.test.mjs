import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  initiateClinicianPasswordReset,
  listClinicianAccountStatuses,
  maskEmail,
  provisionClinicianAccount,
  resendClinicianInvitation,
  updateClinicianAccountStatus,
} from "../src/lib/care/superadminClinicianAccounts.js";
import { resolveIsolatedClinicianSession } from "../src/lib/care/foundation.js";

function createInMemoryAccountDb(initial = {}) {
  const db = {
    clinician_profiles: [...(initial.clinician_profiles || [])],
    clinician_accounts: [...(initial.clinician_accounts || [])],
    professional_categories: [...(initial.professional_categories || [])],
    care_audit_log: [...(initial.care_audit_log || [])],
    sora_events: [...(initial.sora_events || [])],
  };
  const authUsers = [...(initial.authUsers || [])];
  const signedOutUsers = [];
  let authSeq = 1;

  return {
    db,
    authUsers,
    signedOutUsers,
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: [...authUsers] }, error: null };
        },
        async generateLink({ type, email, options }) {
          let user = authUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
          if (!user && type === "invite") {
            user = { id: `auth-user-${authSeq++}`, email };
            authUsers.push(user);
          }
          if (!user) {
            return { data: null, error: { message: "User not found" } };
          }
          return {
            data: {
              user,
              properties: {
                action_link: `${options?.redirectTo || "https://www.sorafertility.com/clinician/setup-password"}?token_hash=SECRET_TOKEN_${type}&type=${type}`,
              },
            },
            error: null,
          };
        },
        async signOut(userId, scope) {
          signedOutUsers.push({ userId, scope });
          return { error: null };
        },
      },
    },
    from(table) {
      const state = {
        table,
        filters: [],
        orderCol: null,
        asc: true,
        insertData: null,
        updateData: null,
      };
      const api = {
        select() { return api; },
        eq(col, val) { state.filters.push((r) => r[col] === val); return api; },
        order(col, opts = {}) {
          state.orderCol = col;
          state.asc = opts.ascending !== false;
          return api;
        },
        insert(data) { state.insertData = data; return api; },
        update(data) { state.updateData = data; return api; },
        async maybeSingle() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: null };
        },
        async single() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: null };
        },
        then(resolve, reject) {
          return exec().then(resolve, reject);
        },
      };

      async function exec() {
        const list = db[state.table] || [];
        if (state.insertData) {
          const rows = Array.isArray(state.insertData) ? state.insertData : [state.insertData];
          db[state.table] = [...list, ...rows];
          return { data: rows, error: null };
        }
        let matched = [...list];
        for (const fn of state.filters) matched = matched.filter(fn);
        if (state.updateData) {
          const keyField = state.table === "clinician_accounts" ? "clinician_id" : "id";
          const keys = new Set(matched.map((r) => r[keyField]));
          db[state.table] = list.map((r) => (keys.has(r[keyField]) ? { ...r, ...state.updateData } : r));
          return { data: db[state.table].filter((r) => keys.has(r[keyField])), error: null };
        }
        if (state.orderCol) {
          matched.sort((a, b) => {
            const av = a[state.orderCol];
            const bv = b[state.orderCol];
            if (av === bv) return 0;
            return (av < bv ? -1 : 1) * (state.asc ? 1 : -1);
          });
        }
        return { data: matched, error: null };
      }
      return api;
    },
  };
}

describe("Superadmin Clinician Account Management & Secure Onboarding", () => {
  it("masks clinician private email addresses and enforces Superadmin + CSRF checks in API routes", () => {
    assert.equal(maskEmail("deepika@clinic.com"), "d***a@clinic.com");
    assert.equal(maskEmail("dr@clinic.com"), "d***@clinic.com");

    const listPostRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinician-accounts/route.js"),
      "utf8"
    );
    const actionRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/superadmin/care-network/clinician-accounts/[clinicianId]/action/route.js"),
      "utf8"
    );
    const setupRoute = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/clinician/setup-password/route.js"),
      "utf8"
    );

    assert.match(listPostRoute, /authorizeSuperadminRequest\(request\)/);
    assert.match(listPostRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(actionRoute, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
    assert.match(setupRoute, /validatePasswordStrength/);
  });

  it("provisions verified clinician, rejects unverified, prevents duplicates, detects existing Auth user, handles invite failure/retry, and never leaks tokens", async () => {
    const mock = createInMemoryAccountDb({
      clinician_profiles: [
        { id: "clin-verified", display_name: "Dr. Deepika", designation: "OBG", primary_category_id: "cat-1", verification_status: "verified", is_published: true },
        { id: "clin-verified-2", display_name: "Dr. Rajeev", designation: "IVF", primary_category_id: "cat-1", verification_status: "verified", is_published: true },
        { id: "clin-pending", display_name: "Dr. Pending", designation: "OBG", primary_category_id: "cat-1", verification_status: "pending_verification", is_published: false },
      ],
      professional_categories: [{ id: "cat-1", name: "Fertility Specialists" }],
      authUsers: [{ id: "existing-auth-99", email: "rajeev@clinic.com" }],
    });

    // Reject unverified clinician (403)
    const unverifiedRes = await provisionClinicianAccount({
      supabaseAdmin: mock,
      clinicianId: "clin-pending",
      privateEmail: "pending@clinic.com",
      sendEmail: async () => ({ ok: true }),
    });
    assert.equal(unverifiedRes.ok, false);
    assert.equal(unverifiedRes.status, 403);

    // Provision verified clinician with simulated email failure (account link still preserved, no token exposed)
    const failMailRes = await provisionClinicianAccount({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      privateEmail: "deepika@clinic.com",
      sendEmail: async () => ({ ok: false, error: "smtp_down" }),
    });
    assert.equal(failMailRes.ok, true);
    assert.equal(failMailRes.status, 201);
    assert.equal(failMailRes.emailDelivered, false);
    assert.equal(failMailRes.account.accountStatus, "pending");
    assert.equal(failMailRes.account.maskedEmail, "d***a@clinic.com");
    assert.equal(JSON.stringify(failMailRes).includes("SECRET_TOKEN"), false);

    // Duplicate account prevention (409)
    const dupRes = await provisionClinicianAccount({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      privateEmail: "deepika2@clinic.com",
      sendEmail: async () => ({ ok: true }),
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.status, 409);

    // Resend cooldown enforced (< 60s -> 429)
    const tooSoonRes = await resendClinicianInvitation({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      sendEmail: async () => ({ ok: true }),
      nowMs: Date.now() + 5_000,
    });
    assert.equal(tooSoonRes.ok, false);
    assert.equal(tooSoonRes.status, 429);

    // Resend succeeds after cooldown
    const resentRes = await resendClinicianInvitation({
      supabaseAdmin: mock,
      clinicianId: "clin-verified",
      sendEmail: async () => ({ ok: true }),
      nowMs: Date.now() + 65_000,
    });
    assert.equal(resentRes.ok, true);
    assert.equal(JSON.stringify(resentRes).includes("SECRET_TOKEN"), false);

    // Existing Auth user detected and reused (no duplicate auth user created)
    const existingAuthRes = await provisionClinicianAccount({
      supabaseAdmin: mock,
      clinicianId: "clin-verified-2",
      privateEmail: "rajeev@clinic.com",
      sendEmail: async () => ({ ok: true }),
    });
    assert.equal(existingAuthRes.ok, true);
    const rajeevAcc = mock.db.clinician_accounts.find((a) => a.clinician_id === "clin-verified-2");
    assert.equal(rajeevAcc.auth_user_id, "existing-auth-99");
    assert.equal(mock.authUsers.filter((u) => u.email === "rajeev@clinic.com").length, 1);

    // List statuses shows masked email and never raw private_email
    const listed = await listClinicianAccountStatuses({ supabaseAdmin: mock });
    assert.equal(listed.ok, true);
    assert.equal(JSON.stringify(listed).includes("deepika@clinic.com"), false);
  });

  it("handles suspension, session invalidation, password reset, and reactivation safely with audit logs", async () => {
    const mock = createInMemoryAccountDb({
      clinician_profiles: [
        { id: "clin-1", display_name: "Dr. Deepika", designation: "OBG", verification_status: "verified" },
      ],
      clinician_accounts: [
        { clinician_id: "clin-1", auth_user_id: "auth-1", private_email: "deepika@clinic.com", account_status: "active" },
      ],
      authUsers: [{ id: "auth-1", email: "deepika@clinic.com" }],
    });

    // Password reset
    const resetRes = await initiateClinicianPasswordReset({
      supabaseAdmin: mock,
      clinicianId: "clin-1",
      sendEmail: async () => ({ ok: true }),
    });
    assert.equal(resetRes.ok, true);

    // Suspend invalidates global Auth sessions
    const suspRes = await updateClinicianAccountStatus({
      supabaseAdmin: mock,
      clinicianId: "clin-1",
      action: "suspend",
    });
    assert.equal(suspRes.ok, true);
    assert.equal(suspRes.account.account_status, "suspended");
    assert.equal(mock.signedOutUsers.length, 1);
    assert.equal(mock.signedOutUsers[0].userId, "auth-1");

    // Suspended clinician rejected by resolveIsolatedClinicianSession
    const sessionCheck = await resolveIsolatedClinicianSession({
      cookies: { sora_clinician_at: "jwt-1" },
      verifySupabaseJwt: async () => ({ id: "auth-1" }),
      lookupClinicianByAuthUserId: async () => ({
        clinician_id: "clin-1",
        account_status: "suspended",
        verification_status: "verified",
      }),
    });
    assert.equal(sessionCheck.authenticated, false);

    // Reactivation blocked if clinician profile becomes unverified
    mock.db.clinician_profiles[0].verification_status = "pending_verification";
    const blockedReact = await updateClinicianAccountStatus({
      supabaseAdmin: mock,
      clinicianId: "clin-1",
      action: "reactivate",
    });
    assert.equal(blockedReact.ok, false);
    assert.equal(blockedReact.status, 403);

    // Reactivation succeeds when verified
    mock.db.clinician_profiles[0].verification_status = "verified";
    const okReact = await updateClinicianAccountStatus({
      supabaseAdmin: mock,
      clinicianId: "clin-1",
      action: "reactivate",
    });
    assert.equal(okReact.ok, true);
    assert.equal(okReact.account.account_status, "active");

    assert.equal(mock.db.care_audit_log.some((l) => l.action === "clinician_account_suspended"), true);
    assert.equal(mock.db.care_audit_log.some((l) => l.action === "clinician_account_reactivated"), true);
  });
});
