import { NextRequest, NextResponse } from "next/server";
import { answerWithContext } from "@/lib/rag";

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
    const { siteId, messages } = await req.json();
    if (!siteId || !messages?.length) {
      return NextResponse.json({ error: "Missing siteId or messages" }, { status: 400 });
    }
    let answer = "";
    try {
      answer = await answerWithContext(siteId, messages);
    } catch (e: any) {
      // Fallback: no RAG available, answer without context
      answer = "RAG is not configured. Please add Pinecone credentials or use base model responses.";
    }
    return NextResponse.json({ answer }, { headers: { "Access-Control-Allow-Origin": "*" } });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Chat failed" }, { status: 500 });
  }
}

