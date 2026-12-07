import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { searchAuthUsersPaginated } from "../src/lib/membership/user-search.js";
import { verifyCronAuthorization } from "../src/lib/cron-auth.js";

const ROOT = process.cwd();

function readRoute(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("searchAuthUsersPaginated scans past 50 users, deduplicates, and filters by email", async () => {
  const page1 = Array.from({ length: 100 }, (_, i) => ({
    id: `user-${i}`,
    email: `member${i}@example.com`,
  }));
  const page2 = [
    // Duplicate user from page 1 to verify deduplication
    { id: "user-5", email: "member5@example.com" },
    { id: "user-101", email: "target.patient@example.com" },
    { id: "user-102", email: "other.target@example.com" },
  ];

  const calls = [];
  const authAdmin = {
    async listUsers({ page, perPage }) {
      calls.push({ page, perPage });
      if (page === 1) return { data: { users: page1 }, error: null };
      if (page === 2) return { data: { users: page2 }, error: null };
      return { data: { users: [] }, error: null };
    },
  };

  const result = await searchAuthUsersPaginated(authAdmin, {
    email: "target",
    pageSize: 100,
  });

  assert.equal(result.ok, true);
  assert.equal(result.pagesScanned, 2);
  assert.deepEqual(
    result.users.map((u) => u.id),
    ["user-101", "user-102"],
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { page: 1, perPage: 100 });
  assert.deepEqual(calls[1], { page: 2, perPage: 100 });
});

test("searchAuthUsersPaginated returns empty results without scanning when email is blank, and deduplicates matching users", async () => {
  const emptyResult = await searchAuthUsersPaginated(
    {
      async listUsers() {
        throw new Error("should not be called for blank email");
      },
    },
    { email: "   " },
  );
  assert.equal(emptyResult.ok, true);
  assert.deepEqual(emptyResult.users, []);
  assert.equal(emptyResult.pagesScanned, 0);

  const authAdmin = {
    async listUsers({ page }) {
      if (page === 1) {
        return {
          data: {
            users: [
              { id: "u-1", email: "a@example.com" },
              { id: "u-1", email: "a@example.com" },
              { id: "u-2", email: "b@example.com" },
            ],
          },
          error: null,
        };
      }
      return { data: { users: [] }, error: null };
    },
  };

  const result = await searchAuthUsersPaginated(authAdmin, {
    email: "@example.com",
    pageSize: 10,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.users.map((u) => u.id),
    ["u-1", "u-2"],
  );
});

test("searchAuthUsersPaginated returns 502 error if Supabase listUsers fails", async () => {
  const authAdmin = {
    async listUsers() {
      return { data: null, error: { message: "upstream auth failure" } };
    },
  };

  const result = await searchAuthUsersPaginated(authAdmin, { email: "test" });
  assert.equal(result.ok, false);
  assert.equal(result.status, 502);
  assert.equal(result.message, "upstream auth failure");
});

test("Superadmin settings route never writes .env.local and enforces auth + origin", () => {
  const src = readRoute("src/app/api/superadmin/settings/route.js");
  assert.doesNotMatch(src, /\.env\.local/);
  assert.doesNotMatch(src, /\bfs\b/);
  assert.doesNotMatch(src, /writeFileSync/);
  assert.match(src, /export async function GET/);
  assert.match(src, /export async function POST/);
  assert.match(src, /authorizeSuperadminRequest\(request\)/);
  assert.match(src, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
  assert.match(src, /newPassword/);
  assert.match(src, /deployment environment configuration/i);
});

test("Superadmin packages routes use authorizeSuperadminRequest for 401/403 status codes", () => {
  const listSrc = readRoute("src/app/api/superadmin/packages/route.js");
  const itemSrc = readRoute("src/app/api/superadmin/packages/[id]/route.js");

  assert.match(listSrc, /authorizeSuperadminRequest\(request\)/);
  assert.match(listSrc, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
  assert.match(itemSrc, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
  assert.doesNotMatch(itemSrc, /status:\s*401.*requireSuperadmin/s);
});

test("Cron authorization helper still fails closed without CRON_SECRET and accepts valid Bearer token", () => {
  const unconfigured = verifyCronAuthorization("Bearer anything", "");
  assert.equal(unconfigured.ok, false);
  assert.equal(unconfigured.status, 503);

  const wrong = verifyCronAuthorization("Bearer wrong", "expected-secret");
  assert.equal(wrong.ok, false);
  assert.equal(wrong.status, 401);

  const valid = verifyCronAuthorization("Bearer expected-secret", "expected-secret");
  assert.equal(valid.ok, true);
});
