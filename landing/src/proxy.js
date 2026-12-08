import { NextResponse } from "next/server";
import { CLINIC_SESSION_COOKIE, verifyClinicSessionToken } from "./lib/clinic-session";
import {
  SUPERADMIN_COOKIE_NAME,
  verifySuperadminCookieToken,
} from "./lib/superadmin-session-token";

const PUBLIC_CLINIC_PATHS = new Set([
  "/clinic/login",
  "/clinic/register",
  "/clinic/forgot-password",
  "/clinic/reset-password",
]);

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/my-journey")) {
    const hasAccess = Boolean(request.cookies.get("sora_consumer_at")?.value);
    const hasRefresh = Boolean(request.cookies.get("sora_consumer_rt")?.value);

    if (!hasAccess && !hasRefresh) {
      const loginUrl = new URL("/my-account/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/clinic") && !PUBLIC_CLINIC_PATHS.has(pathname)) {
    const clinicToken = request.cookies.get(CLINIC_SESSION_COOKIE)?.value;
    const session = await verifyClinicSessionToken(clinicToken);
    if (!session) {
      const response = NextResponse.redirect(new URL("/clinic/login", request.url));
      if (clinicToken) {
        response.cookies.delete(CLINIC_SESSION_COOKIE);
      }
      return response;
    }
  }

  if (pathname.startsWith("/superadmin")) {
    const superadminToken = request.cookies.get(SUPERADMIN_COOKIE_NAME)?.value;
    const isValidAdmin = await verifySuperadminCookieToken(superadminToken);

    if (pathname === "/superadmin/login") {
      if (isValidAdmin) {
        return NextResponse.redirect(new URL("/superadmin", request.url));
      }
      return NextResponse.next();
    }

    if (!isValidAdmin) {
      const loginUrl = new URL("/superadmin/login", request.url);
      if (pathname !== "/superadmin") {
        loginUrl.searchParams.set("next", pathname);
      }
      const response = NextResponse.redirect(loginUrl);
      if (superadminToken) {
        response.cookies.delete(SUPERADMIN_COOKIE_NAME);
      }
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/my-journey/:path*", "/clinic/:path*", "/superadmin/:path*"],
};
