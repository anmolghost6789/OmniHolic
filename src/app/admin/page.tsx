import React from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const admin = await getAdminSession();
  if (!admin || !admin.isAdmin || (admin.mfaEnabled && !admin.mfaVerified)) {
    redirect("/admin/login");
  }

  return (
    <AdminShell
      admin={{
        email: admin.email,
        fullName: admin.fullName,
        role: admin.adminRole || "admin",
        mfaEnabled: admin.mfaEnabled,
      }}
    />
  );
}
