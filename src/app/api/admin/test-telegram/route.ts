import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { sendTelegramAdminAlert } from "@/lib/services/telegram";

export async function POST() {
  try {
    await requireAdmin("settings.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const result = await sendTelegramAdminAlert(
    "daily_summary",
    "Connectivity test from OMNIHOLIC admin console. No sensitive data included."
  );
  return NextResponse.json(result);
}
