import { NextResponse } from "next/server.js";
import {
  createConsumerAuthedClient,
  getConsumerSession,
  setConsumerSessionCookies,
} from "../consumer-auth.js";

export async function requireConsumerContext() {
  const { user, accessToken, refreshedSession } = await getConsumerSession();
  if (!user || !accessToken) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const client = createConsumerAuthedClient(accessToken);
  if (!client) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Database service unavailable." },
        { status: 503 }
      ),
    };
  }

  const applyCookies = (res) => {
    if (refreshedSession) {
      setConsumerSessionCookies(res, refreshedSession);
    }
    return res;
  };

  return { ok: true, user, client, applyCookies };
}
