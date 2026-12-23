import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCustomerSession, setCustomerSessionCookie, writeAuditLog } from "@/lib/auth";
import { runInTransaction } from "@/lib/db/sqlite";
import { getSiteUrl } from "@/lib/env";
import { customerDestination, googleCustomer } from "@/lib/google-customer";

const callback = new URL("/api/auth/google", getSiteUrl());
const client_id = process.env.GOOGLE_CLIENT_ID;
const client_secret = process.env.GOOGLE_CLIENT_SECRET;
const cookie = "omniholic_google_flow";
const options = { httpOnly:true, sameSite:"lax" as const, secure:callback.protocol === "https:", path:callback.pathname };
const random = () => randomBytes(32).toString("base64url");

function failure(reason = "failed", next = "/account") {
  const url = new URL("/account/login", callback);
  url.searchParams.set("google", reason);
  url.searchParams.set("next", customerDestination(next));
  return NextResponse.redirect(url, 303);
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== callback.origin) return new Response("Invalid site origin", {status:403});
  const form = await req.formData();
  const next = customerDestination(form.get("next"));
  if (!client_id || !client_secret) return failure("unconfigured", next);
  const link = form.get("link") === "yes";
  const userId = link ? (await getCustomerSession())?.userId : undefined;
  if (link && !userId) return failure();
  const state = random();
  const verifier = random();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id, redirect_uri: callback.href, response_type:"code", scope:"openid email profile",
    prompt:"select_account", state, code_challenge_method:"S256",
    code_challenge:createHash("sha256").update(verifier).digest("base64url"),
  }).toString();
  const store = await cookies();
  store.set(cookie, JSON.stringify({state, verifier, next, userId}), {...options, maxAge:600});
  return NextResponse.redirect(url, 303);
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const store = await cookies();
  const raw = store.get(cookie)?.value;
  store.set(cookie, "", {...options, maxAge:0});
  if (!raw || !client_id || !client_secret) return failure();
  let next = "/account";
  try {
    const flow = JSON.parse(raw);
    if (!flow.state || flow.state !== params.get("state")) return failure();
    next = customerDestination(flow.next);
    const code = params.get("code");
    if (!code) return failure("cancelled", next);
    if (flow.userId && flow.userId !== (await getCustomerSession())?.userId) return failure();
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method:"POST", cache:"no-store", signal:AbortSignal.timeout(10000),
      body:new URLSearchParams({client_id, client_secret, code, redirect_uri:callback.href,
        grant_type:"authorization_code", code_verifier:flow.verifier}),
    });
    if (!token.ok) return failure("failed", next);
    const {access_token} = await token.json();
    if (!access_token) return failure("failed", next);
    const profile = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers:{Authorization:"Bearer " + access_token}, cache:"no-store", signal:AbortSignal.timeout(10000),
    });
    if (!profile.ok) return failure("failed", next);
    const info = await profile.json();
    const id = runInTransaction(db => googleCustomer(db, info, flow.userId));
    if (!id) return failure("link", next);
    writeAuditLog({actorUserId:id, actorRole:"customer", action:flow.userId ? "customer.google.link" : "customer.google.login",
      entityType:"user", entityId:id});
    await setCustomerSessionCookie(id);
    return NextResponse.redirect(new URL(next, callback), 303);
  } catch {
    return failure("failed", next);
  }
}
