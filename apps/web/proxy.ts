import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * 1. Public forms host (e.g. formline.to): /<slug> is rewritten to /f/<slug>;
 *    nothing else of the app is reachable on that host.
 * 2. App host: optimistic redirect to /login when there is no session cookie.
 *    Real authorization happens in every page, action and route handler.
 */
const PUBLIC_PATHS = ["/login", "/invite/", "/f/", "/api/", "/_next/"];

export function proxy(request: NextRequest) {
  const host = request.headers.get("host");
  const formsHost = process.env.PUBLIC_FORMS_HOST;
  const { pathname } = request.nextUrl;

  if (formsHost && host === formsHost) {
    if (pathname.startsWith("/api/public/") || pathname.startsWith("/_next/") || pathname === "/favicon.ico") {
      return NextResponse.next();
    }
    const slug = pathname.split("/").filter(Boolean)[0];
    const url = request.nextUrl.clone();
    url.pathname = slug ? `/f/${slug}` : "/f/_";
    return NextResponse.rewrite(url);
  }

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|jpeg|webp|ico|woff2)$).*)"],
};
