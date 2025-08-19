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

    const pages = await crawlWebsite(baseUrl, { maxPages: Math.min(maxPages ?? 20, 100) });
    await embedAndUpsert(siteId, pages);

    return NextResponse.json({ ok: true, pagesIngested: pages.length }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Ingest failed" }, { status: 500 });
  }
}

