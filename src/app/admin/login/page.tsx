"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { OmniholicLogo } from "@/components/omniholic-logo";
import { Card, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaStep, setMfaStep] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, totpCode: mfaStep ? totpCode : undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.mfaRequired) setMfaStep(true);
        setError(data.error || "Sign-in denied.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="access-page flex min-h-screen items-center justify-center bg-subtle px-4 py-12">
      <Card className="access-card w-full max-w-md p-5 sm:p-9">
        <div className="mb-5">
          <OmniholicLogo size="md" />
          <div className="mt-1.5 text-[11px] text-fg-muted">Admin Console · RBAC &amp; TOTP MFA Protected</div>
        </div>

        <h1 className="font-display text-xl font-bold text-fg">Admin sign in</h1>
        <p className="mt-1 text-xs text-fg-muted">
          Separate from customer authentication. All admin actions are recorded in the audit log.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="adm-email" className="mb-1 block text-xs font-medium text-fg">Admin Email</label>
            <Input id="adm-email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="adm-pass" className="mb-1 block text-xs font-medium text-fg">Password</label>
            <Input id="adm-pass" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {mfaStep && (
            <div>
              <label htmlFor="adm-totp" className="mb-1 flex items-center gap-1 text-xs font-medium text-accent">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Authenticator 6-Digit Code
              </label>
              <Input
                id="adm-totp"
                autoFocus
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="font-mono tracking-widest"
              />
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Verifying…" : mfaStep ? "Verify MFA & Enter" : "Sign In to Admin"}
          </Button>
        </form>

        <div className="mt-5 border-t border-line pt-4 text-center text-xs text-fg-muted">
          Setup first admin via <code className="font-mono">npm run db:create-admin</code>.{" "}
          <Link href="/" className="underline hover:text-fg">Back to Store</Link>
        </div>
      </Card>
    </div>
  );
}
