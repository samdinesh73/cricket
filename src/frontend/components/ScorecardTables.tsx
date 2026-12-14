"use client";

import { useEffect, useRef, useState } from "react";
import {
  calcEconomy,
  calcRunRate,
  calcStrikeRate,
  formatOvers,
  formatPlayerName,
} from "@/frontend/formatters";
import { Ball, Innings, Match } from "@/frontend/types";
import { PlayerThumb } from "./Avatar";
import { BallBadge } from "./BallBadge";

type Tab = "SCORECARD" | "OVERS" | "COMMENTARY";

export function ScorecardTables({ match }: { match: Match }) {
  const [activeTab, setActiveTab] = useState<Tab>("SCORECARD");
  const [selectedInningsIdx, setSelectedInningsIdx] = useState<number>(
    Math.max(0, match.innings.length - 1)
  );
  const prevInningsCountRef = useRef(match.innings.length);

  useEffect(() => {
    if (match.innings.length > prevInningsCountRef.current) {
      setSelectedInningsIdx(match.innings.length - 1);
    }
    prevInningsCountRef.current = match.innings.length;
  }, [match.innings.length]);

  const inningsList = match.innings;
  const activeInnings: Innings | undefined =
    inningsList[selectedInningsIdx] ?? inningsList[0];

  if (!activeInnings) {
    return (
      <div className="rounded-md border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        No innings data recorded yet.
      </div>
    );
  }

  const balls = activeInnings.balls ?? [];

  const overMap = new Map<number, Ball[]>();
  for (const b of balls) {
    const arr = overMap.get(b.overNumber) ?? [];
    arr.push(b);
    overMap.set(b.overNumber, arr);
  }
  const overGroups = Array.from(overMap.entries()).sort((a, b) => b[0] - a[0]);

  const fowEntries: {
    wicketNum: number;
    scoreAtWicket: number;
    overLabel: string;
    playerName: string;
  }[] = [];
  let runningScore = 0;
  let runningLegal = 0;
  let wicketCounter = 0;
  for (const b of balls) {
    runningScore += b.runsScored + b.extraRuns;
    if (b.isLegalDelivery) runningLegal += 1;
    if (b.isWicket && b.wicketType !== "RETIRED_HURT") {
      wicketCounter += 1;
      fowEntries.push({
        wicketNum: wicketCounter,
        scoreAtWicket: runningScore,
        overLabel: formatOvers(runningLegal),
        playerName: formatPlayerName(
          b.dismissedPlayer ?? b.batsman,
          activeInnings.battingTeam.createdByUserId
        ),
      });
    }
  }

  const extrasTotal =
    activeInnings.wides +
    activeInnings.noBalls +
    activeInnings.byes +
    activeInnings.legByes;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {inningsList.map((inn, idx) => (
            <button
              key={inn.id}
              type="button"
              onClick={() => setSelectedInningsIdx(idx)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                activeInnings.id === inn.id
                  ? "border-[#14532d] bg-[#14532d] text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {inn.inningsNumber === 1 ? "1st Innings:" : "2nd Innings:"}{" "}
              {inn.battingTeam.shortName} ({inn.totalRuns}/{inn.totalWickets})
            </button>
          ))}
        </div>

        <div className="flex gap-1">
          {(
            [
              { id: "SCORECARD", label: "Scorecard" },
              { id: "OVERS", label: "Overs" },
              { id: "COMMENTARY", label: "Ball Log" },
            ] as { id: Tab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === t.id
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "SCORECARD" && (
        <div className="space-y-5">
          {/* Batting Table */}
          <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
              <h3 className="text-sm font-bold text-zinc-900">
                {activeInnings.battingTeam.name} Batting
              </h3>
              <span className="text-xs font-semibold tabular-nums text-zinc-700">
                {activeInnings.totalRuns}/{activeInnings.totalWickets} (
                {formatOvers(activeInnings.legalBalls)} ov · RR{" "}
                {calcRunRate(activeInnings.totalRuns, activeInnings.legalBalls)}
                )
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-2">Batsman</th>
                    <th className="px-4 py-2">Dismissal</th>
                    <th className="px-3 py-2 text-right">R</th>
                    <th className="px-3 py-2 text-right">B</th>
                    <th className="px-3 py-2 text-right">4s</th>
                    <th className="px-3 py-2 text-right">6s</th>
                    <th className="px-4 py-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {(activeInnings.battingScores ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-6 text-center text-zinc-500"
                      >
                        No batting records yet.
                      </td>
                    </tr>
                  ) : (
                    (activeInnings.battingScores ?? []).map((b) => {
                      const isStriker = activeInnings.strikerId === b.playerId;
                      const isNonStriker =
                        activeInnings.nonStrikerId === b.playerId;
                      return (
                        <tr
                          key={b.id}
                          className={
                            isStriker ? "bg-zinc-50" : "hover:bg-zinc-50"
                          }
                        >
                          <td className="px-4 py-2.5 font-semibold text-zinc-900">
                            <div className="flex items-center gap-2">
                              <PlayerThumb
                                name={b.player.name}
                                imageUrl={b.player.imageUrl}
                                size="xs"
                              />
                              <span>
                                {formatPlayerName(
                                  b.player,
                                  activeInnings.battingTeam.createdByUserId
                                )}
                                {isStriker && (
                                  <span className="ml-1 text-[#14532d]">*</span>
                                )}
                                {isNonStriker && (
                                  <span className="ml-1.5 text-xs font-normal text-zinc-500">
                                    (not out)
                                  </span>
                                )}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-zinc-500">
                            {b.isOut
                              ? b.dismissalText ?? b.dismissalType
                              : b.dismissalType === "RETIRED_HURT"
                              ? "retired hurt"
                              : "not out"}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-zinc-900">
                            {b.runs}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-600">
                            {b.ballsFaced}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-600">
                            {b.fours}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-600">
                            {b.sixes}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-600">
                            {calcStrikeRate(b.runs, b.ballsFaced)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs">
              <div className="text-zinc-600">
                <span className="font-semibold text-zinc-900">Extras:</span>{" "}
                <span className="tabular-nums font-bold">{extrasTotal}</span>{" "}
                <span className="text-zinc-500">
                  (wd {activeInnings.wides}, nb {activeInnings.noBalls}, b{" "}
                  {activeInnings.byes}, lb {activeInnings.legByes})
                </span>
              </div>
              <div className="font-bold tabular-nums text-zinc-900">
                Total: {activeInnings.totalRuns}/{activeInnings.totalWickets} (
                {formatOvers(activeInnings.legalBalls)} Ov)
              </div>
            </div>

            {fowEntries.length > 0 && (
              <div className="border-t border-zinc-200 px-4 py-2.5 text-xs text-zinc-600">
                <span className="font-semibold text-zinc-900">
                  Fall of Wickets:{" "}
                </span>
                {fowEntries.map((f, idx) => (
                  <span key={f.wicketNum}>
                    {idx > 0 && ", "}
                    {f.scoreAtWicket}-{f.wicketNum} ({f.playerName},{" "}
                    {f.overLabel} ov)
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Bowling Table */}
          <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
              <h3 className="text-sm font-bold text-zinc-900">
                {activeInnings.bowlingTeam.name} Bowling
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-2">Bowler</th>
                    <th className="px-3 py-2 text-right">O</th>
                    <th className="px-3 py-2 text-right">M</th>
                    <th className="px-3 py-2 text-right">R</th>
                    <th className="px-3 py-2 text-right">W</th>
                    <th className="px-3 py-2 text-right">Econ</th>
                    <th className="px-3 py-2 text-right">WD</th>
                    <th className="px-4 py-2 text-right">NB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {(activeInnings.bowlingScores ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-6 text-center text-zinc-500"
                      >
                        No bowling figures recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (activeInnings.bowlingScores ?? []).map((bw) => {
                      const isCurrent =
                        activeInnings.currentBowlerId === bw.playerId;
                      return (
                        <tr
                          key={bw.id}
                          className={
                            isCurrent ? "bg-zinc-50" : "hover:bg-zinc-50"
                          }
                        >
                          <td className="px-4 py-2.5 font-semibold text-zinc-900">
                            <div className="flex items-center gap-2">
                              <PlayerThumb
                                name={bw.player.name}
                                imageUrl={bw.player.imageUrl}
                                size="xs"
                              />
                              <span>
                                {formatPlayerName(
                                  bw.player,
                                  activeInnings.bowlingTeam.createdByUserId
                                )}
                                {isCurrent && (
                                  <span className="ml-1 text-[#14532d]">*</span>
                                )}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                            {formatOvers(bw.legalBalls)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                            {bw.maidens}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                            {bw.runsConceded}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-zinc-900">
                            {bw.wickets}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-600">
                            {calcEconomy(bw.runsConceded, bw.legalBalls)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-zinc-500">
                            {bw.wides}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-zinc-500">
                            {bw.noBalls}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "OVERS" && (
        <div className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
          {overGroups.length === 0 ? (
            <p className="p-6 text-center text-sm text-zinc-500">
              No overs bowled yet.
            </p>
          ) : (
            overGroups.map(([overNum, overBalls]) => {
              const overRuns = overBalls.reduce(
                (sum, b) => sum + b.runsScored + b.extraRuns,
                0
              );
              const overWickets = overBalls.filter(
                (b) => b.isWicket && b.wicketType !== "RETIRED_HURT"
              ).length;
              const bowlerName = overBalls[0]?.bowler
                ? formatPlayerName(
                    overBalls[0].bowler,
                    activeInnings.bowlingTeam.createdByUserId
                  )
                : "";
              return (
                <div
                  key={overNum}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-zinc-900">
                        Over {overNum}
                      </span>
                      <span className="text-zinc-400">·</span>
                      <span className="font-medium text-zinc-700">
                        {bowlerName}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {overRuns} run{overRuns === 1 ? "" : "s"},{" "}
                      {overWickets} wicket{overWickets === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {overBalls.map((b) => (
                      <BallBadge key={b.id} ball={b} />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === "COMMENTARY" && (
        <div className="divide-y divide-zinc-100 rounded-md border border-zinc-200 bg-white">
          {balls.length === 0 ? (
            <p className="p-6 text-center text-sm text-zinc-500">
              No deliveries recorded yet.
            </p>
          ) : (
            [...balls].reverse().map((b) => (
              <div key={b.id} className="flex items-start gap-3 px-4 py-3">
                <BallBadge ball={b} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-zinc-800">{b.commentary}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Over {b.overNumber}, Ball {b.ballInOver}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
