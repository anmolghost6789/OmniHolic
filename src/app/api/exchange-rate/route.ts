import { NextResponse } from "next/server";
import { getUsdToInrRate } from "@/lib/services/exchange-rate";

export async function GET() {
  return NextResponse.json(getUsdToInrRate());
}
