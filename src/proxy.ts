import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_API_ROUTES = new Set([
  "/api/auth/login",
  "/api/auth/signup",
]);

export function proxy(req: NextRequest) {
  if (!req.nextUrl.pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  if (PUBLIC_API_ROUTES.has(req.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get("pm_auth_token")?.value;
  if (!token) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
