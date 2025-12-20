import { NextRequest, NextResponse } from "next/server";
import { crawlWebsite, embedAndUpsert } from "@/lib/rag";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const { siteId, baseUrl, maxPages } = await req.json();
    if (!siteId || !baseUrl) {
      return NextResponse.json({ error: "Missing siteId or baseUrl" }, { status: 400 });
    }

    // Basic SSRF protection: validate baseUrl before crawling
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(baseUrl);
    } catch {
      return NextResponse.json({ error: "Invalid baseUrl" }, { status: 400 });
    }

    const protocol = parsedUrl.protocol;
    if (protocol !== "http:" && protocol !== "https:") {
      return NextResponse.json({ error: "Unsupported URL protocol" }, { status: 400 });
    }

    const hostname = parsedUrl.hostname.toLowerCase();
    const isIp = /^[0-9.]+$/.test(hostname);
    const isLocalhost = hostname === "localhost";
    const isPrivateIp =
      isIp &&
      (hostname.startsWith("10.") ||
        hostname.startsWith("192.168.") ||
        hostname.startsWith("172.16.") ||
        hostname.startsWith("172.17.") ||
        hostname.startsWith("172.18.") ||
        hostname.startsWith("172.19.") ||
        hostname.startsWith("172.20.") ||
        hostname.startsWith("172.21.") ||
        hostname.startsWith("172.22.") ||
        hostname.startsWith("172.23.") ||
        hostname.startsWith("172.24.") ||
        hostname.startsWith("172.25.") ||
        hostname.startsWith("172.26.") ||
        hostname.startsWith("172.27.") ||
        hostname.startsWith("172.28.") ||
        hostname.startsWith("172.29.") ||
        hostname.startsWith("172.30.") ||
        hostname.startsWith("172.31.") ||
        hostname.startsWith("127.") ||
        hostname.startsWith("169.254."));

    if (isLocalhost || isPrivateIp) {
      return NextResponse.json({ error: "baseUrl points to a disallowed host" }, { status: 400 });
    }

    const pages = await crawlWebsite(parsedUrl.toString(), { maxPages: Math.min(maxPages ?? 20, 100) });
    await embedAndUpsert(siteId, pages);

    return NextResponse.json({ ok: true, pagesIngested: pages.length }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Ingest failed" }, { status: 500 });
  }
}

