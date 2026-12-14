import { getFullMatchById } from "./matchQueries";
import { prisma } from "./prisma";

export type FullMatchPayload = NonNullable<
  Awaited<ReturnType<typeof getFullMatchById>>
>;
type MatchListener = (match: FullMatchPayload) => void;

interface MatchChannel {
  listeners: Set<MatchListener>;
  lastSignature: string | null;
  fallbackTimer: ReturnType<typeof setInterval> | null;
  inFlight: boolean;
}

const globalForMatchEvents = globalThis as unknown as {
  matchChannels?: Map<number, MatchChannel>;
};

function getChannelsMap(): Map<number, MatchChannel> {
  if (!globalForMatchEvents.matchChannels) {
    globalForMatchEvents.matchChannels = new Map<number, MatchChannel>();
  }
  return globalForMatchEvents.matchChannels;
}

async function getMatchSignature(matchId: number): Promise<string | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      status: true,
      currentInningsNumber: true,
      updatedAt: true,
      innings: {
        orderBy: { inningsNumber: "asc" },
        select: {
          inningsNumber: true,
          totalRuns: true,
          totalWickets: true,
          legalBalls: true,
          strikerId: true,
          nonStrikerId: true,
          currentBowlerId: true,
          updatedAt: true,
          _count: { select: { balls: true } },
        },
      },
    },
  });

  if (!match) return null;

  const innSig = match.innings
    .map(
      (i) =>
        `${i.inningsNumber}:${i.totalRuns}/${i.totalWickets}:${i.legalBalls}:${i.strikerId}-${i.nonStrikerId}-${i.currentBowlerId}:${i._count.balls}:${i.updatedAt.getTime()}`
    )
    .join("|");

  return `${match.status}:${match.currentInningsNumber}:${match.updatedAt.getTime()}:${innSig}`;
}

function buildSignatureFromFullMatch(match: FullMatchPayload): string {
  const innSig = match.innings
    .map(
      (i) =>
        `${i.inningsNumber}:${i.totalRuns}/${i.totalWickets}:${i.legalBalls}:${i.strikerId}-${i.nonStrikerId}-${i.currentBowlerId}:${i.balls.length}:${i.updatedAt.getTime()}`
    )
    .join("|");

  return `${match.status}:${match.currentInningsNumber}:${match.updatedAt.getTime()}:${innSig}`;
}

async function broadcastMatch(matchId: number, forceFetch: boolean): Promise<void> {
  const channel = getChannelsMap().get(matchId);
  if (!channel || channel.listeners.size === 0 || channel.inFlight) return;

  channel.inFlight = true;
  try {
    if (!forceFetch) {
      const nextSig = await getMatchSignature(matchId);
      if (!nextSig || nextSig === channel.lastSignature) return;
    }

    const fullMatch = await getFullMatchById(matchId);
    if (!fullMatch) return;

    channel.lastSignature = buildSignatureFromFullMatch(fullMatch);

    for (const listener of channel.listeners) {
      try {
        listener(fullMatch);
      } catch {
        // Ignore individual listener errors
      }
    }
  } catch {
    // Transient DB error; next event or fallback tick will retry
  } finally {
    channel.inFlight = false;
  }
}

export function subscribeMatchUpdated(
  matchId: number,
  listener: MatchListener
): () => void {
  const map = getChannelsMap();
  let channel = map.get(matchId);

  if (!channel) {
    channel = {
      listeners: new Set<MatchListener>(),
      lastSignature: null,
      fallbackTimer: null,
      inFlight: false,
    };
    map.set(matchId, channel);

    // Initialize baseline signature once for this match channel
    void getMatchSignature(matchId)
      .then((sig) => {
        if (channel && channel.lastSignature === null) {
          channel.lastSignature = sig;
        }
      })
      .catch(() => {});

    // Single shared fallback DB check per match (10s) for cross-process safety
    channel.fallbackTimer = setInterval(() => {
      void broadcastMatch(matchId, false);
    }, 10000);
  }

  channel.listeners.add(listener);

  return () => {
    const current = map.get(matchId);
    if (!current) return;
    current.listeners.delete(listener);
    if (current.listeners.size === 0) {
      if (current.fallbackTimer) {
        clearInterval(current.fallbackTimer);
      }
      map.delete(matchId);
    }
  };
}

export function notifyMatchUpdated(matchId: number): void {
  const channel = getChannelsMap().get(matchId);
  if (!channel || channel.listeners.size === 0) return;
  void broadcastMatch(matchId, true);
}
