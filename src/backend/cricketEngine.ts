import { ExtraType, Prisma, WicketType } from "@prisma/client";
import { prisma } from "./prisma";

export interface RecordBallInput {
  matchId: number;
  runsScored: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  wicketType?: WicketType | null;
  dismissedPlayerId?: number | null;
  fielderId?: number | null;
  nextBatsmanId?: number | null;
  customCommentary?: string | null;
}

export function formatOvers(legalBalls: number): string {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

export function isLegalBallForExtra(extraType: ExtraType): boolean {
  return extraType !== "WIDE" && extraType !== "NO_BALL";
}

export function buildDismissalText(
  wicketType: WicketType,
  bowlerName: string,
  fielderName?: string | null
): string {
  switch (wicketType) {
    case "BOWLED":
      return `b ${bowlerName}`;
    case "LBW":
      return `lbw b ${bowlerName}`;
    case "CAUGHT":
      return fielderName ? `c ${fielderName} b ${bowlerName}` : `c & b ${bowlerName}`;
    case "STUMPED":
      return fielderName ? `st ${fielderName} b ${bowlerName}` : `st b ${bowlerName}`;
    case "RUN_OUT":
      return fielderName ? `run out (${fielderName})` : "run out";
    case "HIT_WICKET":
      return `hit wicket b ${bowlerName}`;
    case "RETIRED_HURT":
      return "retired hurt";
  }
}

export function buildAutoCommentary(params: {
  overLabel: string;
  bowlerName: string;
  batsmanName: string;
  runsScored: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  wicketType?: WicketType | null;
  fielderName?: string | null;
}): string {
  const {
    overLabel,
    bowlerName,
    batsmanName,
    runsScored,
    extraType,
    extraRuns,
    isWicket,
    wicketType,
    fielderName,
  } = params;

  const prefix = `${overLabel} ${bowlerName} to ${batsmanName},`;

  if (isWicket && wicketType) {
    if (wicketType === "RETIRED_HURT") {
      return `${prefix} retired hurt.`;
    }
    const detail = fielderName ? ` (${wicketType.replace("_", " ")} - ${fielderName})` : ` (${wicketType.replace("_", " ")})`;
    return `${prefix} OUT!${detail}`;
  }

  if (extraType === "WIDE") {
    return `${prefix} WIDE! (+${extraRuns})`;
  }
  if (extraType === "NO_BALL") {
    return runsScored > 0
      ? `${prefix} NO BALL + ${runsScored} run${runsScored === 1 ? "" : "s"}!`
      : `${prefix} NO BALL! (+${extraRuns})`;
  }
  if (extraType === "BYE") {
    return `${prefix} ${extraRuns} bye${extraRuns === 1 ? "" : "s"}.`;
  }
  if (extraType === "LEG_BYE") {
    return `${prefix} ${extraRuns} leg bye${extraRuns === 1 ? "" : "s"}.`;
  }

  if (runsScored === 0) return `${prefix} no run.`;
  if (runsScored === 4) return `${prefix} FOUR runs!`;
  if (runsScored === 6) return `${prefix} SIX! Massive hit!`;
  return `${prefix} ${runsScored} run${runsScored === 1 ? "" : "s"}.`;
}

/**
 * Ensures BattingScore row exists for a player in an innings.
 */
async function ensureBattingScore(
  tx: Prisma.TransactionClient,
  inningsId: number,
  playerId: number
) {
  const existing = await tx.battingScore.findUnique({
    where: { inningsId_playerId: { inningsId, playerId } },
  });
  if (existing) return existing;

  const count = await tx.battingScore.count({ where: { inningsId } });
  return tx.battingScore.create({
    data: {
      inningsId,
      playerId,
      battingOrder: count + 1,
    },
  });
}

/**
 * Ensures BowlingScore row exists for a player in an innings.
 */
async function ensureBowlingScore(
  tx: Prisma.TransactionClient,
  inningsId: number,
  playerId: number
) {
  const existing = await tx.bowlingScore.findUnique({
    where: { inningsId_playerId: { inningsId, playerId } },
  });
  if (existing) return existing;

  const count = await tx.bowlingScore.count({ where: { inningsId } });
  return tx.bowlingScore.create({
    data: {
      inningsId,
      playerId,
      bowlingOrder: count + 1,
    },
  });
}

/**
 * Rebuilds innings totals, batting_scores, and bowling_scores from the balls log.
 * Keeps Undo 100% deterministic with zero stat drift.
 */
export async function recomputeInningsFromBalls(
  tx: Prisma.TransactionClient,
  inningsId: number
) {
  const balls = await tx.ball.findMany({
    where: { inningsId },
    orderBy: { sequenceNumber: "asc" },
    include: {
      bowler: true,
      fielder: true,
    },
  });

  // Reset batting & bowling tables for this innings, keeping batting/bowling order if they still have balls or are on crease
  const innings = await tx.innings.findUniqueOrThrow({ where: { id: inningsId } });
  const existingBatting = await tx.battingScore.findMany({
    where: { inningsId },
    orderBy: { battingOrder: "asc" },
  });
  const existingBowling = await tx.bowlingScore.findMany({
    where: { inningsId },
    orderBy: { bowlingOrder: "asc" },
  });

  await tx.battingScore.deleteMany({ where: { inningsId } });
  await tx.bowlingScore.deleteMany({ where: { inningsId } });

  const batOrderMap = new Map<number, number>();
  existingBatting.forEach((b, idx) => batOrderMap.set(b.playerId, idx + 1));

  const bowlOrderMap = new Map<number, number>();
  existingBowling.forEach((b, idx) => bowlOrderMap.set(b.playerId, idx + 1));

  type BatAcc = {
    playerId: number;
    battingOrder: number;
    runs: number;
    ballsFaced: number;
    fours: number;
    sixes: number;
    isOut: boolean;
    dismissalType: WicketType | null;
    dismissalText: string | null;
    bowlerId: number | null;
    fielderId: number | null;
  };

  type BowlAcc = {
    playerId: number;
    bowlingOrder: number;
    legalBalls: number;
    maidens: number;
    runsConceded: number;
    wickets: number;
    wides: number;
    noBalls: number;
  };

  const batMap = new Map<number, BatAcc>();
  const bowlMap = new Map<number, BowlAcc>();

  const getBat = (playerId: number): BatAcc => {
    let entry = batMap.get(playerId);
    if (!entry) {
      entry = {
        playerId,
        battingOrder: batOrderMap.get(playerId) ?? batMap.size + 1,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissalType: null,
        dismissalText: null,
        bowlerId: null,
        fielderId: null,
      };
      batMap.set(playerId, entry);
    }
    return entry;
  };

  const getBowl = (playerId: number): BowlAcc => {
    let entry = bowlMap.get(playerId);
    if (!entry) {
      entry = {
        playerId,
        bowlingOrder: bowlOrderMap.get(playerId) ?? bowlMap.size + 1,
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
      };
      bowlMap.set(playerId, entry);
    }
    return entry;
  };

  // Ensure active striker/non-striker/bowler keep their scorecards if already selected
  if (innings.strikerId) getBat(innings.strikerId);
  if (innings.nonStrikerId) getBat(innings.nonStrikerId);
  if (innings.currentBowlerId) getBowl(innings.currentBowlerId);

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;

  // Track runs conceded per over per bowler for maiden calculation
  const overStats = new Map<
    number,
    { bowlerId: number; legalBalls: number; bowlerRuns: number }
  >();

  for (const ball of balls) {
    const bat = getBat(ball.batsmanId);
    getBat(ball.nonStrikerId);
    const bowl = getBowl(ball.bowlerId);

    totalRuns += ball.runsScored + ball.extraRuns;

    if (ball.isLegalDelivery) {
      legalBalls += 1;
      bowl.legalBalls += 1;
    }

    if (ball.extraType !== "WIDE") {
      bat.ballsFaced += 1;
    }

    bat.runs += ball.runsScored;
    if (ball.runsScored === 4) bat.fours += 1;
    if (ball.runsScored === 6) bat.sixes += 1;

    let bowlerRunsOnBall = 0;
    if (ball.extraType === "NONE") {
      bowlerRunsOnBall = ball.runsScored;
    } else if (ball.extraType === "WIDE") {
      wides += ball.extraRuns;
      bowl.wides += 1;
      bowlerRunsOnBall = ball.extraRuns;
    } else if (ball.extraType === "NO_BALL") {
      noBalls += ball.extraRuns;
      bowl.noBalls += 1;
      bowlerRunsOnBall = ball.runsScored + ball.extraRuns;
    } else if (ball.extraType === "BYE") {
      byes += ball.extraRuns;
      bowlerRunsOnBall = 0;
    } else if (ball.extraType === "LEG_BYE") {
      legByes += ball.extraRuns;
      bowlerRunsOnBall = 0;
    }

    bowl.runsConceded += bowlerRunsOnBall;

    const overEntry = overStats.get(ball.overNumber) ?? {
      bowlerId: ball.bowlerId,
      legalBalls: 0,
      bowlerRuns: 0,
    };
    if (ball.isLegalDelivery) overEntry.legalBalls += 1;
    overEntry.bowlerRuns += bowlerRunsOnBall;
    overStats.set(ball.overNumber, overEntry);

    if (ball.isWicket && ball.wicketType) {
      const dismissedId = ball.dismissedPlayerId ?? ball.batsmanId;
      const dismissedBat = getBat(dismissedId);
      dismissedBat.isOut = ball.wicketType !== "RETIRED_HURT";
      dismissedBat.dismissalType = ball.wicketType;
      dismissedBat.dismissalText = buildDismissalText(
        ball.wicketType,
        ball.bowler.name,
        ball.fielder?.name
      );
      dismissedBat.bowlerId =
        ball.wicketType === "RUN_OUT" || ball.wicketType === "RETIRED_HURT"
          ? null
          : ball.bowlerId;
      dismissedBat.fielderId = ball.fielderId;

      if (ball.wicketType !== "RETIRED_HURT") {
        totalWickets += 1;
      }

      if (
        ball.wicketType !== "RUN_OUT" &&
        ball.wicketType !== "RETIRED_HURT"
      ) {
        bowl.wickets += 1;
      }
    }
  }

  for (const ov of overStats.values()) {
    if (ov.legalBalls === 6 && ov.bowlerRuns === 0) {
      const bowl = bowlMap.get(ov.bowlerId);
      if (bowl) bowl.maidens += 1;
    }
  }

  // Re-normalize battingOrder & bowlingOrder sequentially
  const sortedBats = Array.from(batMap.values()).sort(
    (a, b) => a.battingOrder - b.battingOrder
  );
  if (sortedBats.length > 0) {
    await tx.battingScore.createMany({
      data: sortedBats.map((b, idx) => ({
        inningsId,
        playerId: b.playerId,
        battingOrder: idx + 1,
        runs: b.runs,
        ballsFaced: b.ballsFaced,
        fours: b.fours,
        sixes: b.sixes,
        isOut: b.isOut,
        dismissalType: b.dismissalType,
        dismissalText: b.dismissalText,
        bowlerId: b.bowlerId,
        fielderId: b.fielderId,
      })),
    });
  }

  const sortedBowls = Array.from(bowlMap.values()).sort(
    (a, b) => a.bowlingOrder - b.bowlingOrder
  );
  if (sortedBowls.length > 0) {
    await tx.bowlingScore.createMany({
      data: sortedBowls.map((b, idx) => ({
        inningsId,
        playerId: b.playerId,
        bowlingOrder: idx + 1,
        legalBalls: b.legalBalls,
        maidens: b.maidens,
        runsConceded: b.runsConceded,
        wickets: b.wickets,
        wides: b.wides,
        noBalls: b.noBalls,
      })),
    });
  }

  return tx.innings.update({
    where: { id: inningsId },
    data: {
      totalRuns,
      totalWickets,
      legalBalls,
      wides,
      noBalls,
      byes,
      legByes,
    },
  });
}

export async function recordBallDelivery(input: RecordBallInput) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: input.matchId },
      include: {
        teamA: true,
        teamB: true,
        innings: {
          orderBy: { inningsNumber: "asc" },
        },
      },
    });

    if (!match) throw new Error("Match not found");
    if (match.status !== "LIVE") {
      throw new Error(`Cannot score when match status is ${match.status}`);
    }

    const activeInnings = match.innings.find(
      (i) => i.inningsNumber === match.currentInningsNumber
    );
    if (!activeInnings) throw new Error("Active innings not found");
    if (activeInnings.isCompleted) {
      throw new Error("Current innings is already completed");
    }
    if (
      !activeInnings.strikerId ||
      !activeInnings.nonStrikerId ||
      !activeInnings.currentBowlerId
    ) {
      throw new Error(
        "Striker, non-striker, and current bowler must be selected before scoring"
      );
    }

    const striker = await tx.player.findUniqueOrThrow({
      where: { id: activeInnings.strikerId },
    });
    const bowler = await tx.player.findUniqueOrThrow({
      where: { id: activeInnings.currentBowlerId },
    });
    const fielder = input.fielderId
      ? await tx.player.findUnique({ where: { id: input.fielderId } })
      : null;

    await ensureBattingScore(tx, activeInnings.id, activeInnings.strikerId);
    await ensureBattingScore(tx, activeInnings.id, activeInnings.nonStrikerId);
    await ensureBowlingScore(tx, activeInnings.id, activeInnings.currentBowlerId);

    const isLegalDelivery = isLegalBallForExtra(input.extraType);
    const currentOverNumber = Math.floor(activeInnings.legalBalls / 6) + 1;

    const lastBall = await tx.ball.findFirst({
      where: { inningsId: activeInnings.id },
      orderBy: { sequenceNumber: "desc" },
    });
    const nextSequence = (lastBall?.sequenceNumber ?? 0) + 1;

    const ballsInThisOver = await tx.ball.count({
      where: { inningsId: activeInnings.id, overNumber: currentOverNumber },
    });

    const newLegalBalls = activeInnings.legalBalls + (isLegalDelivery ? 1 : 0);
    const overLabel = isLegalDelivery
      ? `${Math.floor((newLegalBalls - 1) / 6)}.${((newLegalBalls - 1) % 6) + 1}`
      : formatOvers(activeInnings.legalBalls);

    const commentary =
      input.customCommentary?.trim() ||
      buildAutoCommentary({
        overLabel,
        bowlerName: bowler.name,
        batsmanName: striker.name,
        runsScored: input.runsScored,
        extraType: input.extraType,
        extraRuns: input.extraRuns,
        isWicket: input.isWicket,
        wicketType: input.wicketType,
        fielderName: fielder?.name,
      });

    const dismissedPlayerId = input.isWicket
      ? input.dismissedPlayerId ?? activeInnings.strikerId
      : null;

    await tx.ball.create({
      data: {
        inningsId: activeInnings.id,
        sequenceNumber: nextSequence,
        overNumber: currentOverNumber,
        ballInOver: ballsInThisOver + 1,
        isLegalDelivery,
        batsmanId: activeInnings.strikerId,
        nonStrikerId: activeInnings.nonStrikerId,
        bowlerId: activeInnings.currentBowlerId,
        runsScored: input.runsScored,
        extraRuns: input.extraRuns,
        extraType: input.extraType,
        isWicket: input.isWicket,
        wicketType: input.isWicket ? input.wicketType ?? "BOWLED" : null,
        dismissedPlayerId,
        fielderId: input.fielderId ?? null,
        prevStrikerId: activeInnings.strikerId,
        prevNonStrikerId: activeInnings.nonStrikerId,
        prevBowlerId: activeInnings.currentBowlerId,
        commentary,
      },
    });

    // Recompute totals cleanly from balls
    const updatedInnings = await recomputeInningsFromBalls(tx, activeInnings.id);

    // Determine new striker / non-striker / bowler
    let nextStrikerId: number | null = activeInnings.strikerId;
    let nextNonStrikerId: number | null = activeInnings.nonStrikerId;
    let nextBowlerId: number | null = activeInnings.currentBowlerId;

    // Physical runs ran by batsmen to determine strike rotation
    let runsRan = 0;
    if (input.extraType === "NONE") runsRan = input.runsScored;
    else if (input.extraType === "BYE" || input.extraType === "LEG_BYE")
      runsRan = input.extraRuns;
    else if (input.extraType === "NO_BALL")
      runsRan = input.runsScored + Math.max(0, input.extraRuns - 1);
    else if (input.extraType === "WIDE")
      runsRan = Math.max(0, input.extraRuns - 1);

    if (runsRan % 2 === 1) {
      const temp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = temp;
    }

    if (input.isWicket && dismissedPlayerId) {
      if (dismissedPlayerId === nextStrikerId) {
        nextStrikerId = input.nextBatsmanId ?? null;
      } else if (dismissedPlayerId === nextNonStrikerId) {
        nextNonStrikerId = input.nextBatsmanId ?? null;
      }
      if (input.nextBatsmanId) {
        await ensureBattingScore(tx, activeInnings.id, input.nextBatsmanId);
      }
    }

    // Check innings & match completion
    const maxBalls = match.totalOvers * 6;
    const battingTeamPlayerCount = await tx.player.count({
      where: { teamId: activeInnings.battingTeamId },
    });
    const maxWickets = Math.max(1, Math.min(10, battingTeamPlayerCount - 1));

    const targetReached =
      activeInnings.inningsNumber === 2 &&
      activeInnings.targetRuns !== null &&
      updatedInnings.totalRuns >= activeInnings.targetRuns;
    const allOut = updatedInnings.totalWickets >= maxWickets;
    const oversFinished = updatedInnings.legalBalls >= maxBalls;

    const inningsEnded = targetReached || allOut || oversFinished;

    // End of over strike swap & bowler reset (if innings still going)
    if (!inningsEnded && isLegalDelivery && updatedInnings.legalBalls % 6 === 0) {
      const temp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = temp;
      nextBowlerId = null;
    }

    await tx.innings.update({
      where: { id: activeInnings.id },
      data: {
        strikerId: inningsEnded ? null : nextStrikerId,
        nonStrikerId: inningsEnded ? null : nextNonStrikerId,
        currentBowlerId: inningsEnded ? null : nextBowlerId,
        isCompleted: inningsEnded,
      },
    });

    if (inningsEnded) {
      if (activeInnings.inningsNumber === 1) {
        await tx.match.update({
          where: { id: match.id },
          data: { status: "INNINGS_BREAK" },
        });
      } else {
        const battingTeam =
          activeInnings.battingTeamId === match.teamAId
            ? match.teamA
            : match.teamB;
        const bowlingTeam =
          activeInnings.bowlingTeamId === match.teamAId
            ? match.teamA
            : match.teamB;
        const target = activeInnings.targetRuns ?? 0;

        let winnerTeamId: number | null = null;
        let resultSummary = "Match Tied";

        if (updatedInnings.totalRuns >= target) {
          winnerTeamId = battingTeam.id;
          const wicketsLeft = Math.max(1, maxWickets - updatedInnings.totalWickets);
          resultSummary = `${battingTeam.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
        } else if (updatedInnings.totalRuns < target - 1) {
          winnerTeamId = bowlingTeam.id;
          const runMargin = target - 1 - updatedInnings.totalRuns;
          resultSummary = `${bowlingTeam.name} won by ${runMargin} run${runMargin === 1 ? "" : "s"}`;
        }

        await tx.match.update({
          where: { id: match.id },
          data: {
            status: "COMPLETED",
            winnerTeamId,
            resultSummary,
          },
        });
      }
    }

    return match.id;
  });
}

export async function undoLastBall(matchId: number) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: { innings: { orderBy: { inningsNumber: "asc" } } },
    });
    if (!match) throw new Error("Match not found");

    const activeInnings = match.innings.find(
      (i) => i.inningsNumber === match.currentInningsNumber
    );
    if (!activeInnings) throw new Error("Active innings not found");

    const lastBall = await tx.ball.findFirst({
      where: { inningsId: activeInnings.id },
      orderBy: { sequenceNumber: "desc" },
    });
    if (!lastBall) {
      throw new Error("No deliveries to undo in the current innings");
    }

    await tx.ball.delete({ where: { id: lastBall.id } });

    await tx.innings.update({
      where: { id: activeInnings.id },
      data: {
        strikerId: lastBall.prevStrikerId,
        nonStrikerId: lastBall.prevNonStrikerId,
        currentBowlerId: lastBall.prevBowlerId,
        isCompleted: false,
      },
    });

    await recomputeInningsFromBalls(tx, activeInnings.id);

    await tx.match.update({
      where: { id: match.id },
      data: {
        status: "LIVE",
        winnerTeamId: null,
        resultSummary: null,
      },
    });

    return match.id;
  });
}
