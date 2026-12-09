import { sendTransactionalEmail } from "../email/resend.js";
import { isSchemaUnavailableError } from "./directory.js";

/**
 * Superadmin Clinician Account Management & Secure Onboarding helpers:
 * - Uses Supabase Admin Auth API (`auth.admin.generateLink`, `auth.admin.listUsers`, `auth.admin.signOut`)
 *   exclusively on the server. Never inserts directly into `auth.users`.
 * - Links `auth.users.id` to `clinician_accounts.auth_user_id`.
 * - Only verified clinicians (`verification_status === 'verified'`) can be provisioned or reactivated.
 * - Never exposes raw invitation links, tokens, or passwords in API responses or logs.
 */

const INVITE_RESEND_COOLDOWN_MS = 60_000;

export function maskEmail(email) {
  const clean = String(email || "").trim();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 1) return clean ? `***${clean.slice(atIdx)}` : "";
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

async function recordAccountAudit(supabaseAdmin, { entityId, action, actorId, details }) {
  try {
    if (entityId) {
      await supabaseAdmin.from("care_audit_log").insert({
        entity_type: "clinician_account",
        entity_id: entityId,
        action,
        actor_type: "superadmin",
        actor_id: actorId || "superadmin",
        details: details || {},
      });
    }
  } catch (err) {
    console.warn("care_audit_log insert skipped:", err?.message || err);
  }

  try {
    await supabaseAdmin.from("sora_events").insert({
      event_name: "admin_audit",
      metadata: {
        action,
        adminIdentity: actorId || "superadmin",
        targetType: "clinician_account",
        targetId: entityId || "unknown",
        summary: details || {},
      },
    });
  } catch (err) {
    console.warn("sora_events admin_audit insert skipped:", err?.message || err);
  }
}

async function findAuthUserByEmail(supabaseAdmin, email) {
  const target = String(email || "").trim().toLowerCase();
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error || !data?.users) return null;
  return data.users.find((u) => String(u.email || "").trim().toLowerCase() === target) || null;
}

function buildClinicianSetupEmail({ displayName, actionLink, isReset = false }) {
  const heading = isReset
    ? "Reset your SORA Clinician Portal password"
    : "You're invited to the SORA Clinician Portal";
  const bodyText = isReset
    ? `Hello ${displayName},\n\nA Superadmin initiated a password reset for your SORA Clinician Portal account. Use the secure link below to set a new password and manage your consultation availability:\n\n${actionLink}\n\nIf you did not expect this email, please contact SORA Support.`
    : `Hello ${displayName},\n\nYour clinician profile on SORA Fertility has been verified. Use the secure one-time link below to set your password and configure your consultation availability:\n\n${actionLink}\n\nAfter setting your password, you can sign in anytime at /clinician/login.`;

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #242124;">
      <h2 style="color: #3C1628; margin: 0 0 12px 0;">${heading}</h2>
      <p style="line-height: 1.6; color: #5C5658;">
        ${
          isReset
            ? `Hello ${displayName}, a password reset was requested for your SORA Clinician Portal account.`
            : `Hello ${displayName}, your clinician profile on SORA Fertility is verified and your portal account is ready.`
        }
      </p>
      <p style="margin: 22px 0;">
        <a href="${actionLink}" style="display: inline-block; padding: 12px 20px; background: #B85D6F; color: #FFFFFF; text-decoration: none; border-radius: 8px; font-weight: 600;">
          ${isReset ? "Set New Password" : "Set Password & Activate Account"}
        </a>
      </p>
      <p style="font-size: 13px; color: #7D7678;">
        This link is single-use and expires automatically according to SORA security settings.
      </p>
    </div>
  `;

  return {
    subject: heading,
    text: bodyText,
    html,
  };
}

export async function listClinicianAccountStatuses({
  supabaseAdmin,
  query = "",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured.", accounts: [] };
  }

  const [profRes, accRes, catRes] = await Promise.all([
    supabaseAdmin
      .from("clinician_profiles")
      .select("id, display_name, designation, primary_category_id, verification_status, is_published")
      .order("display_name", { ascending: true }),
    supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, auth_user_id, private_email, account_status, invited_at, activated_at, last_login_at"),
    supabaseAdmin.from("professional_categories").select("id, name"),
  ]);

  const firstErr = profRes.error || accRes.error;
  if (firstErr) {
    if (isSchemaUnavailableError(firstErr)) {
      return {
        ok: false,
        status: 503,
        unavailable: true,
        message: "Phase 10 Care Network tables are not yet migrated.",
        accounts: [],
      };
    }
    return { ok: false, status: 500, message: "Unable to load clinician accounts.", accounts: [] };
  }

  const accMap = new Map((accRes.data || []).map((a) => [a.clinician_id, a]));
  const catMap = new Map((catRes.error ? [] : catRes.data || []).map((c) => [c.id, c.name]));
  const q = String(query || "").trim().toLowerCase();

  const accounts = (profRes.data || [])
    .map((p) => {
      const acc = accMap.get(p.id) || null;
      return {
        clinicianId: p.id,
        displayName: p.display_name,
        designation: p.designation,
        specialization: catMap.get(p.primary_category_id) || p.designation,
        verificationStatus: p.verification_status,
        isPublished: Boolean(p.is_published),
        accountStatus: acc ? acc.account_status : "not_created",
        hasAuthUser: Boolean(acc?.auth_user_id),
        maskedEmail: acc?.private_email ? maskEmail(acc.private_email) : "",
        invitedAt: acc?.invited_at || null,
        activatedAt: acc?.activated_at || null,
        lastLoginAt: acc?.last_login_at || null,
      };
    })
    .filter((item) => {
      if (!q) return true;
      return [item.displayName, item.specialization, item.accountStatus]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

  return { ok: true, status: 200, unavailable: false, accounts };
}

export async function provisionClinicianAccount({
  supabaseAdmin,
  clinicianId,
  privateEmail,
  redirectOrigin = "https://www.sorafertility.com",
  sendEmail = sendTransactionalEmail,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }

  const cleanId = String(clinicianId || "").trim();
  const cleanEmail = String(privateEmail || "").trim().toLowerCase();
  if (!cleanId || !isValidEmail(cleanEmail)) {
    return { ok: false, status: 400, message: "Valid clinician ID and private email address are required." };
  }

  const [{ data: profile, error: profErr }, { data: existingByClinician }, { data: existingByEmail }] =
    await Promise.all([
      supabaseAdmin
        .from("clinician_profiles")
        .select("id, display_name, verification_status")
        .eq("id", cleanId)
        .maybeSingle(),
      supabaseAdmin
        .from("clinician_accounts")
        .select("clinician_id, auth_user_id, private_email, account_status")
        .eq("clinician_id", cleanId)
        .maybeSingle(),
      supabaseAdmin
        .from("clinician_accounts")
        .select("clinician_id, auth_user_id, private_email, account_status")
        .eq("private_email", cleanEmail)
        .maybeSingle(),
    ]);

  if (profErr) {
    if (isSchemaUnavailableError(profErr)) {
      return { ok: false, status: 503, unavailable: true, message: "Phase 10 Care Network tables are not yet migrated." };
    }
    return { ok: false, status: 500, message: "Unable to verify clinician profile." };
  }
  if (!profile) {
    return { ok: false, status: 404, message: "Clinician profile not found." };
  }
  if (profile.verification_status !== "verified") {
    return {
      ok: false,
      status: 403,
      message: "Account provisioning is only allowed for genuinely verified clinicians.",
    };
  }
  if (existingByClinician && existingByClinician.account_status !== "revoked") {
    return {
      ok: false,
      status: 409,
      message: "This clinician already has an account record. Use Resend Invitation or Reset Password.",
    };
  }
  if (existingByEmail && existingByEmail.clinician_id !== cleanId) {
    return {
      ok: false,
      status: 409,
      message: "This email address is already linked to another clinician account.",
    };
  }

  const redirectTo = `${String(redirectOrigin).replace(/\/+$/, "")}/clinician/setup-password`;

  // Detect existing Supabase Auth user to prevent duplicate auth.users creation
  const existingAuthUser = await findAuthUserByEmail(supabaseAdmin, cleanEmail);
  let authUserId = existingAuthUser?.id || null;
  let linkType = existingAuthUser ? "recovery" : "invite";

  const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
    type: linkType,
    email: cleanEmail,
    options: { redirectTo },
  });

  if (linkErr || !linkData?.properties?.action_link) {
    return {
      ok: false,
      status: 502,
      message: linkErr?.message || "Unable to generate secure clinician onboarding link.",
    };
  }

  authUserId = authUserId || linkData.user?.id || null;
  if (!authUserId) {
    return { ok: false, status: 500, message: "Unable to resolve provisioned Auth user ID." };
  }

  const nowIso = new Date().toISOString();
  const accountPayload = {
    clinician_id: cleanId,
    auth_user_id: authUserId,
    private_email: cleanEmail,
    account_status: "pending",
    invited_at: nowIso,
  };

  let savedAccount;
  if (existingByClinician) {
    const { data: updated, error: updErr } = await supabaseAdmin
      .from("clinician_accounts")
      .update(accountPayload)
      .eq("clinician_id", cleanId)
      .select("clinician_id, auth_user_id, private_email, account_status, invited_at")
      .single();
    if (updErr) {
      return { ok: false, status: 500, message: updErr.message || "Unable to link clinician account." };
    }
    savedAccount = updated;
  } else {
    const { data: inserted, error: insErr } = await supabaseAdmin
      .from("clinician_accounts")
      .insert(accountPayload)
      .select("clinician_id, auth_user_id, private_email, account_status, invited_at")
      .single();
    if (insErr) {
      return { ok: false, status: 500, message: insErr.message || "Unable to save clinician account link." };
    }
    savedAccount = inserted;
  }

  const emailContent = buildClinicianSetupEmail({
    displayName: profile.display_name,
    actionLink: linkData.properties.action_link,
    isReset: false,
  });

  const mailResult = await sendEmail({
    to: cleanEmail,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  });

  await recordAccountAudit(supabaseAdmin, {
    entityId: cleanId,
    action: "clinician_account_provisioned",
    actorId,
    details: {
      clinician_id: cleanId,
      masked_email: maskEmail(cleanEmail),
      reused_auth_user: Boolean(existingAuthUser),
      email_delivered: Boolean(mailResult?.ok),
    },
  });

  return {
    ok: true,
    status: 201,
    emailDelivered: Boolean(mailResult?.ok),
    emailError: mailResult?.ok ? null : "Account linked, but invitation email delivery failed. Please retry via Resend Invitation.",
    account: {
      clinicianId: savedAccount.clinician_id,
      accountStatus: savedAccount.account_status,
      maskedEmail: maskEmail(savedAccount.private_email),
      invitedAt: savedAccount.invited_at,
    },
  };
}

export async function resendClinicianInvitation({
  supabaseAdmin,
  clinicianId,
  redirectOrigin = "https://www.sorafertility.com",
  sendEmail = sendTransactionalEmail,
  actorId = "superadmin",
  nowMs = Date.now(),
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(clinicianId || "").trim();
  const [{ data: profile }, { data: account }] = await Promise.all([
    supabaseAdmin.from("clinician_profiles").select("id, display_name, verification_status").eq("id", cleanId).maybeSingle(),
    supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, auth_user_id, private_email, account_status, invited_at")
      .eq("clinician_id", cleanId)
      .maybeSingle(),
  ]);

  if (!profile || !account) {
    return { ok: false, status: 404, message: "Clinician account not found." };
  }
  if (profile.verification_status !== "verified") {
    return { ok: false, status: 403, message: "Only verified clinicians can receive invitations." };
  }
  if (account.account_status === "suspended" || account.account_status === "revoked") {
    return { ok: false, status: 400, message: "Reactivate the suspended account before sending an invitation." };
  }

  if (account.invited_at) {
    const elapsed = nowMs - new Date(account.invited_at).getTime();
    if (elapsed >= 0 && elapsed < INVITE_RESEND_COOLDOWN_MS) {
      return { ok: false, status: 429, message: "Please wait 60 seconds before resending an invitation." };
    }
  }

  const redirectTo = `${String(redirectOrigin).replace(/\/+$/, "")}/clinician/setup-password`;
  const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
    type: "recovery",
    email: account.private_email,
    options: { redirectTo },
  });

  if (linkErr || !linkData?.properties?.action_link) {
    return { ok: false, status: 502, message: "Unable to generate invitation link." };
  }

  const nowIso = new Date(nowMs).toISOString();
  await supabaseAdmin
    .from("clinician_accounts")
    .update({ invited_at: nowIso })
    .eq("clinician_id", cleanId);

  const emailContent = buildClinicianSetupEmail({
    displayName: profile.display_name,
    actionLink: linkData.properties.action_link,
    isReset: false,
  });

  const mailResult = await sendEmail({
    to: account.private_email,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  });

  await recordAccountAudit(supabaseAdmin, {
    entityId: cleanId,
    action: "clinician_invitation_resent",
    actorId,
    details: { clinician_id: cleanId, email_delivered: Boolean(mailResult?.ok) },
  });

  if (!mailResult?.ok) {
    return {
      ok: false,
      status: 502,
      message: "Invitation email delivery failed. Please check email provider settings and retry.",
    };
  }

  return { ok: true, status: 200, emailDelivered: true, invitedAt: nowIso };
}

export async function initiateClinicianPasswordReset({
  supabaseAdmin,
  clinicianId,
  redirectOrigin = "https://www.sorafertility.com",
  sendEmail = sendTransactionalEmail,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(clinicianId || "").trim();
  const [{ data: profile }, { data: account }] = await Promise.all([
    supabaseAdmin.from("clinician_profiles").select("id, display_name, verification_status").eq("id", cleanId).maybeSingle(),
    supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, auth_user_id, private_email, account_status")
      .eq("clinician_id", cleanId)
      .maybeSingle(),
  ]);

  if (!profile || !account) {
    return { ok: false, status: 404, message: "Clinician account not found." };
  }
  if (profile.verification_status !== "verified" || account.account_status === "suspended") {
    return { ok: false, status: 403, message: "Cannot reset password for a suspended or unverified clinician." };
  }

  const redirectTo = `${String(redirectOrigin).replace(/\/+$/, "")}/clinician/setup-password`;
  const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
    type: "recovery",
    email: account.private_email,
    options: { redirectTo },
  });

  if (linkErr || !linkData?.properties?.action_link) {
    return { ok: false, status: 502, message: "Unable to generate password reset link." };
  }

  const emailContent = buildClinicianSetupEmail({
    displayName: profile.display_name,
    actionLink: linkData.properties.action_link,
    isReset: true,
  });

  const mailResult = await sendEmail({
    to: account.private_email,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  });

  await recordAccountAudit(supabaseAdmin, {
    entityId: cleanId,
    action: "clinician_password_reset_initiated",
    actorId,
    details: { clinician_id: cleanId, email_delivered: Boolean(mailResult?.ok) },
  });

  if (!mailResult?.ok) {
    return { ok: false, status: 502, message: "Password reset email delivery failed." };
  }

  return { ok: true, status: 200, emailDelivered: true };
}

export async function updateClinicianAccountStatus({
  supabaseAdmin,
  clinicianId,
  action,
  actorId = "superadmin",
}) {
  if (!supabaseAdmin) {
    return { ok: false, status: 503, message: "Database client is not configured." };
  }
  const cleanId = String(clinicianId || "").trim();
  const cleanAction = String(action || "").trim().toLowerCase();
  if (!cleanId || !["suspend", "reactivate"].includes(cleanAction)) {
    return { ok: false, status: 400, message: "Valid clinician ID and action ('suspend' | 'reactivate') are required." };
  }

  const [{ data: profile }, { data: account }] = await Promise.all([
    supabaseAdmin.from("clinician_profiles").select("id, verification_status").eq("id", cleanId).maybeSingle(),
    supabaseAdmin
      .from("clinician_accounts")
      .select("clinician_id, auth_user_id, account_status, activated_at")
      .eq("clinician_id", cleanId)
      .maybeSingle(),
  ]);

  if (!profile || !account) {
    return { ok: false, status: 404, message: "Clinician account not found." };
  }

  if (cleanAction === "reactivate") {
    if (profile.verification_status !== "verified") {
      return { ok: false, status: 403, message: "Cannot reactivate account while clinician profile is unverified." };
    }
    if (!account.auth_user_id) {
      return { ok: false, status: 400, message: "Cannot reactivate account without a linked Auth user." };
    }
  }

  const nextStatus = cleanAction === "suspend" ? "suspended" : "active";
  const updates = { account_status: nextStatus };
  if (cleanAction === "reactivate" && !account.activated_at) {
    updates.activated_at = new Date().toISOString();
  }

  const { data: updated, error: updErr } = await supabaseAdmin
    .from("clinician_accounts")
    .update(updates)
    .eq("clinician_id", cleanId)
    .select("clinician_id, account_status, activated_at")
    .single();

  if (updErr) {
    return { ok: false, status: 500, message: "Unable to update clinician account status." };
  }

  if (cleanAction === "suspend" && account.auth_user_id && supabaseAdmin.auth?.admin?.signOut) {
    try {
      await supabaseAdmin.auth.admin.signOut(account.auth_user_id, "global");
    } catch (err) {
      console.warn("Clinician global signOut warning:", err?.message || err);
    }
  }

  await recordAccountAudit(supabaseAdmin, {
    entityId: cleanId,
    action: cleanAction === "suspend" ? "clinician_account_suspended" : "clinician_account_reactivated",
    actorId,
    details: { clinician_id: cleanId, account_status: nextStatus },
  });

  return { ok: true, status: 200, account: updated };
}
