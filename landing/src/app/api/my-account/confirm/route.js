import { NextResponse } from "next/server";
import {
  confirmConsumerAuth,
  getSupabaseAnonClient,
  setConsumerSessionCookies,
} from "@/lib/consumer-auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid confirmation payload." },
        { status: 400 }
      );
    }

    const anonClient = getSupabaseAnonClient();
    const result = await confirmConsumerAuth(body, { anonClient });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status }
      );
    }

    const response = NextResponse.json({
      success: true,
      authenticated: true,
      redirectTo: result.redirectTo,
      user: result.user,
    });
    setConsumerSessionCookies(response, result.session);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to complete email confirmation." },
      { status: 500 }
    );
  }
}
