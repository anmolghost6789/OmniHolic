import { NextResponse } from "next/server";
import { listCategories } from "@/lib/services/catalogue";

export async function GET() {
  return NextResponse.json({ categories: listCategories(false) });
}
