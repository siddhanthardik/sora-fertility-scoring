import { NextResponse } from "next/server";
import {
  createConsumerAuthedClient,
  getSupabaseAnonClient,
  isValidEmail,
  setConsumerSessionCookies,
} from "@/lib/consumer-auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid request payload." }, { status: 400 });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidEmail(email) || !password) {
      return NextResponse.json(
        { success: false, message: "Email and password are required." },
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

    const { data, error } = await anonClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.session?.access_token) {
      return NextResponse.json(
        { success: false, message: "Invalid email or password." },
        { status: 401 }
      );
    }

    const authed = createConsumerAuthedClient(data.session.access_token);
    if (authed && data.user?.id) {
      await authed.from("consumer_profiles").upsert(
        [
          {
            user_id: data.user.id,
            display_name: data.user.user_metadata?.display_name || null,
          },
        ],
        { onConflict: "user_id", ignoreDuplicates: true }
      );
    }

    const response = NextResponse.json({
      success: true,
      user: { id: data.user.id, email: data.user.email },
    });
    setConsumerSessionCookies(response, data.session);
    return response;
  } catch (error) {
    console.error("Consumer login error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
