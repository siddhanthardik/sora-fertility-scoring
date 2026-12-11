/**
 * Server-side Google OAuth 2.0 & Service Account authentication for
 * Google Search Console API and Google Analytics Data API (GA4).
 *
 * Security guarantees:
 * - Server-side only; throws if imported in a browser context.
 * - Requests minimum read-only scopes (webmasters.readonly, analytics.readonly).
 * - Never returns refresh tokens, client secrets, or private keys in status payloads.
 * - Uses HMAC-signed state tokens for OAuth CSRF protection.
 */

import crypto from "crypto";

function assertServerSide() {
  if (typeof window !== "undefined") {
    throw new Error("google-auth must only be used on the server.");
  }
}

export const GOOGLE_OAUTH_SCOPES = [
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
];

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function getStateSecret(env = process.env) {
  return (
    env.GOOGLE_OAUTH_STATE_SECRET ||
    env.SORA_SUPERADMIN_SESSION_SECRET ||
    ""
  );
}

function getEncryptionKey(env = process.env) {
  const raw =
    env.GOOGLE_OAUTH_TOKEN_SECRET ||
    env.GOOGLE_OAUTH_STATE_SECRET ||
    env.SORA_SUPERADMIN_SESSION_SECRET ||
    "";
  if (!raw) return null;
  return crypto.createHash("sha256").update(raw).digest();
}

/**
 * Encrypt sensitive credential strings at rest using AES-256-GCM.
 */
export function encryptGoogleSecret(plaintext, env = process.env) {
  assertServerSide();
  const key = getEncryptionKey(env);
  if (!key) {
    throw new Error("Missing encryption secret (GOOGLE_OAUTH_TOKEN_SECRET or SORA_SUPERADMIN_SESSION_SECRET).");
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptGoogleSecret(ciphertext, env = process.env) {
  assertServerSide();
  if (!ciphertext || typeof ciphertext !== "string") return null;
  const key = getEncryptionKey(env);
  if (!key) return null;
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const data = Buffer.from(parts[3], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export async function saveGoogleRefreshToken({
  refreshToken,
  scope = "",
  supabase,
  env = process.env,
} = {}) {
  assertServerSide();
  if (!refreshToken || !supabase) {
    return { ok: false, message: "Refresh token and server Supabase client are required." };
  }
  const encrypted = encryptGoogleSecret(refreshToken, env);
  const scopes = typeof scope === "string"
    ? scope.split(/\s+/).filter(Boolean)
    : Array.isArray(scope)
      ? scope
      : GOOGLE_OAUTH_SCOPES;

  const { error } = await supabase.from("seo_google_credentials").upsert(
    {
      id: "default",
      provider: "google",
      auth_mode: "oauth2",
      encrypted_refresh_token: encrypted,
      scopes,
      status: "connected",
      last_error: null,
      connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  if (error) {
    return { ok: false, message: sanitizeGoogleError(error) };
  }
  return { ok: true };
}

export async function loadStoredGoogleCredential({ supabase, env = process.env } = {}) {
  assertServerSide();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from("seo_google_credentials")
      .select("id, auth_mode, encrypted_refresh_token, scopes, status, last_error, connected_at, updated_at")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) return null;

    const refreshToken =
      data.status === "connected"
        ? decryptGoogleSecret(data.encrypted_refresh_token, env)
        : null;

    return {
      status: data.status || "disconnected",
      authMode: data.auth_mode || "oauth2",
      hasRefreshToken: Boolean(refreshToken),
      refreshToken,
      scopes: Array.isArray(data.scopes) ? data.scopes : [],
      lastError: data.last_error || null,
      connectedAt: data.connected_at || null,
      updatedAt: data.updated_at || null,
    };
  } catch {
    return null;
  }
}

export async function markGoogleCredentialStatus({ status, lastError = null, supabase } = {}) {
  assertServerSide();
  if (!supabase) return;
  try {
    await supabase
      .from("seo_google_credentials")
      .update({
        status,
        last_error: lastError ? sanitizeGoogleError(lastError).slice(0, 300) : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", "default");
  } catch {
    // Non-blocking status update
  }
}

export async function disconnectGoogleCredential({ supabase } = {}) {
  assertServerSide();
  if (!supabase) {
    return { ok: false, message: "Supabase not configured." };
  }
  const { error } = await supabase
    .from("seo_google_credentials")
    .delete()
    .eq("id", "default");
  if (error) {
    return { ok: false, message: sanitizeGoogleError(error) };
  }
  return { ok: true };
}

export async function getGoogleConnectionStatusAsync({
  env = process.env,
  supabase = null,
  globalSettings = null,
} = {}) {
  assertServerSide();
  const base = getGoogleConnectionStatus(env);
  const stored = supabase ? await loadStoredGoogleCredential({ supabase, env }) : null;

  const gscSiteUrl =
    globalSettings?.gsc_site_url ||
    env.GOOGLE_SEARCH_CONSOLE_SITE_URL ||
    base.gscExpectedProperty;
  const ga4PropertyId =
    globalSettings?.ga4_property_id ||
    env.GA4_PROPERTY_ID ||
    "";

  const hasOAuthClient = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const storedConnected = Boolean(hasOAuthClient && stored?.status === "connected" && stored?.hasRefreshToken);
  const authMode = base.serviceAccountConfigured
    ? "service_account"
    : base.oauthAuthorized || storedConnected
      ? "oauth2"
      : "disconnected";

  const credentialState =
    authMode !== "disconnected"
      ? "connected"
      : stored?.status === "revoked" || stored?.status === "expired"
        ? stored.status
        : "disconnected";

  return {
    ...base,
    connected: authMode !== "disconnected",
    authMode,
    credentialState,
    credentialLastError: stored?.lastError || null,
    connectedAt: stored?.connectedAt || null,
    storedInDatabase: Boolean(stored?.hasRefreshToken),
    oauthAuthorized: base.oauthAuthorized || storedConnected,
    gscConfigured: authMode !== "disconnected",
    gscExpectedProperty: gscSiteUrl,
    ga4Configured: authMode !== "disconnected" && Boolean(ga4PropertyId),
    ga4PropertyConfigured: Boolean(ga4PropertyId),
    ga4PropertyId,
    missingEnvVars: [
      ...(authMode === "disconnected" && !hasOAuthClient ? ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] : []),
      ...(authMode === "disconnected" && hasOAuthClient && !env.GOOGLE_REDIRECT_URI ? ["GOOGLE_REDIRECT_URI"] : []),
      ...(!ga4PropertyId ? ["GA4_PROPERTY_ID"] : []),
    ],
  };
}

/**
 * Inspect Google credential configuration without exposing any secret values.
 */
export function getGoogleConnectionStatus(env = process.env) {
  assertServerSide();

  const hasOAuthClient = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const hasOAuthRedirect = Boolean(env.GOOGLE_REDIRECT_URI);
  const hasOAuthRefreshToken = Boolean(env.GOOGLE_OAUTH_REFRESH_TOKEN);

  let hasServiceAccount = false;
  let serviceAccountError = null;
  if (env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
      hasServiceAccount = Boolean(parsed?.client_email && parsed?.private_key);
      if (!hasServiceAccount) {
        serviceAccountError = "GOOGLE_SERVICE_ACCOUNT_JSON missing client_email or private_key.";
      }
    } catch {
      serviceAccountError = "GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.";
    }
  }

  const gscSiteUrl = env.GOOGLE_SEARCH_CONSOLE_SITE_URL || "https://www.sorafertility.com/";
  const ga4PropertyId = env.GA4_PROPERTY_ID || "";

  const authMode = hasServiceAccount
    ? "service_account"
    : hasOAuthClient && hasOAuthRefreshToken
      ? "oauth2"
      : "disconnected";

  return {
    connected: authMode !== "disconnected",
    authMode,
    oauthConfigured: hasOAuthClient && hasOAuthRedirect,
    oauthAuthorized: hasOAuthClient && hasOAuthRefreshToken,
    serviceAccountConfigured: hasServiceAccount,
    serviceAccountError,
    gscConfigured: authMode !== "disconnected",
    gscExpectedProperty: gscSiteUrl,
    ga4Configured: authMode !== "disconnected" && Boolean(ga4PropertyId),
    ga4PropertyConfigured: Boolean(ga4PropertyId),
    scopes: GOOGLE_OAUTH_SCOPES,
    missingEnvVars: [
      ...(authMode === "disconnected" && !hasOAuthClient ? ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] : []),
      ...(authMode === "disconnected" && hasOAuthClient && !hasOAuthRedirect ? ["GOOGLE_REDIRECT_URI"] : []),
      ...(authMode === "disconnected" && hasOAuthClient && !hasOAuthRefreshToken ? ["GOOGLE_OAUTH_REFRESH_TOKEN"] : []),
      ...(!ga4PropertyId ? ["GA4_PROPERTY_ID"] : []),
    ],
  };
}

const consumedOAuthNonces = new Map();

function pruneConsumedNonces(nowSec) {
  for (const [nonce, exp] of consumedOAuthNonces.entries()) {
    if (exp < nowSec) consumedOAuthNonces.delete(nonce);
  }
}

export function getSessionBindingHash(sessionToken) {
  if (!sessionToken || typeof sessionToken !== "string") return "";
  return crypto.createHash("sha256").update(sessionToken).digest("hex").slice(0, 32);
}

/**
 * Create an HMAC-signed OAuth state token bound to the Superadmin session.
 */
export function createOAuthStateToken({ env = process.env, ttlSeconds = 600, sessionToken = "" } = {}) {
  assertServerSide();
  const secret = getStateSecret(env);
  if (!secret) {
    throw new Error("Missing state signing secret (GOOGLE_OAUTH_STATE_SECRET or SORA_SUPERADMIN_SESSION_SECRET).");
  }
  const payload = {
    nonce: crypto.randomBytes(16).toString("hex"),
    sid: getSessionBindingHash(sessionToken),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = base64UrlEncode(crypto.createHmac("sha256", secret).update(encoded).digest());
  return `${encoded}.${sig}`;
}

/**
 * Verify an HMAC-signed OAuth state token, enforcing session binding, expiry, and one-time nonce use.
 */
export function verifyOAuthStateToken(
  token,
  expectedToken,
  { env = process.env, sessionToken = "", consumeNonce = true } = {}
) {
  assertServerSide();
  if (!token || !expectedToken || typeof token !== "string" || typeof expectedToken !== "string") {
    return { valid: false, reason: "Missing OAuth state token." };
  }

  const secret = getStateSecret(env);
  if (!secret) {
    return { valid: false, reason: "Missing state signing secret." };
  }

  const tokenBuf = Buffer.from(token);
  const expectedBuf = Buffer.from(expectedToken);
  if (tokenBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(tokenBuf, expectedBuf)) {
    return { valid: false, reason: "OAuth state mismatch." };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "Malformed OAuth state." };
  }

  const [encoded, sig] = parts;
  const expectedSig = base64UrlEncode(crypto.createHmac("sha256", secret).update(encoded).digest());
  const sigBuf = Buffer.from(sig);
  const expSigBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expSigBuf.length || !crypto.timingSafeEqual(sigBuf, expSigBuf)) {
    return { valid: false, reason: "Invalid OAuth state signature." };
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!decoded.exp || decoded.exp < nowSec) {
      return { valid: false, reason: "OAuth state expired." };
    }

    const expectedSid = getSessionBindingHash(sessionToken);
    if ((decoded.sid || expectedSid) && decoded.sid !== expectedSid) {
      return { valid: false, reason: "OAuth state does not match active Superadmin session." };
    }

    if (!decoded.nonce) {
      return { valid: false, reason: "OAuth state missing nonce." };
    }

    pruneConsumedNonces(nowSec);
    if (consumedOAuthNonces.has(decoded.nonce)) {
      return { valid: false, reason: "OAuth state nonce already consumed." };
    }

    if (consumeNonce) {
      consumedOAuthNonces.set(decoded.nonce, decoded.exp);
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "Corrupted OAuth state payload." };
  }
}

/**
 * Build Google OAuth 2.0 authorization URL with minimum read-only scopes.
 */
export function buildGoogleOAuthUrl({ env = process.env, state } = {}) {
  assertServerSide();
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_REDIRECT_URI) {
    throw new Error("Google OAuth client configuration missing (GOOGLE_CLIENT_ID / GOOGLE_REDIRECT_URI).");
  }
  if (!state) {
    throw new Error("OAuth state token is required.");
  }

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: GOOGLE_OAUTH_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });

  return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
}

/**
 * Exchange an OAuth authorization code for tokens (server-side only).
 */
export async function exchangeOAuthCodeForTokens({ code, env = process.env, fetchImpl = fetch } = {}) {
  assertServerSide();
  if (!code) {
    throw new Error("Authorization code is required.");
  }
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_REDIRECT_URI) {
    throw new Error("Google OAuth client credentials are not configured.");
  }

  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    grant_type: "authorization_code",
  });

  const res = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `Google OAuth token exchange failed (${res.status}).`);
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || null,
    expiresIn: data.expires_in || 3600,
    scope: data.scope || "",
    tokenType: data.token_type || "Bearer",
  };
}

/**
 * Obtain a short-lived Google API access token using either Service Account JWT
 * or OAuth 2.0 refresh token. Never returns or logs secrets.
 */
export async function getGoogleAccessToken({
  env = process.env,
  fetchImpl = fetch,
  scopes = GOOGLE_OAUTH_SCOPES,
  supabase = null,
} = {}) {
  assertServerSide();

  if (env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    let sa;
    try {
      sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
    } catch {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is invalid JSON.");
    }
    if (!sa?.client_email || !sa?.private_key) {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON must contain client_email and private_key.");
    }

    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claimSet = base64UrlEncode(
      JSON.stringify({
        iss: sa.client_email,
        scope: scopes.join(" "),
        aud: GOOGLE_TOKEN_ENDPOINT,
        iat: now,
        exp: now + 3600,
      })
    );
    const unsignedJwt = `${header}.${claimSet}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsignedJwt);
    const signature = base64UrlEncode(signer.sign(sa.private_key));
    const assertion = `${unsignedJwt}.${signature}`;

    const res = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }).toString(),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || `Service account token request failed (${res.status}).`);
    }
    return { accessToken: data.access_token, authMode: "service_account" };
  }

  let refreshToken = env.GOOGLE_OAUTH_REFRESH_TOKEN || null;
  let fromDatabase = false;
  if (!refreshToken && supabase) {
    const stored = await loadStoredGoogleCredential({ supabase, env });
    if (stored?.status === "revoked" || stored?.status === "expired") {
      throw new Error(`Google OAuth credential is ${stored.status}. Please reconnect in SEO Settings.`);
    }
    if (stored?.hasRefreshToken) {
      refreshToken = stored.refreshToken;
      fromDatabase = true;
    }
  }

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && refreshToken) {
    const res = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      const errCode = String(data.error || "").toLowerCase();
      const errMsg = data.error_description || data.error || `OAuth refresh token request failed (${res.status}).`;
      if (fromDatabase && supabase && (errCode === "invalid_grant" || res.status === 400 || res.status === 401)) {
        const nextStatus = errCode === "invalid_grant" ? "revoked" : "expired";
        await markGoogleCredentialStatus({ status: nextStatus, lastError: errMsg, supabase });
      }
      throw new Error(sanitizeGoogleError(errMsg));
    }
    return { accessToken: data.access_token, authMode: "oauth2" };
  }

  throw new Error("Google credentials are not configured.");
}

/**
 * Redact sensitive fields if any error or status object is serialized.
 */
export function sanitizeGoogleError(error) {
  const raw = error instanceof Error ? error.message : String(error || "Unknown Google API error");
  return raw
    .replace(/ya29\.[A-Za-z0-9._-]+/g, "[REDACTED_TOKEN]")
    .replace(/1\/\/[A-Za-z0-9._-]+/g, "[REDACTED_REFRESH_TOKEN]")
    .replace(/client_secret=[^&\s]+/gi, "client_secret=[REDACTED]")
    .replace(/-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g, "[REDACTED_PRIVATE_KEY]");
}
