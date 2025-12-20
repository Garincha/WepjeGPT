import OpenAI from "openai";
import { getPineconeIndex } from "./pinecone";
import * as cheerio from "cheerio";

type CrawlOptions = {
  maxPages?: number;
  sameOriginOnly?: boolean;
};

export async function crawlWebsite(baseUrl: string, options: CrawlOptions = {}) {
  const visited = new Set<string>();
  const toVisit: string[] = [baseUrl];
  const pages: { url: string; text: string }[] = [];
  const origin = new URL(baseUrl).origin;
  const maxPages = options.maxPages ?? 20;
  const sameOriginOnly = options.sameOriginOnly ?? true;

  while (toVisit.length && pages.length < maxPages) {
    const url = toVisit.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);
    try {
      const currentUrl = new URL(url);
      // Enforce same-origin and allowed protocols for every request to avoid SSRF
      if (currentUrl.protocol !== "http:" && currentUrl.protocol !== "https:") {
        continue;
      }
      if (sameOriginOnly && currentUrl.origin !== origin) {
        continue;
      }

      const res = await fetch(currentUrl.toString(), { headers: { "User-Agent": "WepjeBot/1.0" } });
      const html = await res.text();
      const $ = cheerio.load(html);
      $("script, style, noscript").remove();
      const text = $("body").text().replace(/\s+/g, " ").trim();
      if (text) pages.push({ url: currentUrl.toString(), text });

      $("a[href]").each((_, el) => {
        const href = $(el).attr("href");
        if (!href) return;
        try {
          const nextUrl = new URL(href, currentUrl.toString());
          if (nextUrl.protocol !== "http:" && nextUrl.protocol !== "https:") return;
          if (sameOriginOnly && nextUrl.origin !== origin) return;
          const nextUrlStr = nextUrl.toString();
          if (!visited.has(nextUrlStr) && !toVisit.includes(nextUrlStr)) toVisit.push(nextUrlStr);
        } catch {}
      });
    } catch {}
  }
  return pages;
}

export function chunkText(text: string, chunkSize = 1000, chunkOverlap = 100) {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(text.length, start + chunkSize);
    const chunk = text.slice(start, end);
    chunks.push(chunk);
    if (end === text.length) break;
    start = end - chunkOverlap;
  }
  return chunks;
}

export async function embedAndUpsert(siteId: string, docs: { url: string; text: string }[]) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const index = await getPineconeIndex();

  for (const doc of docs) {
    const chunks = chunkText(doc.text);
    const embeddings = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: chunks,
    });
    const vectors = embeddings.data.map((item, i) => ({
      id: `${siteId}-${doc.url}-${i}`,
      values: item.embedding,
      metadata: { siteId, url: doc.url, chunk: chunks[i] },
    }));
    await index.upsert(vectors);
  }
}

export async function semanticSearch(siteId: string, query: string, topK = 5) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const index = await getPineconeIndex();
  const embedding = await openai.embeddings.create({ model: "text-embedding-3-small", input: query });
  const queryRes = await index.query({
    vector: embedding.data[0].embedding,
    topK,
    includeMetadata: true,
    filter: { siteId: { $eq: siteId } },
  } as any);
  return (queryRes.matches || [])
    .map((m: any) => m.metadata?.chunk as string)
    .filter(Boolean);
}

export async function answerWithContext(siteId: string, messages: { role: "user" | "system" | "assistant"; content: string }[]) {
  const userLast = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const contexts = await semanticSearch(siteId, userLast, 5);
  const system = `You are a website chatbot for site ${siteId}. Use the following context snippets from the website to answer. If the answer is not in context, say you don't know.\n\nContext:\n${contexts.map((c, i) => `(${i + 1}) ${c}`).join("\n\n")}`;
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const res = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "system", content: system }, ...messages],
    temperature: 0.4,
  });
  return res.choices?.[0]?.message?.content || "";
}

