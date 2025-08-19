import { Pinecone } from "@pinecone-database/pinecone";

export function getPineconeClient() {
  const apiKey = process.env.PINECONE_API_KEY;
  if (!apiKey) {
    throw new Error("Pinecone API key not configured. Set PINECONE_API_KEY to enable RAG.");
  }
  return new Pinecone({ apiKey });
}

export async function getPineconeIndex(indexName?: string) {
  const name = indexName || process.env.PINECONE_INDEX || "wepje-chatbot";
  const client = getPineconeClient();
  return client.Index(name);
}

