import {
  calcEconomy,
  calcRunRate,
  calcStrikeRate,
  formatOvers,
  formatPlayerName,
  getBallBadge,
} from "./formatters";
import { Ball, Match } from "./types";

type JsPdfWithTable = InstanceType<typeof import("jspdf").jsPDF> & {
  lastAutoTable?: { finalY: number };
};

function sanitizeFilename(title: string, id: number): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${slug || "match"}-${id}-result.pdf`;
}

export async function downloadMatchResultPdf(match: Match): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as JsPdfWithTable;

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm
  let y = 14;

  const appName =
    process.env.NEXT_PUBLIC_APP_NAME ?? "CricPulse Live Scorer";

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  // Top thin accent bar
  doc.setFillColor(20, 83, 45);
  doc.rect(margin, y, contentWidth, 1.2, "F");
  y += 6;

  // Brand + Format eyebrow
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(20, 83, 45);
  doc.text(appName.toUpperCase(), margin, y);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(113, 113, 122);
  doc.text(
    `${match.matchType} · ${match.totalOvers} Overs · ${match.status}`,
    pageWidth - margin,
    y,
    { align: "right" }
  );
  y += 6.5;

  // Match Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(24, 24, 27);
  doc.text(match.title, margin, y);
  y += 5.5;

  // Venue + Toss subline
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(82, 82, 91);
  const subParts: string[] = [];
  if (match.venue) subParts.push(match.venue);
  if (match.tossWinner) {
    subParts.push(
      `Toss: ${match.tossWinner.name} (${match.tossDecision?.toLowerCase()} first)`
    );
  }
  if (subParts.length > 0) {
    doc.text(subParts.join("  ·  "), margin, y);
    y += 6;
  } else {
    y += 2;
  }

  // Result Callout Banner
  if (match.resultSummary) {
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(margin, y, contentWidth, 10, 1.5, 1.5, "FD");
    doc.setFillColor(20, 83, 45);
    doc.rect(margin, y, 1.8, 10, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(20, 83, 45);
    doc.text(match.resultSummary, margin + 5, y + 6.4);
    y += 14;
  }

  // Compact Score Summary Cards (Side by side when 2 innings)
  if (match.innings.length > 0) {
    const gap = 4;
    const cardW =
      match.innings.length === 2 ? (contentWidth - gap) / 2 : contentWidth;
    const cardH = 18;

    match.innings.forEach((inn, idx) => {
      const cardX = margin + idx * (cardW + gap);
      doc.setFillColor(250, 250, 250);
      doc.setDrawColor(228, 228, 231);
      doc.roundedRect(cardX, y, cardW, cardH, 1.5, 1.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(113, 113, 122);
      doc.text(
        inn.inningsNumber === 1 ? "1ST INNINGS" : "2ND INNINGS",
        cardX + 4,
        y + 5.5
      );

      doc.setFontSize(10);
      doc.setTextColor(24, 24, 27);
      doc.text(
        `${inn.battingTeam.name} (${inn.battingTeam.shortName})`,
        cardX + 4,
        y + 11.5
      );

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(
        `${inn.totalRuns}/${inn.totalWickets}`,
        cardX + cardW - 4,
        y + 10.5,
        { align: "right" }
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(82, 82, 91);
      doc.text(
        `${formatOvers(inn.legalBalls)}/${match.totalOvers} ov · RR ${calcRunRate(
          inn.totalRuns,
          inn.legalBalls
        )}`,
        cardX + cardW - 4,
        y + 15.2,
        { align: "right" }
      );
    });

    y += cardH + 9;
  }

  // Per-Innings Detailed Sections
  for (const inn of match.innings) {
    ensureSpace(46);

    // Clean Innings Header Strip
    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y, contentWidth, 8.5, "F");
    doc.setFillColor(20, 83, 45);
    doc.rect(margin, y, 2, 8.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27);
    doc.text(
      `${inn.inningsNumber === 1 ? "1st" : "2nd"} Innings — ${inn.battingTeam.name}`,
      margin + 5,
      y + 5.8
    );

    doc.text(
      `${inn.totalRuns}/${inn.totalWickets} (${formatOvers(inn.legalBalls)} ov)`,
      pageWidth - margin - 3,
      y + 5.8,
      { align: "right" }
    );
    y += 11;

    // Batting Table (Clean horizontal rules, aligned headers & numbers)
    const batRows = (inn.battingScores ?? []).map((b) => [
      formatPlayerName(b.player, inn.battingTeam.createdByUserId),
      b.isOut
        ? b.dismissalText ?? b.dismissalType ?? "out"
        : b.dismissalType === "RETIRED_HURT"
        ? "retired hurt"
        : "not out",
      String(b.runs),
      String(b.ballsFaced),
      String(b.fours),
      String(b.sixes),
      calcStrikeRate(b.runs, b.ballsFaced),
    ]);

    const batNumericCols = new Set([2, 3, 4, 5, 6]);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "plain",
      styles: {
        fontSize: 8.5,
        cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
        textColor: [24, 24, 27],
        lineColor: [228, 228, 231],
        lineWidth: { bottom: 0.2 },
      },
      headStyles: {
        fillColor: [250, 250, 250],
        textColor: [82, 82, 91],
        fontStyle: "bold",
        fontSize: 7.5,
        lineWidth: { top: 0.3, bottom: 0.4 },
        lineColor: [212, 212, 216],
      },
      columnStyles: {
        0: { cellWidth: 48, fontStyle: "bold" },
        1: { cellWidth: 62, textColor: [82, 82, 91] },
        2: { cellWidth: 13, halign: "right", fontStyle: "bold" },
        3: { cellWidth: 13, halign: "right" },
        4: { cellWidth: 13, halign: "right" },
        5: { cellWidth: 13, halign: "right" },
        6: { cellWidth: 20, halign: "right" },
      },
      didParseCell(data) {
        if (data.section === "head" && batNumericCols.has(data.column.index)) {
          data.cell.styles.halign = "right";
        }
      },
      head: [["BATSMAN", "DISMISSAL", "R", "B", "4S", "6S", "SR"]],
      body:
        batRows.length > 0
          ? batRows
          : [["No batting records", "-", "0", "0", "0", "0", "0.0"]],
    });

    y = (doc.lastAutoTable?.finalY ?? y) + 3.5;

    // Extras & Total bar
    const extrasTotal = inn.wides + inn.noBalls + inn.byes + inn.legByes;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(63, 63, 70);
    doc.text(
      `Extras: ${extrasTotal} (wd ${inn.wides}, nb ${inn.noBalls}, b ${inn.byes}, lb ${inn.legByes})`,
      margin + 2.5,
      y + 1
    );
    doc.setFont("helvetica", "bold");
    doc.setTextColor(24, 24, 27);
    doc.text(
      `Total: ${inn.totalRuns}/${inn.totalWickets} (${formatOvers(inn.legalBalls)} Ov · RR ${calcRunRate(
        inn.totalRuns,
        inn.legalBalls
      )})`,
      pageWidth - margin - 2.5,
      y + 1,
      { align: "right" }
    );
    y += 5;

    // Fall of Wickets
    const fowEntries: string[] = [];
    let runningScore = 0;
    let runningLegal = 0;
    let wicketCounter = 0;
    for (const b of inn.balls ?? []) {
      runningScore += b.runsScored + b.extraRuns;
      if (b.isLegalDelivery) runningLegal += 1;
      if (b.isWicket && b.wicketType !== "RETIRED_HURT") {
        wicketCounter += 1;
        const pname = formatPlayerName(
          b.dismissedPlayer ?? b.batsman,
          inn.battingTeam.createdByUserId
        );
        fowEntries.push(
          `${runningScore}-${wicketCounter} (${pname}, ${formatOvers(runningLegal)} ov)`
        );
      }
    }

    if (fowEntries.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(82, 82, 91);
      const fowLines = doc.splitTextToSize(
        `Fall of Wickets: ${fowEntries.join(" · ")}`,
        contentWidth - 5
      ) as string[];
      doc.text(fowLines, margin + 2.5, y);
      y += fowLines.length * 3.8 + 3;
    } else {
      y += 2;
    }

    // Bowling Table
    ensureSpace(26);
    const bowlRows = (inn.bowlingScores ?? []).map((bw) => [
      formatPlayerName(bw.player, inn.bowlingTeam.createdByUserId),
      formatOvers(bw.legalBalls),
      String(bw.maidens),
      String(bw.runsConceded),
      String(bw.wickets),
      calcEconomy(bw.runsConceded, bw.legalBalls),
      String(bw.wides),
      String(bw.noBalls),
    ]);

    const bowlNumericCols = new Set([1, 2, 3, 4, 5, 6, 7]);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "plain",
      styles: {
        fontSize: 8.5,
        cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
        textColor: [24, 24, 27],
        lineColor: [228, 228, 231],
        lineWidth: { bottom: 0.2 },
      },
      headStyles: {
        fillColor: [250, 250, 250],
        textColor: [82, 82, 91],
        fontStyle: "bold",
        fontSize: 7.5,
        lineWidth: { top: 0.3, bottom: 0.4 },
        lineColor: [212, 212, 216],
      },
      columnStyles: {
        0: { cellWidth: 72, fontStyle: "bold" },
        1: { cellWidth: 16, halign: "right" },
        2: { cellWidth: 13, halign: "right" },
        3: { cellWidth: 14, halign: "right" },
        4: { cellWidth: 13, halign: "right", fontStyle: "bold" },
        5: { cellWidth: 20, halign: "right" },
        6: { cellWidth: 17, halign: "right" },
        7: { cellWidth: 17, halign: "right" },
      },
      didParseCell(data) {
        if (data.section === "head" && bowlNumericCols.has(data.column.index)) {
          data.cell.styles.halign = "right";
        }
      },
      head: [["BOWLER", "O", "M", "R", "W", "ECON", "WD", "NB"]],
      body:
        bowlRows.length > 0
          ? bowlRows
          : [["No bowling records", "0.0", "0", "0", "0", "0.00", "0", "0"]],
    });

    y = (doc.lastAutoTable?.finalY ?? y) + 5;

    // Over-by-Over Summary
    const overMap = new Map<number, Ball[]>();
    for (const b of inn.balls ?? []) {
      const arr = overMap.get(b.overNumber) ?? [];
      arr.push(b);
      overMap.set(b.overNumber, arr);
    }
    const overGroups = Array.from(overMap.entries()).sort((a, b) => a[0] - b[0]);

    if (overGroups.length > 0) {
      ensureSpace(22);

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        theme: "plain",
        styles: {
          fontSize: 8,
          cellPadding: { top: 1.9, bottom: 1.9, left: 2.5, right: 2.5 },
          textColor: [63, 63, 70],
          lineColor: [228, 228, 231],
          lineWidth: { bottom: 0.2 },
        },
        headStyles: {
          fillColor: [250, 250, 250],
          textColor: [82, 82, 91],
          fontStyle: "bold",
          fontSize: 7.5,
          lineWidth: { top: 0.3, bottom: 0.4 },
          lineColor: [212, 212, 216],
        },
        columnStyles: {
          0: { cellWidth: 22, fontStyle: "bold", textColor: [24, 24, 27] },
          1: { cellWidth: 48 },
          2: { cellWidth: 76 },
          3: { cellWidth: 36, halign: "right" },
        },
        didParseCell(data) {
          if (data.section === "head" && data.column.index === 3) {
            data.cell.styles.halign = "right";
          }
        },
        head: [["OVER", "BOWLER", "DELIVERIES", "SUMMARY"]],
        body: overGroups.map(([overNum, overBalls]) => {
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
                inn.bowlingTeam.createdByUserId
              )
            : "-";
          const ballsText = overBalls
            .map((b) => getBallBadge(b).label)
            .join("  ·  ");
          return [
            `Over ${overNum}`,
            bowlerName,
            ballsText,
            `${overRuns} run${overRuns === 1 ? "" : "s"}, ${overWickets} wkt${
              overWickets === 1 ? "" : "s"
            }`,
          ];
        }),
      });

      y = (doc.lastAutoTable?.finalY ?? y) + 10;
    }
  }

  // Footer with subtle divider
  const totalPages = doc.getNumberOfPages();
  const timestamp = new Date().toLocaleString();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `Generated by ${appName} · ${timestamp}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: "right",
    });
  }

  doc.save(sanitizeFilename(match.title, match.id));
}
