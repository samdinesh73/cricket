"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Flag, RotateCcw, UserCheck } from "lucide-react";
import { api } from "@/frontend/api";
import { formatPlayerName } from "@/frontend/formatters";
import {
  ExtraType,
  Innings,
  Match,
  Player,
  WicketType,
} from "@/frontend/types";

interface Props {
  match: Match;
  activeInnings: Innings;
  onMatchUpdated: (match: Match) => void;
}

export function LiveScorerPanel({
  match,
  activeInnings,
  onMatchUpdated,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [extraType, setExtraType] = useState<ExtraType>("NONE");

  const [showWicketForm, setShowWicketForm] = useState(false);
  const [wicketType, setWicketType] = useState<WicketType>("CAUGHT");
  const [dismissedPlayerId, setDismissedPlayerId] = useState<number>(0);
  const [fielderId, setFielderId] = useState<number>(0);
  const [nextBatsmanId, setNextBatsmanId] = useState<number>(0);
  const [wicketRuns, setWicketRuns] = useState<number>(0);

  const [editingLineup, setEditingLineup] = useState(false);
  const [selStrikerId, setSelStrikerId] = useState<number>(
    activeInnings.strikerId ?? 0
  );
  const [selNonStrikerId, setSelNonStrikerId] = useState<number>(
    activeInnings.nonStrikerId ?? 0
  );
  const [selBowlerId, setSelBowlerId] = useState<number>(
    activeInnings.currentBowlerId ?? 0
  );

  const [inn2StrikerId, setInn2StrikerId] = useState<number>(0);
  const [inn2NonStrikerId, setInn2NonStrikerId] = useState<number>(0);
  const [inn2BowlerId, setInn2BowlerId] = useState<number>(0);

  const battingSquad: Player[] = useMemo(() => {
    return activeInnings.battingTeamId === match.teamAId
      ? match.teamA.players ?? []
      : match.teamB.players ?? [];
  }, [activeInnings.battingTeamId, match.teamA, match.teamB]);

  const bowlingSquad: Player[] = useMemo(() => {
    return activeInnings.bowlingTeamId === match.teamAId
      ? match.teamA.players ?? []
      : match.teamB.players ?? [];
  }, [activeInnings.bowlingTeamId, match.teamA, match.teamB]);

  const outPlayerIds = useMemo(() => {
    return new Set(
      (activeInnings.battingScores ?? [])
        .filter((b) => b.isOut || b.dismissalType === "RETIRED_HURT")
        .map((b) => b.playerId)
    );
  }, [activeInnings.battingScores]);

  const availableNextBatsmen = useMemo(() => {
    return battingSquad.filter(
      (p) =>
        !outPlayerIds.has(p.id) &&
        p.id !== activeInnings.strikerId &&
        p.id !== activeInnings.nonStrikerId
    );
  }, [
    battingSquad,
    outPlayerIds,
    activeInnings.strikerId,
    activeInnings.nonStrikerId,
  ]);

  const availableLineupBatsmen = useMemo(() => {
    return battingSquad.filter((p) => !outPlayerIds.has(p.id));
  }, [battingSquad, outPlayerIds]);

  useEffect(() => {
    setSelStrikerId(
      activeInnings.strikerId ?? availableLineupBatsmen[0]?.id ?? 0
    );
    setSelNonStrikerId(
      activeInnings.nonStrikerId ??
        availableLineupBatsmen.find((p) => p.id !== activeInnings.strikerId)
          ?.id ??
        0
    );
    setSelBowlerId(activeInnings.currentBowlerId ?? bowlingSquad[0]?.id ?? 0);
  }, [
    activeInnings.strikerId,
    activeInnings.nonStrikerId,
    activeInnings.currentBowlerId,
    availableLineupBatsmen,
    bowlingSquad,
  ]);

  useEffect(() => {
    setDismissedPlayerId(activeInnings.strikerId ?? 0);
    setNextBatsmanId(availableNextBatsmen[0]?.id ?? 0);
  }, [activeInnings.strikerId, availableNextBatsmen]);

  useEffect(() => {
    if (match.status === "INNINGS_BREAK") {
      const secondBatPlayers = bowlingSquad;
      const secondBowlPlayers = battingSquad;
      setInn2StrikerId(secondBatPlayers[0]?.id ?? 0);
      setInn2NonStrikerId(secondBatPlayers[1]?.id ?? 0);
      const preferredBowler =
        secondBowlPlayers.find((p) => p.role === "BOWLER") ??
        secondBowlPlayers[0];
      setInn2BowlerId(preferredBowler?.id ?? 0);
    }
  }, [match.status, battingSquad, bowlingSquad]);

  if (match.status === "COMPLETED") {
    return null;
  }

  if (match.status === "INNINGS_BREAK") {
    const firstInn = match.innings.find((i) => i.inningsNumber === 1);
    const target = (firstInn?.totalRuns ?? 0) + 1;
    const nextBatTeam = activeInnings.bowlingTeam;
    const nextBowlTeam = activeInnings.battingTeam;

    async function handleStartSecondInnings() {
      if (
        !inn2StrikerId ||
        !inn2NonStrikerId ||
        inn2StrikerId === inn2NonStrikerId
      ) {
        setError("Select two different opening batsmen for the 2nd innings.");
        return;
      }
      if (!inn2BowlerId) {
        setError("Select an opening bowler for the 2nd innings.");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await api.updateLineup(match.id, {
          action: "START_SECOND_INNINGS",
          strikerId: inn2StrikerId,
          nonStrikerId: inn2NonStrikerId,
          currentBowlerId: inn2BowlerId,
        });
        onMatchUpdated(res.match);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to start 2nd innings"
        );
      } finally {
        setBusy(false);
      }
    }

    return (
      <div className="space-y-4 rounded-md border border-zinc-300 bg-white p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Innings Break
            </span>
            <h3 className="text-base font-bold text-zinc-900">
              {nextBatTeam.name} need {target} runs in {match.totalOvers} overs
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await api.undoLastBall(match.id);
                onMatchUpdated(res.match);
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Failed to undo ball"
                );
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Undo Last Ball
          </button>
        </div>

        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-600">
              Striker ({nextBatTeam.shortName})
            </label>
            <select
              value={inn2StrikerId}
              onChange={(e) => setInn2StrikerId(Number(e.target.value))}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              {bowlingSquad.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPlayerName(p, activeInnings.bowlingTeam.createdByUserId)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-600">
              Non-Striker ({nextBatTeam.shortName})
            </label>
            <select
              value={inn2NonStrikerId}
              onChange={(e) => setInn2NonStrikerId(Number(e.target.value))}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              {bowlingSquad.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPlayerName(p, activeInnings.bowlingTeam.createdByUserId)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-600">
              Opening Bowler ({nextBowlTeam.shortName})
            </label>
            <select
              value={inn2BowlerId}
              onChange={(e) => setInn2BowlerId(Number(e.target.value))}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              {battingSquad.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatPlayerName(p, activeInnings.battingTeam.createdByUserId)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleStartSecondInnings}
          className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
        >
          Start 2nd Innings
        </button>
      </div>
    );
  }

  const needsPlayerSelection =
    !activeInnings.strikerId ||
    !activeInnings.nonStrikerId ||
    !activeInnings.currentBowlerId ||
    editingLineup;

  async function handleSaveLineup() {
    if (!selStrikerId || !selNonStrikerId || selStrikerId === selNonStrikerId) {
      setError("Please select two distinct batsmen.");
      return;
    }
    if (!selBowlerId) {
      setError("Please select a bowler.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.updateLineup(match.id, {
        action: "SET_LINEUP",
        strikerId: selStrikerId,
        nonStrikerId: selNonStrikerId,
        currentBowlerId: selBowlerId,
      });
      setEditingLineup(false);
      onMatchUpdated(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update lineup");
    } finally {
      setBusy(false);
    }
  }

  async function handleScoreRun(runValue: number) {
    setBusy(true);
    setError(null);
    try {
      let runsScored = 0;
      let extraRuns = 0;

      if (extraType === "NONE") {
        runsScored = runValue;
      } else if (extraType === "WIDE") {
        extraRuns = 1 + runValue;
      } else if (extraType === "NO_BALL") {
        extraRuns = 1;
        runsScored = runValue;
      } else if (extraType === "BYE" || extraType === "LEG_BYE") {
        extraRuns = runValue;
      }

      const res = await api.recordBall(match.id, {
        runsScored,
        extraType,
        extraRuns,
        isWicket: false,
      });
      setExtraType("NONE");
      onMatchUpdated(res.match);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record delivery"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordWicket() {
    setBusy(true);
    setError(null);
    try {
      let runsScored = 0;
      let extraRuns = 0;
      if (extraType === "WIDE") extraRuns = 1 + wicketRuns;
      else if (extraType === "NO_BALL") {
        extraRuns = 1;
        runsScored = wicketRuns;
      } else if (extraType === "BYE" || extraType === "LEG_BYE") {
        extraRuns = wicketRuns;
      } else {
        runsScored = wicketRuns;
      }

      const res = await api.recordBall(match.id, {
        runsScored,
        extraType,
        extraRuns,
        isWicket: true,
        wicketType,
        dismissedPlayerId: dismissedPlayerId || activeInnings.strikerId,
        fielderId: fielderId || null,
        nextBatsmanId: nextBatsmanId || null,
      });
      setShowWicketForm(false);
      setExtraType("NONE");
      setWicketRuns(0);
      setFielderId(0);
      onMatchUpdated(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record wicket");
    } finally {
      setBusy(false);
    }
  }

  async function handleSwapStrike() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.updateLineup(match.id, { action: "SWAP_STRIKE" });
      onMatchUpdated(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to swap strike");
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.undoLastBall(match.id);
      onMatchUpdated(res.match);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to undo last ball"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleEndInnings() {
    if (!confirm("End the current innings now?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.updateLineup(match.id, { action: "END_INNINGS" });
      onMatchUpdated(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to end innings");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-md border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
        <h2 className="text-sm font-bold text-zinc-900">Ball-by-Ball Scorer</h2>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSwapStrike}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Swap Strike
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setEditingLineup((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <UserCheck className="h-3.5 w-3.5" />
            Change Players
          </button>
          <button
            type="button"
            disabled={busy || (activeInnings.balls?.length ?? 0) === 0}
            onClick={handleUndo}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Undo Ball
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleEndInnings}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Flag className="h-3.5 w-3.5" />
            End Innings
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {needsPlayerSelection ? (
        <div className="space-y-4 rounded-md border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-xs font-semibold text-zinc-800">
            {!activeInnings.currentBowlerId
              ? "Over complete — select the bowler for the next over:"
              : !activeInnings.strikerId || !activeInnings.nonStrikerId
              ? "Select the incoming batsman:"
              : "Update active batsmen and bowler:"}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-600">
                Striker *
              </label>
              <select
                value={selStrikerId}
                onChange={(e) => setSelStrikerId(Number(e.target.value))}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value={0}>-- Select Striker --</option>
                {availableLineupBatsmen.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatPlayerName(p, activeInnings.battingTeam.createdByUserId)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-600">
                Non-Striker *
              </label>
              <select
                value={selNonStrikerId}
                onChange={(e) => setSelNonStrikerId(Number(e.target.value))}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value={0}>-- Select Non-Striker --</option>
                {availableLineupBatsmen.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatPlayerName(p, activeInnings.battingTeam.createdByUserId)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-600">
                Current Bowler *
              </label>
              <select
                value={selBowlerId}
                onChange={(e) => setSelBowlerId(Number(e.target.value))}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value={0}>-- Select Bowler --</option>
                {bowlingSquad.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatPlayerName(p, activeInnings.bowlingTeam.createdByUserId)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveLineup}
              className="rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
            >
              Confirm Players
            </button>
            {editingLineup && (
              <button
                type="button"
                onClick={() => setEditingLineup(false)}
                className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Extras Strip */}
          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-500">
              Delivery Type
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "NONE", label: "Fair Ball" },
                  { id: "WIDE", label: "Wide (WD)" },
                  { id: "NO_BALL", label: "No-Ball (NB)" },
                  { id: "BYE", label: "Bye (B)" },
                  { id: "LEG_BYE", label: "Leg-Bye (LB)" },
                ] as { id: ExtraType; label: string }[]
              ).map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setExtraType(ex.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                    extraType === ex.id
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          {/* Run Pad */}
          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-500">
              {extraType === "NONE"
                ? "Runs Scored"
                : extraType === "WIDE"
                ? "Additional Runs on Wide (+1 wide included)"
                : extraType === "NO_BALL"
                ? "Runs Off Bat on No-Ball (+1 NB included)"
                : `Runs (${extraType.replace("_", "-")})`}
            </span>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {[0, 1, 2, 3, 4, 5, 6].map((run) => {
                if (
                  (extraType === "BYE" || extraType === "LEG_BYE") &&
                  run === 0
                ) {
                  return null;
                }
                const isBoundary = run === 4 || run === 6;
                return (
                  <button
                    key={run}
                    type="button"
                    disabled={busy}
                    onClick={() => handleScoreRun(run)}
                    className={`flex h-12 flex-col items-center justify-center rounded-md border text-base font-bold tabular-nums disabled:opacity-50 ${
                      isBoundary
                        ? "border-[#14532d] bg-[#f0fdf4] text-[#14532d] hover:bg-[#14532d] hover:text-white"
                        : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100"
                    }`}
                  >
                    <span>{run === 0 ? "•" : run}</span>
                    <span className="text-[10px] font-normal text-zinc-500">
                      {extraType === "NONE"
                        ? run === 0
                          ? "Dot"
                          : run === 4
                          ? "Four"
                          : run === 6
                          ? "Six"
                          : "Runs"
                        : `+${run}`}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                disabled={busy}
                onClick={() => setShowWicketForm((v) => !v)}
                className={`col-span-2 flex h-12 items-center justify-center rounded-md border text-xs font-bold uppercase tracking-wide sm:col-span-1 ${
                  showWicketForm
                    ? "border-red-700 bg-red-700 text-white"
                    : "border-red-300 bg-red-50 text-red-700 hover:bg-red-700 hover:text-white"
                }`}
              >
                Wicket
              </button>
            </div>
          </div>

          {showWicketForm && (
            <div className="space-y-4 rounded-md border border-red-200 bg-red-50/50 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-red-800">
                Wicket Details
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs text-zinc-600">
                    Dismissal
                  </label>
                  <select
                    value={wicketType}
                    onChange={(e) =>
                      setWicketType(e.target.value as WicketType)
                    }
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                  >
                    <option value="CAUGHT">Caught</option>
                    <option value="BOWLED">Bowled</option>
                    <option value="LBW">LBW</option>
                    <option value="RUN_OUT">Run Out</option>
                    <option value="STUMPED">Stumped</option>
                    <option value="HIT_WICKET">Hit Wicket</option>
                    <option value="RETIRED_HURT">Retired Hurt</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-600">
                    Batsman Out
                  </label>
                  <select
                    value={dismissedPlayerId}
                    onChange={(e) =>
                      setDismissedPlayerId(Number(e.target.value))
                    }
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                  >
                    {activeInnings.striker && (
                      <option value={activeInnings.striker.id}>
                        {formatPlayerName(
                          activeInnings.striker,
                          activeInnings.battingTeam.createdByUserId
                        )}{" "}
                        (Striker)
                      </option>
                    )}
                    {activeInnings.nonStriker && (
                      <option value={activeInnings.nonStriker.id}>
                        {formatPlayerName(
                          activeInnings.nonStriker,
                          activeInnings.battingTeam.createdByUserId
                        )}{" "}
                        (Non-Striker)
                      </option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-600">
                    Fielder (optional)
                  </label>
                  <select
                    value={fielderId}
                    onChange={(e) => setFielderId(Number(e.target.value))}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                  >
                    <option value={0}>-- None --</option>
                    {bowlingSquad.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatPlayerName(p, activeInnings.bowlingTeam.createdByUserId)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-600">
                    Runs Completed
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={wicketRuns}
                    onChange={(e) => setWicketRuns(Number(e.target.value))}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-600">
                    Next Batsman
                  </label>
                  <select
                    value={nextBatsmanId}
                    onChange={(e) => setNextBatsmanId(Number(e.target.value))}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                  >
                    <option value={0}>-- Select Later / Last Wkt --</option>
                    {availableNextBatsmen.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatPlayerName(p, activeInnings.battingTeam.createdByUserId)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRecordWicket}
                  className="rounded-md bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  Confirm Wicket
                </button>
                <button
                  type="button"
                  onClick={() => setShowWicketForm(false)}
                  className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
