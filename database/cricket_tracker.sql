-- ============================================================================
-- CricPulse Live Scorer - Single Importable MySQL Database File
-- Compatible with MySQL 8.0+ / MariaDB 10.5+ & Prisma ORM
--
-- Import instructions:
--   CLI:        mysql -u root -p < database/cricket_tracker.sql
--   phpMyAdmin: Select "Import" tab and upload this file directly.
--
-- Seeded Login Accounts:
--   Captain (Mumbai Strikers): 9876543210 / captain123
--   Captain (Chennai Royals):  9876543212 / captain123
--   Player  (Read-only):       9876543211 / player123
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `cricket_tracker`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `cricket_tracker`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `balls`;
DROP TABLE IF EXISTS `bowling_scores`;
DROP TABLE IF EXISTS `batting_scores`;
DROP TABLE IF EXISTS `innings`;
DROP TABLE IF EXISTS `matches`;
DROP TABLE IF EXISTS `players`;
DROP TABLE IF EXISTS `teams`;
DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- Table: users
-- ----------------------------------------------------------------------------
CREATE TABLE `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `mobile_number` VARCHAR(20) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('CAPTAIN', 'PLAYER') NOT NULL DEFAULT 'PLAYER',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_mobile_number_key` (`mobile_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: teams
-- ----------------------------------------------------------------------------
CREATE TABLE `teams` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `short_name` VARCHAR(10) NOT NULL,
  `color` VARCHAR(20) NOT NULL DEFAULT '#14532d',
  `city` VARCHAR(100) NULL,
  `image_url` MEDIUMTEXT NULL,
  `created_by_user_id` INT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `teams_name_key` (`name`),
  KEY `teams_created_by_user_id_idx` (`created_by_user_id`),
  CONSTRAINT `teams_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: players
-- ----------------------------------------------------------------------------
CREATE TABLE `players` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `team_id` INT NOT NULL,
  `user_id` INT NULL,
  `name` VARCHAR(100) NOT NULL,
  `mobile_number` VARCHAR(20) NULL,
  `jersey_number` INT NULL,
  `role` ENUM('BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER') NOT NULL DEFAULT 'ALL_ROUNDER',
  `batting_style` ENUM('RIGHT_HAND', 'LEFT_HAND') NOT NULL DEFAULT 'RIGHT_HAND',
  `bowling_style` VARCHAR(80) NULL,
  `image_url` MEDIUMTEXT NULL,
  `is_captain` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `players_team_id_user_id_key` (`team_id`, `user_id`),
  KEY `players_team_id_idx` (`team_id`),
  KEY `players_user_id_idx` (`user_id`),
  CONSTRAINT `players_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `players_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: matches
-- ----------------------------------------------------------------------------
CREATE TABLE `matches` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(150) NOT NULL,
  `venue` VARCHAR(150) NULL,
  `match_type` ENUM('T10', 'T20', 'ODI', 'CUSTOM') NOT NULL DEFAULT 'T20',
  `total_overs` INT NOT NULL DEFAULT 20,
  `team_a_id` INT NOT NULL,
  `team_b_id` INT NOT NULL,
  `toss_winner_id` INT NULL,
  `toss_decision` ENUM('BAT', 'BOWL') NULL,
  `status` ENUM('UPCOMING', 'LIVE', 'INNINGS_BREAK', 'COMPLETED') NOT NULL DEFAULT 'UPCOMING',
  `winner_team_id` INT NULL,
  `result_summary` VARCHAR(255) NULL,
  `current_innings_number` INT NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `matches_team_a_id_idx` (`team_a_id`),
  KEY `matches_team_b_id_idx` (`team_b_id`),
  KEY `matches_status_idx` (`status`),
  CONSTRAINT `matches_team_a_id_fkey` FOREIGN KEY (`team_a_id`) REFERENCES `teams` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `matches_team_b_id_fkey` FOREIGN KEY (`team_b_id`) REFERENCES `teams` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `matches_toss_winner_id_fkey` FOREIGN KEY (`toss_winner_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `matches_winner_team_id_fkey` FOREIGN KEY (`winner_team_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: innings
-- ----------------------------------------------------------------------------
CREATE TABLE `innings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `match_id` INT NOT NULL,
  `innings_number` INT NOT NULL,
  `batting_team_id` INT NOT NULL,
  `bowling_team_id` INT NOT NULL,
  `total_runs` INT NOT NULL DEFAULT 0,
  `total_wickets` INT NOT NULL DEFAULT 0,
  `legal_balls` INT NOT NULL DEFAULT 0,
  `wides` INT NOT NULL DEFAULT 0,
  `no_balls` INT NOT NULL DEFAULT 0,
  `byes` INT NOT NULL DEFAULT 0,
  `leg_byes` INT NOT NULL DEFAULT 0,
  `target_runs` INT NULL,
  `striker_id` INT NULL,
  `non_striker_id` INT NULL,
  `current_bowler_id` INT NULL,
  `is_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `innings_match_id_innings_number_key` (`match_id`, `innings_number`),
  KEY `innings_batting_team_id_idx` (`batting_team_id`),
  KEY `innings_bowling_team_id_idx` (`bowling_team_id`),
  CONSTRAINT `innings_match_id_fkey` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `innings_batting_team_id_fkey` FOREIGN KEY (`batting_team_id`) REFERENCES `teams` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `innings_bowling_team_id_fkey` FOREIGN KEY (`bowling_team_id`) REFERENCES `teams` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `innings_striker_id_fkey` FOREIGN KEY (`striker_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `innings_non_striker_id_fkey` FOREIGN KEY (`non_striker_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `innings_current_bowler_id_fkey` FOREIGN KEY (`current_bowler_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: batting_scores
-- ----------------------------------------------------------------------------
CREATE TABLE `batting_scores` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `innings_id` INT NOT NULL,
  `player_id` INT NOT NULL,
  `batting_order` INT NOT NULL,
  `runs` INT NOT NULL DEFAULT 0,
  `balls_faced` INT NOT NULL DEFAULT 0,
  `fours` INT NOT NULL DEFAULT 0,
  `sixes` INT NOT NULL DEFAULT 0,
  `is_out` TINYINT(1) NOT NULL DEFAULT 0,
  `dismissal_type` ENUM('BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_HURT') NULL,
  `dismissal_text` VARCHAR(180) NULL,
  `bowler_id` INT NULL,
  `fielder_id` INT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `batting_scores_innings_id_player_id_key` (`innings_id`, `player_id`),
  KEY `batting_scores_player_id_idx` (`player_id`),
  CONSTRAINT `batting_scores_innings_id_fkey` FOREIGN KEY (`innings_id`) REFERENCES `innings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `batting_scores_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `players` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `batting_scores_bowler_id_fkey` FOREIGN KEY (`bowler_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `batting_scores_fielder_id_fkey` FOREIGN KEY (`fielder_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: bowling_scores
-- ----------------------------------------------------------------------------
CREATE TABLE `bowling_scores` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `innings_id` INT NOT NULL,
  `player_id` INT NOT NULL,
  `bowling_order` INT NOT NULL,
  `legal_balls` INT NOT NULL DEFAULT 0,
  `maidens` INT NOT NULL DEFAULT 0,
  `runs_conceded` INT NOT NULL DEFAULT 0,
  `wickets` INT NOT NULL DEFAULT 0,
  `wides` INT NOT NULL DEFAULT 0,
  `no_balls` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `bowling_scores_innings_id_player_id_key` (`innings_id`, `player_id`),
  KEY `bowling_scores_player_id_idx` (`player_id`),
  CONSTRAINT `bowling_scores_innings_id_fkey` FOREIGN KEY (`innings_id`) REFERENCES `innings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `bowling_scores_player_id_fkey` FOREIGN KEY (`player_id`) REFERENCES `players` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: balls
-- ----------------------------------------------------------------------------
CREATE TABLE `balls` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `innings_id` INT NOT NULL,
  `sequence_number` INT NOT NULL,
  `over_number` INT NOT NULL,
  `ball_in_over` INT NOT NULL,
  `is_legal_delivery` TINYINT(1) NOT NULL DEFAULT 1,
  `batsman_id` INT NOT NULL,
  `non_striker_id` INT NOT NULL,
  `bowler_id` INT NOT NULL,
  `runs_scored` INT NOT NULL DEFAULT 0,
  `extra_runs` INT NOT NULL DEFAULT 0,
  `extra_type` ENUM('NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE') NOT NULL DEFAULT 'NONE',
  `is_wicket` TINYINT(1) NOT NULL DEFAULT 0,
  `wicket_type` ENUM('BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_HURT') NULL,
  `dismissed_player_id` INT NULL,
  `fielder_id` INT NULL,
  `prev_striker_id` INT NULL,
  `prev_non_striker_id` INT NULL,
  `prev_bowler_id` INT NULL,
  `commentary` VARCHAR(255) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `balls_innings_id_sequence_number_key` (`innings_id`, `sequence_number`),
  KEY `balls_innings_id_over_number_idx` (`innings_id`, `over_number`),
  CONSTRAINT `balls_innings_id_fkey` FOREIGN KEY (`innings_id`) REFERENCES `innings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `balls_batsman_id_fkey` FOREIGN KEY (`batsman_id`) REFERENCES `players` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `balls_non_striker_id_fkey` FOREIGN KEY (`non_striker_id`) REFERENCES `players` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `balls_bowler_id_fkey` FOREIGN KEY (`bowler_id`) REFERENCES `players` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `balls_dismissed_player_id_fkey` FOREIGN KEY (`dismissed_player_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `balls_fielder_id_fkey` FOREIGN KEY (`fielder_id`) REFERENCES `players` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Seed Data: Users (Captains & Player), 2 Squads, 1 Live Sample Match
-- ============================================================================

INSERT INTO `users` (`id`, `name`, `mobile_number`, `password_hash`, `role`) VALUES
(1, 'Rohit Verma', '9876543210', '6a0527819133b82a165023e5f79c07c2:62cfafe476a7c1c8186b76f88d5a5c858005d489155e22ccc6266c5233178c27958fd8c6199258d5acbffebca1455b30bb0ed545aefafad964d49556f1652b8d', 'CAPTAIN'),
(2, 'Ishan Patel', '9876543211', 'c11ac87bd4ca0e668529275d8dc2dc01:ea223332a1d84fb542baca25db86884f9914b112ec657e1fffb4ac727b5e954c939df2500cc93d193319b7a22a7cd96aa9987635d7802c7bf53cfbed5e01c7b6', 'PLAYER'),
(3, 'Ruturaj Krishnan', '9876543212', '6a0527819133b82a165023e5f79c07c2:62cfafe476a7c1c8186b76f88d5a5c858005d489155e22ccc6266c5233178c27958fd8c6199258d5acbffebca1455b30bb0ed545aefafad964d49556f1652b8d', 'CAPTAIN');

INSERT INTO `teams` (`id`, `name`, `short_name`, `color`, `city`, `created_by_user_id`) VALUES
(1, 'Mumbai Strikers', 'MUM', '#1e3a8a', 'Mumbai', 1),
(2, 'Chennai Royals', 'CHE', '#9a3412', 'Chennai', 3);

INSERT INTO `players` (`id`, `team_id`, `user_id`, `name`, `mobile_number`, `jersey_number`, `role`, `batting_style`, `bowling_style`, `is_captain`) VALUES
-- Mumbai Strikers (Team 1)
(1, 1, 1, 'Rohit Verma', '9876543210', 45, 'BATSMAN', 'RIGHT_HAND', 'Right-arm Offbreak', 1),
(2, 1, 2, 'Ishan Patel', '9876543211', 32, 'WICKET_KEEPER', 'LEFT_HAND', NULL, 0),
(3, 1, NULL, 'Surya Nair', NULL, 63, 'BATSMAN', 'RIGHT_HAND', 'Right-arm Medium', 0),
(4, 1, NULL, 'Tilak Rao', NULL, 9, 'BATSMAN', 'LEFT_HAND', 'Right-arm Offbreak', 0),
(5, 1, NULL, 'Hardik Deshmukh', NULL, 33, 'ALL_ROUNDER', 'RIGHT_HAND', 'Right-arm Fast Medium', 0),
(6, 1, NULL, 'Tim Kulkarni', NULL, 21, 'ALL_ROUNDER', 'RIGHT_HAND', 'Right-arm Offbreak', 0),
(7, 1, NULL, 'Krunal Joshi', NULL, 24, 'ALL_ROUNDER', 'LEFT_HAND', 'Slow Left-arm Orthodox', 0),
(8, 1, NULL, 'Jasprit Menon', NULL, 93, 'BOWLER', 'RIGHT_HAND', 'Right-arm Fast', 0),
(9, 1, NULL, 'Trent Iyer', NULL, 18, 'BOWLER', 'RIGHT_HAND', 'Left-arm Fast Medium', 0),
(10, 1, NULL, 'Piyush Kapoor', NULL, 11, 'BOWLER', 'LEFT_HAND', 'Right-arm Legbreak', 0),
(11, 1, NULL, 'Akash Sharma', NULL, 77, 'BOWLER', 'RIGHT_HAND', 'Right-arm Fast', 0),

-- Chennai Royals (Team 2)
(12, 2, 3, 'Ruturaj Krishnan', '9876543212', 31, 'BATSMAN', 'RIGHT_HAND', 'Right-arm Offbreak', 1),
(13, 2, NULL, 'Devon Subramanian', NULL, 88, 'BATSMAN', 'LEFT_HAND', NULL, 0),
(14, 2, NULL, 'Ajinkya Sundar', NULL, 27, 'BATSMAN', 'RIGHT_HAND', 'Right-arm Medium', 0),
(15, 2, NULL, 'Shivam Natarajan', NULL, 25, 'ALL_ROUNDER', 'LEFT_HAND', 'Right-arm Medium', 0),
(16, 2, NULL, 'Ravindra Ganesh', NULL, 8, 'ALL_ROUNDER', 'LEFT_HAND', 'Slow Left-arm Orthodox', 0),
(17, 2, NULL, 'MS Raghavan', NULL, 7, 'WICKET_KEEPER', 'RIGHT_HAND', NULL, 0),
(18, 2, NULL, 'Moeen Balaji', NULL, 18, 'ALL_ROUNDER', 'LEFT_HAND', 'Right-arm Offbreak', 0),
(19, 2, NULL, 'Deepak Chahar', NULL, 90, 'BOWLER', 'RIGHT_HAND', 'Right-arm Fast Medium', 0),
(20, 2, NULL, 'Tushar Karthik', NULL, 97, 'BOWLER', 'LEFT_HAND', 'Right-arm Fast Medium', 0),
(21, 2, NULL, 'Matheesha Kumar', NULL, 99, 'BOWLER', 'RIGHT_HAND', 'Right-arm Fast', 0),
(22, 2, NULL, 'Maheesh Ashwin', NULL, 61, 'BOWLER', 'RIGHT_HAND', 'Right-arm Offbreak', 0);

INSERT INTO `matches` (`id`, `title`, `venue`, `match_type`, `total_overs`, `team_a_id`, `team_b_id`, `toss_winner_id`, `toss_decision`, `status`, `current_innings_number`) VALUES
(1, 'Mumbai Strikers vs Chennai Royals', 'Wankhede Stadium, Mumbai', 'CUSTOM', 5, 1, 2, 1, 'BAT', 'LIVE', 1);

INSERT INTO `innings` (`id`, `match_id`, `innings_number`, `batting_team_id`, `bowling_team_id`, `total_runs`, `total_wickets`, `legal_balls`, `wides`, `no_balls`, `byes`, `leg_byes`, `striker_id`, `non_striker_id`, `current_bowler_id`, `is_completed`) VALUES
(1, 1, 1, 1, 2, 17, 1, 9, 1, 0, 0, 0, 3, 1, 20, 0);

INSERT INTO `batting_scores` (`innings_id`, `player_id`, `batting_order`, `runs`, `balls_faced`, `fours`, `sixes`, `is_out`, `dismissal_type`, `dismissal_text`, `bowler_id`, `fielder_id`) VALUES
(1, 1, 1, 10, 6, 1, 1, 0, NULL, NULL, NULL, NULL),
(1, 2, 2, 6, 3, 1, 0, 1, 'CAUGHT', 'c MS Raghavan b Tushar Karthik', 20, 17),
(1, 3, 3, 0, 0, 0, 0, 0, NULL, NULL, NULL, NULL);

INSERT INTO `bowling_scores` (`innings_id`, `player_id`, `bowling_order`, `legal_balls`, `maidens`, `runs_conceded`, `wickets`, `wides`, `no_balls`) VALUES
(1, 19, 1, 6, 0, 11, 0, 1, 0),
(1, 20, 2, 3, 0, 6, 1, 0, 0);

INSERT INTO `balls` (`innings_id`, `sequence_number`, `over_number`, `ball_in_over`, `is_legal_delivery`, `batsman_id`, `non_striker_id`, `bowler_id`, `runs_scored`, `extra_runs`, `extra_type`, `is_wicket`, `wicket_type`, `dismissed_player_id`, `fielder_id`, `prev_striker_id`, `prev_non_striker_id`, `prev_bowler_id`, `commentary`) VALUES
(1, 1, 1, 1, 1, 1, 2, 19, 4, 0, 'NONE', 0, NULL, NULL, NULL, 1, 2, 19, '0.1 Deepak Chahar to Rohit Verma, FOUR runs!'),
(1, 2, 1, 2, 1, 1, 2, 19, 0, 0, 'NONE', 0, NULL, NULL, NULL, 1, 2, 19, '0.2 Deepak Chahar to Rohit Verma, dot ball.'),
(1, 3, 1, 3, 0, 1, 2, 19, 0, 1, 'WIDE', 0, NULL, NULL, NULL, 1, 2, 19, '0.2 Deepak Chahar to Rohit Verma, WIDE! (+1)'),
(1, 4, 1, 4, 1, 1, 2, 19, 6, 0, 'NONE', 0, NULL, NULL, NULL, 1, 2, 19, '0.3 Deepak Chahar to Rohit Verma, SIX! Massive hit!'),
(1, 5, 1, 5, 1, 1, 2, 19, 0, 0, 'NONE', 0, NULL, NULL, NULL, 1, 2, 19, '0.4 Deepak Chahar to Rohit Verma, no run.'),
(1, 6, 1, 6, 1, 1, 2, 19, 0, 0, 'NONE', 0, NULL, NULL, NULL, 1, 2, 19, '0.5 Deepak Chahar to Rohit Verma, defended solidly.'),
(1, 7, 1, 7, 1, 1, 2, 19, 0, 0, 'NONE', 0, NULL, NULL, NULL, 1, 2, 19, '0.6 Deepak Chahar to Rohit Verma, end of the over.'),
(1, 8, 2, 1, 1, 2, 1, 20, 4, 0, 'NONE', 0, NULL, NULL, NULL, 2, 1, 20, '1.1 Tushar Karthik to Ishan Patel, FOUR!'),
(1, 9, 2, 2, 1, 2, 1, 20, 2, 0, 'NONE', 0, NULL, NULL, NULL, 2, 1, 20, '1.2 Tushar Karthik to Ishan Patel, 2 runs.'),
(1, 10, 2, 3, 1, 2, 1, 20, 0, 0, 'NONE', 1, 'CAUGHT', 2, 17, 2, 1, 20, '1.3 Tushar Karthik to Ishan Patel, OUT! Caught by MS Raghavan!');
