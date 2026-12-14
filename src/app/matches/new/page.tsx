"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "@/frontend/api";
import { useAuth } from "@/frontend/AuthContext";
import { formatPlayerName } from "@/frontend/formatters";
import { MatchType, Team, TossDecision } from "@/frontend/types";

export default function NewMatchPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [teamAId, setTeamAId] = useState<number>(0);
  const [teamBId, setTeamBId] = useState<number>(0);
  const [matchType, setMatchType] = useState<MatchType>("T20");
  const [totalOvers, setTotalOvers] = useState<number>(20);
  const [venue, setVenue] = useState("");
  const [title, setTitle] = useState("");
  const [tossWinnerId, setTossWinnerId] = useState<number>(0);
  const [tossDecision, setTossDecision] = useState<TossDecision>("BAT");

  const [strikerId, setStrikerId] = useState<number>(0);
  const [nonStrikerId, setNonStrikerId] = useState<number>(0);
  const [currentBowlerId, setCurrentBowlerId] = useState<number>(0);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "CAPTAIN") {
      setLoading(false);
      return;
    }

    api
      .getTeams()
      .then((res) => {
        setTeams(res.teams);
        const ownTeam = res.teams.find((t) => t.canManage) ?? res.teams[0];
        const otherTeam =
          res.teams.find((t) => t.id !== ownTeam?.id) ?? res.teams[1];
        if (ownTeam && otherTeam) {
          setTeamAId(ownTeam.id);
          setTeamBId(otherTeam.id);
          setTossWinnerId(ownTeam.id);
        } else if (ownTeam) {
          setTeamAId(ownTeam.id);
          setTossWinnerId(ownTeam.id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load teams");
      })
      .finally(() => setLoading(false));
  }, [authLoading, user, router]);

  const teamA = useMemo(
    () => teams.find((t) => t.id === teamAId),
    [teams, teamAId]
  );
  const teamB = useMemo(
    () => teams.find((t) => t.id === teamBId),
    [teams, teamBId]
  );

  const matchValidationError = useMemo(() => {
    if (!teamA || !teamB) return null;
    if (teamA.id === teamB.id) {
      return "Please select two different teams.";
    }
    const countA = teamA.players?.length ?? 0;
    const countB = teamB.players?.length ?? 0;
    if (countA < 2 || countB < 2) {
      const shortTeams = [
        countA < 2 ? `${teamA.name} (${countA})` : null,
        countB < 2 ? `${teamB.name} (${countB})` : null,
      ].filter(Boolean);
      return `Each team needs at least 2 players to create a match (${shortTeams.join(", ")}).`;
    }

    const teamAUserIds = new Set(
      (teamA.players ?? [])
        .map((p) => p.userId)
        .filter((uid): uid is number => uid !== null && uid !== undefined)
    );
    const teamAMobiles = new Set(
      (teamA.players ?? [])
        .map((p) => p.mobileNumber)
        .filter((m): m is string => Boolean(m))
    );
    const shared = (teamB.players ?? []).filter(
      (p) =>
        (p.userId !== null &&
          p.userId !== undefined &&
          teamAUserIds.has(p.userId)) ||
        (Boolean(p.mobileNumber) && teamAMobiles.has(p.mobileNumber as string))
    );
    if (shared.length > 0) {
      const names = Array.from(new Set(shared.map((p) => p.name)));
      return `${names.join(", ")} ${
        names.length === 1 ? "is" : "are"
      } in both ${teamA.name} and ${teamB.name}. Remove the duplicate player from one team to create a match.`;
    }
    return null;
  }, [teamA, teamB]);

  const { battingTeam, bowlingTeam } = useMemo(() => {
    if (!teamA || !teamB) return { battingTeam: null, bowlingTeam: null };
    const effectiveToss =
      tossWinnerId === teamA.id || tossWinnerId === teamB.id
        ? tossWinnerId
        : teamA.id;
    const batFirstId =
      effectiveToss === teamA.id
        ? tossDecision === "BAT"
          ? teamA.id
          : teamB.id
        : tossDecision === "BAT"
        ? teamB.id
        : teamA.id;
    return {
      battingTeam: batFirstId === teamA.id ? teamA : teamB,
      bowlingTeam: batFirstId === teamA.id ? teamB : teamA,
    };
  }, [teamA, teamB, tossWinnerId, tossDecision]);

  useEffect(() => {
    const batPlayers = battingTeam?.players ?? [];
    setStrikerId(batPlayers[0]?.id ?? 0);
    setNonStrikerId(batPlayers[1]?.id ?? 0);
  }, [battingTeam?.id, battingTeam?.players]);

  useEffect(() => {
    const bowlPlayers = bowlingTeam?.players ?? [];
    const preferredBowler =
      bowlPlayers.find((p) => p.role === "BOWLER") ?? bowlPlayers[0];
    setCurrentBowlerId(preferredBowler?.id ?? 0);
  }, [bowlingTeam?.id, bowlingTeam?.players]);

  function handleFormatChange(fmt: MatchType) {
    setMatchType(fmt);
    if (fmt === "T10") setTotalOvers(10);
    else if (fmt === "T20") setTotalOvers(20);
    else if (fmt === "ODI") setTotalOvers(50);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!teamAId || !teamBId || teamAId === teamBId) {
      setError("Please select two different teams.");
      return;
    }
    if (matchValidationError) {
      setError(matchValidationError);
      return;
    }
    if (!teamA?.canManage && !teamB?.canManage) {
      setError(
        "At least one participating team must be a team that you created."
      );
      return;
    }
    if (!strikerId || !nonStrikerId || strikerId === nonStrikerId) {
      setError("Please select two distinct opening batsmen.");
      return;
    }
    if (!currentBowlerId) {
      setError("Please select an opening bowler.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createMatch({
        title: title.trim() || undefined,
        venue: venue.trim() || undefined,
        matchType,
        totalOvers,
        teamAId,
        teamBId,
        tossWinnerId:
          tossWinnerId === teamAId || tossWinnerId === teamBId
            ? tossWinnerId
            : teamAId,
        tossDecision,
        strikerId,
        nonStrikerId,
        currentBowlerId,
      });
      router.push(`/matches/${res.match.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start new match"
      );
      setSubmitting(false);
    }
  }

  if (authLoading || loading || !user) {
    return (
      <div className="rounded-md border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        Loading teams and squads...
      </div>
    );
  }

  if (user.role !== "CAPTAIN") {
    return (
      <div className="rounded-md border border-zinc-200 bg-white p-10 text-center">
        <h1 className="text-lg font-bold text-zinc-900">
          Captain access required
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Players can only view match scorecards. Only Team Captains can create
          and score matches.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          Back to Matches
        </Link>
      </div>
    );
  }

  const hasOwnTeam = teams.some((t) => t.canManage);

  if (teams.length < 2 || !hasOwnTeam) {
    return (
      <div className="rounded-md border border-zinc-200 bg-white p-10 text-center">
        <h1 className="text-lg font-bold text-zinc-900">
          {!hasOwnTeam
            ? "Create your team first"
            : "At least 2 teams required"}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {!hasOwnTeam
            ? "You need to create a team as Captain before starting a match."
            : "Create at least two teams with players before starting a match."}
        </p>
        <Link
          href="/teams"
          className="mt-4 inline-block rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
        >
          Go to Teams & Players
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          New Match Setup
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Choose teams (at least one created by you), overs, toss result, and
          opening players.
        </p>
      </div>

      {(error || matchValidationError) && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error ?? matchValidationError}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-md border border-zinc-200 bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              Team A *
            </label>
            <select
              value={teamAId}
              onChange={(e) => setTeamAId(Number(e.target.value))}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.players?.length ?? 0} players)
                  {t.canManage ? " [Your Team]" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              Team B *
            </label>
            <select
              value={teamBId}
              onChange={(e) => setTeamBId(Number(e.target.value))}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#14532d] focus:outline-none"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.players?.length ?? 0} players)
                  {t.canManage ? " [Your Team]" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              Format
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(["T10", "T20", "ODI", "CUSTOM"] as MatchType[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleFormatChange(fmt)}
                  className={`rounded-md border py-2 text-xs font-semibold ${
                    matchType === fmt
                      ? "border-[#14532d] bg-[#14532d] text-white"
                      : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              Overs
            </label>
            <input
              type="number"
              min={1}
              max={90}
              required
              value={totalOvers}
              onChange={(e) => {
                setTotalOvers(Number(e.target.value));
                if (![10, 20, 50].includes(Number(e.target.value))) {
                  setMatchType("CUSTOM");
                }
              }}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm tabular-nums text-zinc-900 focus:border-[#14532d] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Match Title (optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                teamA && teamB
                  ? `${teamA.name} vs ${teamB.name}`
                  : "Match Title"
              }
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Venue (optional)
            </label>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Wankhede Stadium"
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#14532d] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-md border border-zinc-200 bg-zinc-50 p-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
            Toss & Opening Lineup
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-600">
                Toss Won By
              </label>
              <select
                value={
                  tossWinnerId === teamAId || tossWinnerId === teamBId
                    ? tossWinnerId
                    : teamAId
                }
                onChange={(e) => setTossWinnerId(Number(e.target.value))}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                {teamA && <option value={teamA.id}>{teamA.name}</option>}
                {teamB && teamB.id !== teamA?.id && (
                  <option value={teamB.id}>{teamB.name}</option>
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-600">
                Decision
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["BAT", "BOWL"] as TossDecision[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setTossDecision(d)}
                    className={`rounded-md border py-2 text-xs font-semibold ${
                      tossDecision === d
                        ? "border-[#14532d] bg-[#14532d] text-white"
                        : "border-zinc-300 bg-white text-zinc-700"
                    }`}
                  >
                    {d === "BAT" ? "Bat First" : "Bowl First"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {battingTeam && bowlingTeam && (
            <div className="grid grid-cols-1 gap-3 border-t border-zinc-200 pt-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-600">
                  Striker ({battingTeam.shortName})
                </label>
                <select
                  value={strikerId}
                  onChange={(e) => setStrikerId(Number(e.target.value))}
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  {(battingTeam.players ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatPlayerName(p, battingTeam.createdByUserId)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-600">
                  Non-Striker ({battingTeam.shortName})
                </label>
                <select
                  value={nonStrikerId}
                  onChange={(e) => setNonStrikerId(Number(e.target.value))}
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  {(battingTeam.players ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatPlayerName(p, battingTeam.createdByUserId)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-600">
                  Opening Bowler ({bowlingTeam.shortName})
                </label>
                <select
                  value={currentBowlerId}
                  onChange={(e) => setCurrentBowlerId(Number(e.target.value))}
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  {(bowlingTeam.players ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatPlayerName(p, bowlingTeam.createdByUserId)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || Boolean(matchValidationError)}
          className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
        >
          {submitting ? "Starting Match..." : "Start Match"}
        </button>
      </form>
    </div>
  );
}
