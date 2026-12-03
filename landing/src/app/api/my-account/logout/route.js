import { NextResponse } from "next/server";
import { clearConsumerSessionCookies } from "@/lib/consumer-auth";

export async function POST() {
  const response = NextResponse.json({ success: true });
  clearConsumerSessionCookies(response);
  return response;
}
