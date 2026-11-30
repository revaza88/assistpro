import { checkedChatReply, type ChatReply } from "@shared/chat";
export async function readChatReply(
  response: Response,
  onDelta: (text: string) => void,
  signal: AbortSignal,
): Promise<ChatReply> {
  if (!response.headers.get("content-type")?.includes("application/x-ndjson")) {
    const r = checkedChatReply(await response.json());
    onDelta(r.text);
    return r;
  }
  if (!response.body) throw Error("CHAT_PROTOCOL");
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    text = "",
    bytes = 0,
    done: ChatReply | null = null;
  try {
    while (true) {
      if (signal.aborted) throw Error("CHAT_ABORTED");
      const item = await reader.read();
      if (item.done) break;
      bytes += item.value.byteLength;
      if (bytes > 16_384) throw Error("CHAT_PROTOCOL");
      buffer += decoder.decode(item.value, { stream: true });
      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const frame = JSON.parse(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (done) throw Error("CHAT_PROTOCOL");
        if (frame.type === "delta" && typeof frame.text === "string") {
          text += frame.text;
          if (text.length > 1500) throw Error("CHAT_PROTOCOL");
          onDelta(text);
        } else if (frame.type === "complete") {
          done = checkedChatReply(frame.reply);
          if (done.text !== text) throw Error("CHAT_PROTOCOL");
        } else throw Error("CHAT_PROTOCOL");
      }
    }
    if (!done || buffer.trim()) throw Error("CHAT_INCOMPLETE");
    return done;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
