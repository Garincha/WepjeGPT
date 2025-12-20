"use client";
import { useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

export default function EmbedWidgetPage() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const siteId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("siteId") || "demo" : "demo";

  const send = async () => {
    const text = inputRef.current?.value?.trim();
    if (!text) return;
    inputRef.current!.value = "";
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId, messages: next }),
    });
    const data = await res.json();
    setMessages([...next, { role: "assistant", content: (data?.answer as string) || "" }]);
  };

  useEffect(() => {
    (window as any).WepjeWidget = {
      open: () => setOpen(true),
      close: () => setOpen(false),
    };
  }, []);

  return (
    <div>
      <button onClick={() => setOpen(!open)} style={{ position: "fixed", bottom: 24, right: 24, background: "#00b0ff", color: "white", borderRadius: 999, padding: "12px 16px" }}>Chat</button>
      {open && (
        <div style={{ position: "fixed", bottom: 90, right: 24, width: 360, height: 480, background: "white", border: "1px solid #ddd", borderRadius: 12, display: "flex", flexDirection: "column" }}>
          <div style={{ padding: 12, borderBottom: "1px solid #eee", fontWeight: 600 }}>Website Assistant</div>
          <div style={{ flex: 1, overflow: "auto", padding: 12 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 12, color: "#666" }}>{m.role === "user" ? "You" : "Assistant"}</div>
                <div>{m.content}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: 12, borderTop: "1px solid #eee", display: "flex", gap: 8 }}>
            <input ref={inputRef} placeholder="Type a message..." style={{ flex: 1, border: "1px solid #ccc", borderRadius: 8, padding: "8px 10px" }} />
            <button onClick={send} style={{ background: "#00b0ff", color: "white", borderRadius: 8, padding: "8px 12px" }}>Send</button>
          </div>
        </div>
      )}
    </div>
  );
}

