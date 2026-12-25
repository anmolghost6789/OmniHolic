import test from "node:test";
import assert from "node:assert/strict";
import { adminStore, remoteAdminSession } from "../src/lib/db/admin-store.ts";

test("Vercel admin auth fails closed without Supabase and checks the current MFA state", async () => {
  process.env.VERCEL = "1";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.throws(() => adminStore(), /configuration incomplete/);
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
  process.env.APP_SESSION_SECRET = "x".repeat(32);
  process.env.LICENSE_ENCRYPTION_KEY = "y".repeat(32);
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const params = new URL(String(url)).searchParams;
    assert.equal(params.get("id"), "eq.abc");
    assert.equal(params.get("is_active"), "eq.true");
    assert.equal(params.get("select")?.includes("password_hash"), false);
    return Response.json([{ id:"abc", role_name:"super_admin", mfa_enabled:true, permissions:[] }]);
  };
  try {
    assert.equal(await remoteAdminSession(adminStore()!, "abc", false), null);
    assert.equal((await remoteAdminSession(adminStore()!, "abc", true))?.adminRole, "super_admin");
  } finally {
    globalThis.fetch = original;
  }
});
