"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, RotateCcw } from "lucide-react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { PlayerThumb, TeamThumb } from "@/frontend/components/Avatar";
import { BallBadge } from "@/frontend/components/BallBadge";
import { LiveScorerPanel } from "@/frontend/components/LiveScorerPanel";
import { ScorecardTables } from "@/frontend/components/ScorecardTables";
import {
  calcEconomy,
  calcRequiredRunRate,
  calcRunRate,
  calcStrikeRate,
  formatOvers,
  formatPlayerName,
} from "@/frontend/formatters";
import { downloadMatchResultPdf } from "@/frontend/matchPdf";
import { Match } from "@/frontend/types";

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const matchId = Number(params.id);

  const [match, setMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const liveConnectedRef = useRef(false);

  const loadMatch = useCallback(
    async (silent = false) => {
      if (!Number.isInteger(matchId)) {
        setError("Invalid match ID");
        setLoading(false);
        return;
      }
      if (!silent) setError(null);
      try {
        const res = await api.getMatch(matchId);
        setMatch(res.match);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Failed to load match");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [matchId]
  );

  useEffect(() => {
    loadMatch(false);
  }, [loadMatch, user?.id]);

  const matchStatus = match?.status;

  // Real-time automatic updates via SSE only while match is active; fallback poll only if SSE disconnects
  useEffect(() => {
    if (!Number.isInteger(matchId) || !matchStatus || matchStatus === "COMPLETED") {
      liveConnectedRef.current = false;
      setLiveConnected(false);
      return;
    }

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";
    const eventSource = new EventSource(`${baseUrl}/matches/${matchId}/stream`);

    eventSource.addEventListener("ready", () => {
      liveConnectedRef.current = true;
      setLiveConnected(true);
    });
    eventSource.addEventListener("match", (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as {
          match?: Match;
        };
        if (parsed.match) {
          setMatch(parsed.match);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    });
    eventSource.onerror = () => {
      liveConnectedRef.current = false;
      setLiveConnected(false);
    };

    // Fallback poll ONLY runs when SSE is disconnected
    const fallbackTimer = setInterval(() => {
      if (!liveConnectedRef.current && document.visibilityState === "visible") {
        void loadMatch(true);
      }
    }, 5000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadMatch(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      eventSource.close();
      clearInterval(fallbackTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      liveConnectedRef.current = false;
      setLiveConnected(false);
    };
  }, [matchId, matchStatus, user?.id, loadMatch]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 rounded-md border border-zinc-200 bg-white" />
        <div className="h-56 rounded-md border border-zinc-200 bg-white" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-semibold text-red-800">
          {error ?? "Match not found"}
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Matches
        </Link>
      </div>
    );
  }

  const activeInnings =
    match.innings.find((i) => i.inningsNumber === match.currentInningsNumber) ??
    match.innings[match.innings.length - 1];

  const firstInnings = match.innings.find((i) => i.inningsNumber === 1);

  const strikerStat = activeInnings?.battingScores?.find(
    (b) => b.playerId === activeInnings.strikerId
  );
  const nonStrikerStat = activeInnings?.battingScores?.find(
    (b) => b.playerId === activeInnings.nonStrikerId
  );
  const bowlerStat = activeInnings?.bowlingScores?.find(
    (bw) => bw.playerId === activeInnings.currentBowlerId
  );

  const currentOverNumber = activeInnings
    ? Math.floor(activeInnings.legalBalls / 6) + 1
    : 1;
  const currentOverBalls =
    activeInnings?.balls?.filter((b) => b.overNumber === currentOverNumber) ??
    [];
  const prevOverBalls =
    activeInnings &&
      activeInnings.legalBalls > 0 &&
      activeInnings.legalBalls % 6 === 0 &&
      currentOverBalls.length === 0
      ? activeInnings.balls?.filter(
        (b) => b.overNumber === currentOverNumber - 1
      ) ?? []
      : [];
  const displayOverBalls =
    currentOverBalls.length > 0 ? currentOverBalls : prevOverBalls;
  const displayOverNum =
    currentOverBalls.length > 0 ? currentOverNumber : currentOverNumber - 1;

  const isChasing =
    activeInnings?.inningsNumber === 2 && activeInnings.targetRuns !== null;
  const runsNeeded =
    isChasing && activeInnings.targetRuns !== null
      ? Math.max(0, activeInnings.targetRuns - activeInnings.totalRuns)
      : 0;
  const ballsRemaining = activeInnings
    ? Math.max(0, match.totalOvers * 6 - activeInnings.legalBalls)
    : 0;

  const canScore = Boolean(match.canScore);

  async function handleDownloadPdf() {
    if (!match) return;
    setPdfBusy(true);
    try {
      await downloadMatchResultPdf(match);
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Failed to generate match PDF"
      );
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Matches
        </Link>

        {match.status === "COMPLETED" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {pdfBusy ? "Generating PDF..." : "Download Result PDF"}
            </button>

            {canScore && (
              <button
                type="button"
                disabled={undoBusy}
                onClick={async () => {
                  setUndoBusy(true);
                  try {
                    const res = await api.undoLastBall(match.id);
                    setMatch(res.match);
                  } finally {
                    setUndoBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo Final Ball
              </button>
            )}
          </div>
        )}
      </div>

      {/* Flat Scoreboard Card */}
      <section className="rounded-md border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`text-xs font-bold uppercase tracking-wider ${match.status === "LIVE"
                    ? "text-[#15803d]"
                    : match.status === "INNINGS_BREAK"
                      ? "text-amber-700"
                      : "text-zinc-500"
                  }`}
              >
                {match.status === "INNINGS_BREAK"
                  ? "Innings Break"
                  : match.status}
              </span>
              <span className="text-zinc-300">·</span>
              <h1 className="text-base font-bold text-zinc-900 sm:text-lg">
                {match.title}
              </h1>
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-500">
              {/* {liveConnected && match.status !== "COMPLETED" && (
                <span className="font-medium text-[#15803d]">
                  Auto-updating
                </span>
              )} */}
              <span>
                {match.matchType} ({match.totalOvers} overs)
                {match.venue ? ` · ${match.venue}` : ""}
              </span>
            </div>
          </div>

          {match.tossWinner && (
            <p className="mt-1 text-xs text-zinc-500">
              {match.tossWinner.name} won the toss and elected to{" "}
              {match.tossDecision?.toLowerCase()} first.
            </p>
          )}
        </div>

        {match.resultSummary && (
          <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-2.5 text-sm font-bold text-[#14532d]">
            {match.resultSummary}
          </div>
        )}

        {activeInnings && (
          <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <div className="flex items-start gap-3">
                <TeamThumb
                  name={activeInnings.battingTeam.name}
                  shortName={activeInnings.battingTeam.shortName}
                  color={activeInnings.battingTeam.color}
                  imageUrl={activeInnings.battingTeam.imageUrl}
                  size="lg"
                />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {activeInnings.battingTeam.name}
                  </p>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl font-black tracking-tight tabular-nums text-zinc-900 sm:text-4xl">
                      {activeInnings.totalRuns}/{activeInnings.totalWickets}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-zinc-600">
                      ({formatOvers(activeInnings.legalBalls)} /{" "}
                      {match.totalOvers} ov)
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                    <span>
                      CRR:{" "}
                      <strong className="tabular-nums text-zinc-900">
                        {calcRunRate(
                          activeInnings.totalRuns,
                          activeInnings.legalBalls
                        )}
                      </strong>
                    </span>
                    {isChasing && activeInnings.targetRuns !== null && (
                      <>
                        <span>
                          Target:{" "}
                          <strong className="tabular-nums text-zinc-900">
                            {activeInnings.targetRuns}
                          </strong>
                        </span>
                        <span>
                          RRR:{" "}
                          <strong className="tabular-nums text-zinc-900">
                            {calcRequiredRunRate(runsNeeded, ballsRemaining)}
                          </strong>
                        </span>
                      </>
                    )}
                    {firstInnings && activeInnings.inningsNumber === 2 && (
                      <span>
                        {firstInnings.battingTeam.shortName}:{" "}
                        {firstInnings.totalRuns}/{firstInnings.totalWickets} (
                        {formatOvers(firstInnings.legalBalls)})
                      </span>
                    )}
                  </div>
                  {isChasing &&
                    match.status === "LIVE" &&
                    activeInnings.targetRuns !== null && (
                      <p className="mt-1 text-xs font-semibold text-[#14532d]">
                        {activeInnings.battingTeam.shortName} need {runsNeeded}{" "}
                        run{runsNeeded === 1 ? "" : "s"} from {ballsRemaining}{" "}
                        ball{ballsRemaining === 1 ? "" : "s"}
                      </p>
                    )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Batting
                </span>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-bold text-zinc-900">
                      {activeInnings.striker && (
                        <PlayerThumb
                          name={activeInnings.striker.name}
                          imageUrl={activeInnings.striker.imageUrl}
                          size="xs"
                        />
                      )}
                      <span>
                        {activeInnings.striker
                          ? `${formatPlayerName(
                              activeInnings.striker,
                              activeInnings.battingTeam.createdByUserId
                            )} *`
                          : "Select Striker"}
                      </span>
                    </span>
                    {strikerStat && (
                      <span className="tabular-nums text-zinc-700">
                        <strong>{strikerStat.runs}</strong> (
                        {strikerStat.ballsFaced})
                        <span className="ml-2 text-zinc-500">
                          SR{" "}
                          {calcStrikeRate(
                            strikerStat.runs,
                            strikerStat.ballsFaced
                          )}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-medium text-zinc-700">
                      {activeInnings.nonStriker && (
                        <PlayerThumb
                          name={activeInnings.nonStriker.name}
                          imageUrl={activeInnings.nonStriker.imageUrl}
                          size="xs"
                        />
                      )}
                      <span>
                        {activeInnings.nonStriker
                          ? formatPlayerName(
                              activeInnings.nonStriker,
                              activeInnings.battingTeam.createdByUserId
                            )
                          : "Select Non-Striker"}
                      </span>
                    </span>
                    {nonStrikerStat && (
                      <span className="tabular-nums text-zinc-600">
                        <strong>{nonStrikerStat.runs}</strong> (
                        {nonStrikerStat.ballsFaced})
                        <span className="ml-2 text-zinc-500">
                          SR{" "}
                          {calcStrikeRate(
                            nonStrikerStat.runs,
                            nonStrikerStat.ballsFaced
                          )}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Bowling
                </span>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-bold text-zinc-900">
                    {activeInnings.currentBowler && (
                      <PlayerThumb
                        name={activeInnings.currentBowler.name}
                        imageUrl={activeInnings.currentBowler.imageUrl}
                        size="xs"
                      />
                    )}
                    <span>
                      {activeInnings.currentBowler
                        ? formatPlayerName(
                            activeInnings.currentBowler,
                            activeInnings.bowlingTeam.createdByUserId
                          )
                        : "Select Bowler"}
                    </span>
                  </span>
                  {bowlerStat && (
                    <span className="tabular-nums text-zinc-700">
                      {formatOvers(bowlerStat.legalBalls)}-{bowlerStat.maidens}-
                      {bowlerStat.runsConceded}-
                      <strong className="text-zinc-900">
                        {bowlerStat.wickets}
                      </strong>
                      <span className="ml-2 text-zinc-500">
                        Econ{" "}
                        {calcEconomy(
                          bowlerStat.runsConceded,
                          bowlerStat.legalBalls
                        )}
                      </span>
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-zinc-200 pt-2">
                  <span className="mr-1 text-[11px] font-semibold text-zinc-500">
                    {displayOverNum > 0 ? `Over ${displayOverNum}:` : "Over 1:"}
                  </span>
                  {displayOverBalls.length === 0 ? (
                    <span className="text-xs text-zinc-400">No balls yet</span>
                  ) : (
                    displayOverBalls.map((b) => (
                      <BallBadge key={b.id} ball={b} />
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {activeInnings && canScore ? (
        <LiveScorerPanel
          match={match}
          activeInnings={activeInnings}
          onMatchUpdated={setMatch}
        />
      ) : (
        match.status !== "COMPLETED" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600">
            <span>
              {!user
                ? `Viewing live scorecard only. Only the team captains who created ${match.teamA.shortName} or ${match.teamB.shortName} can mark scores.`
                : user.role === "PLAYER"
                  ? "Player view: Scorecard only. Scoring is restricted to the participating team captains."
                  : `Read-only view: Only the team captains who created ${match.teamA.shortName} or ${match.teamB.shortName} can mark scores in this match.`}
            </span>
            {!user && (
              <Link
                href="/login"
                className="rounded border border-zinc-300 bg-zinc-50 px-2.5 py-1 font-semibold text-zinc-800 hover:bg-zinc-100"
              >
                Captain Sign in
              </Link>
            )}
          </div>
        )
      )}

      <ScorecardTables match={match} />
    </div>
  );
}
