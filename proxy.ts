import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function hasSession(request: NextRequest): boolean {
  return request.cookies.getAll().some((cookie) => {
    return (
      cookie.name === "authjs.session-token" ||
      cookie.name.startsWith("authjs.session-token.") ||
      cookie.name === "__Secure-authjs.session-token" ||
      cookie.name.startsWith("__Secure-authjs.session-token.")
    );
  });
}

/**
 * Routes a signed-out visitor may open. Everything else goes to sign-in.
 * The presentation form is public. Its submit (files included) is POST /api/present
 * only. A separate upload URL is not public, so files cannot be stored without
 * a request that passed validation.
 */
export function isPublicPath(pathname: string): boolean {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (path.startsWith("/api/auth") || path.startsWith("/api/digest") || path.startsWith("/api/agenda-request") || path.startsWith("/sign-in")) return true;
  return path === "/present" || path === "/present/thanks" || path === "/api/present";
}

/**
 * Sends signed-out visitors to the sign-in page.
 * The staff list, Role, and Active checks happen in the server layout,
 * not here, so a cookie alone never grants access.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }
  if (!hasSession(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|robots.txt|sw.js).*)"],
};
