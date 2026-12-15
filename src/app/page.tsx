"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Download,
  LogIn,
  PlusSquare,
  RefreshCw,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { TeamThumb } from "@/frontend/components/Avatar";
import { calcRunRate, formatOvers } from "@/frontend/formatters";
import { downloadMatchResultPdf } from "@/frontend/matchPdf";
import { Match } from "@/frontend/types";

export default function MatchCenterPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadMatches = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await api.getMatches();
      setMatches(res.matches);
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load matches from MySQL"
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches(false);
  }, [loadMatches, user?.id]);

  const hasActiveMatches = matches.some(
    (m) => m.status === "LIVE" || m.status === "INNINGS_BREAK"
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadMatches(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    if (!hasActiveMatches) {
      return () => {
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadMatches(true);
      }
    }, 5000);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [hasActiveMatches, loadMatches]);

  async function handleDelete(id: number, title: string) {
    if (!confirm(`Delete match "${title}" and all its ball-by-ball records?`)) {
      return;
    }
    setDeletingId(id);
    try {
      await api.deleteMatch(id);
      setMatches((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete match");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDownloadPdf(matchId: number) {
    setDownloadingId(matchId);
    try {
      const res = await api.getMatch(matchId);
      await downloadMatchResultPdf(res.match);
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Failed to download match PDF"
      );
    } finally {
      setDownloadingId(null);
    }
  }

  const isCaptain = user?.role === "CAPTAIN";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Matches
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          {isCaptain
            ? "Score matches for teams you created, or view other match scorecards."
            : user?.role === "PLAYER"
            ? "Signed in as Player — view scorecards or create a team in Teams & Players to become Captain."
            : "View ongoing and completed match scorecards. Sign in as a Player or Captain."}
        </p>
      </div>

      {/* Two Square Action Boxes */}
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <Link
          href="/teams"
          className="flex aspect-square flex-col items-center justify-center rounded-md border border-zinc-200 bg-white p-4 text-center transition-colors hover:border-zinc-400 hover:bg-zinc-50"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-800">
            <Users className="h-5 w-5" />
          </div>
          <span className="mt-3 text-sm font-bold text-zinc-900">
            Teams & Players
          </span>
          <span className="mt-1 text-xs text-zinc-500">
            View squads & teams
          </span>
        </Link>

        {!user ? (
          <Link
            href="/login"
            className="flex aspect-square flex-col items-center justify-center rounded-md border border-[#14532d] bg-[#14532d] p-4 text-center text-white transition-colors hover:bg-[#166534]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-white/25 bg-white/10 text-white">
              <LogIn className="h-5 w-5" />
            </div>
            <span className="mt-3 text-sm font-bold">Sign in</span>
            <span className="mt-1 text-xs text-zinc-200">
              Player or Captain
            </span>
          </Link>
        ) : isCaptain ? (
          <Link
            href="/matches/new"
            className="flex aspect-square flex-col items-center justify-center rounded-md border border-[#14532d] bg-[#14532d] p-4 text-center text-white transition-colors hover:bg-[#166534]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-white/25 bg-white/10 text-white">
              <PlusSquare className="h-5 w-5" />
            </div>
            <span className="mt-3 text-sm font-bold">New Match</span>
            <span className="mt-1 text-xs text-zinc-200">
              Start & score match
            </span>
          </Link>
        ) : (
          <Link
            href="/teams"
            className="flex aspect-square flex-col items-center justify-center rounded-md border border-[#14532d] bg-[#14532d] p-4 text-center text-white transition-colors hover:bg-[#166534]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-white/25 bg-white/10 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <span className="mt-3 text-sm font-bold">Create Team</span>
            <span className="mt-1 text-xs text-zinc-200">
              Become team captain
            </span>
          </Link>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">Database connection issue</p>
          <p className="mt-1 text-red-700">{error}</p>
          <p className="mt-1 text-xs text-red-700">
            Ensure MySQL is running, <code className="font-mono">.env</code>{" "}
            has a valid <code className="font-mono">DATABASE_URL</code>, and{" "}
            <code className="font-mono">database/cricket_tracker.sql</code> is
            imported.
          </p>
          <button
            onClick={() => loadMatches(false)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Matches List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-md border border-zinc-200 bg-white p-5"
            />
          ))}
        </div>
      ) : matches.length === 0 && !error ? (
        <div className="rounded-md border border-zinc-200 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-zinc-900">
            No matches recorded yet
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            {isCaptain
              ? "Set up your teams and squads, then start a new match to begin scoring."
              : "No matches have been started by team captains yet."}
          </p>
          {isCaptain && (
            <div className="mt-4 flex justify-center gap-3">
              <Link
                href="/teams"
                className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Manage Teams
              </Link>
              <Link
                href="/matches/new"
                className="rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                Create Match
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {matches.map((match) => {
            const inn1 = match.innings.find((i) => i.inningsNumber === 1);
            const inn2 = match.innings.find((i) => i.inningsNumber === 2);

            const getTeamInnings = (teamId: number) => {
              if (inn1?.battingTeamId === teamId) return inn1;
              if (inn2?.battingTeamId === teamId) return inn2;
              return null;
            };

            const teamAInn = getTeamInnings(match.teamA.id);
            const teamBInn = getTeamInnings(match.teamB.id);

            return (
              <div
                key={match.id}
                className="flex flex-col justify-between rounded-md border border-zinc-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-bold uppercase tracking-wide ${
                          match.status === "LIVE"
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
                      <span className="text-zinc-500">
                        {match.matchType}, {match.totalOvers} overs
                      </span>
                    </div>

                    {match.canScore && (
                      <button
                        onClick={() => handleDelete(match.id, match.title)}
                        disabled={deletingId === match.id}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 disabled:opacity-50"
                        title="Delete match"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <h2 className="mt-2 text-base font-bold text-zinc-900">
                    {match.title}
                  </h2>
                  {match.venue && (
                    <p className="text-xs text-zinc-500">{match.venue}</p>
                  )}

                  <div className="mt-4 divide-y divide-zinc-100 border-y border-zinc-100">
                    {[
                      { team: match.teamA, innings: teamAInn },
                      { team: match.teamB, innings: teamBInn },
                    ].map(({ team, innings }) => (
                      <div
                        key={team.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <TeamThumb
                            name={team.name}
                            shortName={team.shortName}
                            color={team.color}
                            imageUrl={team.imageUrl}
                            size="sm"
                          />
                          <span className="text-sm font-semibold text-zinc-900">
                            {team.name}
                          </span>
                          <span className="text-xs text-zinc-400">
                            ({team.shortName})
                          </span>
                        </div>
                        {innings ? (
                          <div className="text-right tabular-nums">
                            <span className="text-base font-bold text-zinc-900">
                              {innings.totalRuns}/{innings.totalWickets}
                            </span>
                            <span className="ml-2 text-xs text-zinc-500">
                              {formatOvers(innings.legalBalls)} ov · RR{" "}
                              {calcRunRate(
                                innings.totalRuns,
                                innings.legalBalls
                              )}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-400">
                            Yet to bat
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {match.resultSummary && (
                    <p className="mt-3 text-xs font-semibold text-[#14532d]">
                      {match.resultSummary}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-zinc-500">
                    {match.tossWinner
                      ? `Toss: ${match.tossWinner.shortName} (${match.tossDecision?.toLowerCase()})`
                      : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    {match.status === "COMPLETED" && (
                      <button
                        type="button"
                        disabled={downloadingId === match.id}
                        onClick={() => handleDownloadPdf(match.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingId === match.id ? "PDF..." : "Download PDF"}
                      </button>
                    )}
                    <Link
                      href={`/matches/${match.id}`}
                      className="rounded-md border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-zinc-400 hover:bg-zinc-100"
                    >
                      {match.status !== "COMPLETED" && match.canScore
                        ? "Open Scorer"
                        : "View Scorecard"}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
