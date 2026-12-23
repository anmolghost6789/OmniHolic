import { NextResponse } from "next/server";
import { isRazorpayConfigured, isTestPaymentSimulatorEnabled } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    razorpayConfigured: isRazorpayConfigured(),
    simulatorEnabled: isTestPaymentSimulatorEnabled(),
  });
}
