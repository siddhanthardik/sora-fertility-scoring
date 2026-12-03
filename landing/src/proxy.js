import { NextResponse } from "next/server";

export function proxy(request) {
  const hasAccess = Boolean(request.cookies.get("sora_consumer_at")?.value);
  const hasRefresh = Boolean(request.cookies.get("sora_consumer_rt")?.value);

  if (!hasAccess && !hasRefresh) {
    const loginUrl = new URL("/my-account/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/my-journey/:path*"],
};
