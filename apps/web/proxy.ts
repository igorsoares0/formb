import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { APP_CSP, appCspReportOnly } from "./lib/csp";

/**
 * 1. Public forms host (e.g. formline.to): /<slug> is rewritten to /f/<slug>;
 *    nothing else of the app is reachable on that host.
 * 2. App host: form pages move to the forms host, and an optimistic redirect to /login when there is no session cookie.
 *    Real authorization happens in every page, action and route handler.
 */
const PUBLIC_PATHS = ["/home", "/terms", "/privacy", "/refunds", "/acceptable-use", "/dpa", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/invite/", "/f/", "/api/", "/_next/", "/_formline/", "/embed.js"];
/** Public forms may be embedded anywhere; everything else refuses to be framed (clickjacking). */
const FRAMEABLE_PATHS = ["/f/", "/_formline/", "/embed.js", "/api/public/"];

function withPageProtection(response: NextResponse, pathname: string): NextResponse {
  if (!FRAMEABLE_PATHS.some((p) => pathname.startsWith(p))) {
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Content-Security-Policy", APP_CSP);
    // Development tools need eval, which would fill the console with reports.
    if (process.env.NODE_ENV === "production") response.headers.set("Content-Security-Policy-Report-Only", appCspReportOnly());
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

  // Forms hold other people's content, so with a host of their own they never run on the app's origin.
  if (formsHost && process.env.PUBLIC_FORMS_URL && pathname.startsWith("/f/")) {
    const slug = pathname.split("/").filter(Boolean)[1] ?? "";
    const url = new URL(process.env.PUBLIC_FORMS_URL);
    url.pathname = `/${slug}`;
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return withPageProtection(NextResponse.next(), pathname);
  // Visitors without a session see the landing page at the root; members see their forms.
  if (pathname === "/" && !getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    return withPageProtection(NextResponse.rewrite(url), pathname);
  }
  if (!getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return withPageProtection(NextResponse.next(), pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|jpeg|webp|ico|woff2)$).*)"],
};
