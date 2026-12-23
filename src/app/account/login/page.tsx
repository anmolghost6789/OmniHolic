"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { OmniholicLogo } from "@/components/omniholic-logo";
import { Card, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useStore } from "@/components/providers";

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
  const [error, setError] = useState("");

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
    <div className="flex min-h-screen items-center justify-center bg-subtle px-4 py-12">
      <Card className="w-full max-w-md p-8">
        <Link href="/" className="mb-6 inline-flex">
          <OmniholicLogo size="md" />
        </Link>

        <h1 className="font-display text-2xl font-bold tracking-tight text-fg">
          {mode === "login" ? "Customer Sign In" : "Create Customer Account"}
        </h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Access orders, encrypted digital deliveries, invoices, API keys, and support tickets.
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

          {error && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-xs text-danger">
              {error}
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
