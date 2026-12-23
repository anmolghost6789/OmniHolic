"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { OmniholicLogo } from "@/components/omniholic-logo";
import { Card, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";
import { siGoogle } from "simple-icons";

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextUrl = sp.get("next") || "/account";
  const { refreshUser, refreshCartCount, toast } = useStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [busy, setBusy] = useState(false);
  const messages: Record<string,string> = {
    unconfigured: "Google sign-in is not configured yet. Please use email and password.",
    cancelled: "Google sign-in was cancelled.",
    link: "Sign in with your password first, then link Google under Profile & Referral.",
    failed: "Google sign-in failed. Check your account and try again.",
  };
  const reason = sp.get("google") || "";
  const [error, setError] = useState(() => Object.hasOwn(messages, reason) ? messages[reason] : "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "login" ? { email, password } : { email, password, fullName, referralCode: referralCode || undefined }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      await refreshUser();
      await refreshCartCount();
      toast(mode === "login" ? "Signed in!" : "Account created!", "success");
      router.push(nextUrl.startsWith("/") ? nextUrl : "/account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="access-page flex min-h-screen items-center justify-center bg-subtle px-4 py-12">
      <Card className="access-card w-full max-w-md p-5 sm:p-9">
        <Link href="/" className="mb-6 inline-flex">
          <OmniholicLogo size="md" />
        </Link>

        <h1 className="font-display text-2xl font-bold tracking-tight text-fg">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Manage your orders, licenses and API keys in one place.
        </p>

        <div className="mt-5 grid grid-cols-2 rounded-lg border border-line bg-subtle p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(""); }}
            className={`rounded-md py-1.5 cursor-pointer ${mode === "login" ? "bg-surface text-fg shadow-xs" : "text-fg-muted"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode("register"); setError(""); }}
            className={`rounded-md py-1.5 cursor-pointer ${mode === "register" ? "bg-surface text-fg shadow-xs" : "text-fg-muted"}`}
          >
            Register
          </button>
        </div>

        <form action="/api/auth/google" method="post">
          <input type="hidden" name="next" value={nextUrl} />
          <Button type="submit" variant="outline" className="w-full" disabled={busy}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d={siGoogle.path} />
            </svg>
            Continue with Google
          </Button>
        </form>
        <div className="mt-5 flex items-center gap-3 text-xs text-fg-muted">
          <span className="h-px flex-1 bg-line" />or use email<span className="h-px flex-1 bg-line" />
        </div>
        {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg p-3 text-sm text-danger">{error}</p>}
        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === "register" && (
            <div>
              <label htmlFor="fullName" className="mb-1 block text-xs font-medium text-fg">Full Name</label>
              <Input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" />
            </div>
          )}
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium text-fg">Email Address</label>
            <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@domain.com" />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-fg">Password</label>
            <Input
              id="password"
              type="password"
              required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "Min 8 chars, include a number" : "••••••••"}
            />
          </div>
          {mode === "register" && (
            <div>
              <label htmlFor="ref" className="mb-1 block text-xs font-medium text-fg">Referral Code (Optional)</label>
              <Input id="ref" value={referralCode} onChange={(e) => setReferralCode(e.target.value)} placeholder="OMNXXXXXX" className="font-mono" />
            </div>
          )}


          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
          </Button>
        </form>

        <div className="mt-6 border-t border-line pt-4 text-center text-xs text-fg-muted">
          Store administrator?{" "}
          <Link href="/admin/login" className="font-medium text-fg underline underline-offset-4 hover:text-accent">
            Admin Console Login
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-subtle" />}>
      <LoginForm />
    </Suspense>
  );
}
