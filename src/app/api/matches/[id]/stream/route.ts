import { NextRequest } from "next/server";
import { canCaptainScoreMatch, getCurrentUser } from "@/backend/auth";
import {
  FullMatchPayload,
  subscribeMatchUpdated,
} from "@/backend/matchEvents";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const matchId = Number(id);

  if (!Number.isInteger(matchId)) {
    return new Response("Invalid match id", { status: 400 });
  }

  const user = await getCurrentUser();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      const unsubscribe = subscribeMatchUpdated(
        matchId,
        (fullMatch: FullMatchPayload) => {
          const payload = JSON.stringify({
            match: {
              ...fullMatch,
              canScore: canCaptainScoreMatch(user, fullMatch),
            },
          });
          send(`event: match\ndata: ${payload}\n\n`);
        }
      );

      const keepAliveTimer = setInterval(() => {
        send(`: keepalive\n\n`);
      }, 25000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(keepAliveTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      req.signal.addEventListener("abort", cleanup);
      send(`event: ready\ndata: {"ok":true}\n\n`);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
