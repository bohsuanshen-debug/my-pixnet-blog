import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  const hostname = rawHost.split(":")[0].toLowerCase();

  // 若透過 www 子網域或 Vercel 預設網域存取，強制 301 永久轉址至正式主網域 bhmoviediary.com，避免 Google 重複收錄與 AdSense 網域混淆
  if (hostname === "www.bhmoviediary.com" || hostname.endsWith(".vercel.app")) {
    const url = request.nextUrl.clone();
    url.protocol = "https";
    url.host = "bhmoviediary.com";
    url.port = "";
    return NextResponse.redirect(url, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|apple-icon.png).*)",
  ],
};
