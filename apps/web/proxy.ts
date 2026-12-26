import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * 1. Public forms host (e.g. formline.to): /<slug> is rewritten to /f/<slug>;
 *    nothing else of the app is reachable on that host.
 * 2. App host: optimistic redirect to /login when there is no session cookie.
 *    Real authorization happens in every page, action and route handler.
 */
const PUBLIC_PATHS = ["/home", "/terms", "/privacy", "/refunds", "/acceptable-use", "/dpa", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/invite/", "/f/", "/api/", "/_next/", "/_formline/", "/embed.js"];
/** Public forms may be embedded anywhere; everything else refuses to be framed (clickjacking). */
const FRAMEABLE_PATHS = ["/f/", "/_formline/", "/embed.js", "/api/public/"];

function withFrameProtection(response: NextResponse, pathname: string): NextResponse {
  if (!FRAMEABLE_PATHS.some((p) => pathname.startsWith(p))) {
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  }
  return response;
}

export function proxy(request: NextRequest) {
  const host = request.headers.get("host");
  const formsHost = process.env.PUBLIC_FORMS_HOST;
  const { pathname } = request.nextUrl;

  if (formsHost && host === formsHost) {
    if (pathname.startsWith("/api/public/") || pathname.startsWith("/_next/") || pathname.startsWith("/_formline/") || pathname === "/embed.js" || pathname === "/favicon.ico") {
      return NextResponse.next();
    }
    const slug = pathname.split("/").filter(Boolean)[0];
    const url = request.nextUrl.clone();
    url.pathname = slug ? `/f/${slug}` : "/f/_";
    return NextResponse.rewrite(url);
  }

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return withFrameProtection(NextResponse.next(), pathname);
  // Visitors without a session see the landing page at the root; members see their forms.
  if (pathname === "/" && !getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    return withFrameProtection(NextResponse.rewrite(url), pathname);
  }
  if (!getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return withFrameProtection(NextResponse.next(), pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|jpeg|webp|ico|woff2)$).*)"],
};
