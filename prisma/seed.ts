import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/backend/auth";

const prisma = new PrismaClient();

async function main() {
  const existingTeams = await prisma.team.count();
  if (existingTeams > 0) {
    console.log("Database already contains teams. Skipping seed.");
    return;
  }

  const captain1 = await prisma.user.create({
    data: {
      name: "Rohit Verma",
      mobileNumber: "9876543210",
      passwordHash: hashPassword("captain123"),
      role: "CAPTAIN",
    },
  });

  const player1 = await prisma.user.create({
    data: {
      name: "Ishan Patel",
      mobileNumber: "9876543211",
      passwordHash: hashPassword("player123"),
      role: "PLAYER",
    },
  });

  const captain2 = await prisma.user.create({
    data: {
      name: "Ruturaj Krishnan",
      mobileNumber: "9876543212",
      passwordHash: hashPassword("captain123"),
      role: "CAPTAIN",
    },
  });

  const mumbai = await prisma.team.create({
    data: {
      name: "Mumbai Strikers",
      shortName: "MUM",
      color: "#1e3a8a",
      city: "Mumbai",
      createdByUserId: captain1.id,
      players: {
        create: [
          {
            userId: captain1.id,
            mobileNumber: captain1.mobileNumber,
            name: "Rohit Verma",
            jerseyNumber: 45,
            role: "BATSMAN",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Right-arm Offbreak",
            isCaptain: true,
          },
          {
            userId: player1.id,
            mobileNumber: player1.mobileNumber,
            name: "Ishan Patel",
            jerseyNumber: 32,
            role: "WICKET_KEEPER",
            battingStyle: "LEFT_HAND",
          },
          {
            name: "Surya Nair",
            jerseyNumber: 63,
            role: "BATSMAN",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Right-arm Medium",
          },
          {
            name: "Hardik Deshmukh",
            jerseyNumber: 33,
            role: "ALL_ROUNDER",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Right-arm Fast Medium",
          },
          {
            name: "Jasprit Menon",
            jerseyNumber: 93,
            role: "BOWLER",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Right-arm Fast",
          },
          {
            name: "Trent Iyer",
            jerseyNumber: 18,
            role: "BOWLER",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Left-arm Fast Medium",
          },
        ],
      },
    },
  });

  const chennai = await prisma.team.create({
    data: {
      name: "Chennai Royals",
      shortName: "CHE",
      color: "#9a3412",
      city: "Chennai",
      createdByUserId: captain2.id,
      players: {
        create: [
          {
            userId: captain2.id,
            mobileNumber: captain2.mobileNumber,
            name: "Ruturaj Krishnan",
            jerseyNumber: 31,
            role: "BATSMAN",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Right-arm Offbreak",
            isCaptain: true,
          },
          {
            name: "Devon Subramanian",
            jerseyNumber: 88,
            role: "BATSMAN",
            battingStyle: "LEFT_HAND",
          },
          {
            name: "Ravindra Ganesh",
            jerseyNumber: 8,
            role: "ALL_ROUNDER",
            battingStyle: "LEFT_HAND",
            bowlingStyle: "Slow Left-arm Orthodox",
          },
          {
            name: "MS Raghavan",
            jerseyNumber: 7,
            role: "WICKET_KEEPER",
            battingStyle: "RIGHT_HAND",
          },
          {
            name: "Deepak Chahar",
            jerseyNumber: 90,
            role: "BOWLER",
            battingStyle: "RIGHT_HAND",
            bowlingStyle: "Right-arm Fast Medium",
          },
          {
            name: "Tushar Karthik",
            jerseyNumber: 97,
            role: "BOWLER",
            battingStyle: "LEFT_HAND",
            bowlingStyle: "Right-arm Fast Medium",
          },
        ],
      },
    },
  });

  console.log(`Seeded teams: ${mumbai.name} & ${chennai.name}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
