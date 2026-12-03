import { NextResponse } from "next/server";
import { getSupabaseAnonClient, isValidEmail } from "@/lib/consumer-auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const anonClient = getSupabaseAnonClient();
    if (!anonClient) {
      return NextResponse.json(
        { success: false, message: "Authentication service is not configured." },
        { status: 503 }
      );
    }

    const host = request.headers.get("host") || "sorafertility.com";
    const proto = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
    const redirectTo = `${proto}://${host}/my-account/reset-password`;

    await anonClient.auth.resetPasswordForEmail(email, { redirectTo });

    // Non-enumerating response
    return NextResponse.json({
      success: true,
      message:
        "If an account exists for that email address, a password reset link has been sent.",
    });
  } catch (error) {
    console.error("Consumer forgot-password error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
