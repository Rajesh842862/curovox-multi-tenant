-- ============================================================================
-- Curovox MultiTenant - Complete Database Setup
-- ============================================================================
-- Purpose:
--   Creates the complete four-table Curovox database structure on a new
--   MariaDB/MySQL-compatible installation.
--
-- Verified source:
--   - Live local database: curovox_multi_tenant
--   - SHOW CREATE TABLE and INFORMATION_SCHEMA inspection
--   - backend/database/schema.sql
--   - Backend database repositories/controllers/services
--
-- Verified structure:
--   clients       : 9 columns
--   users         : 10 columns
--   user_sessions : 8 columns
--   ncb_esp       : 17 columns
--   Total         : 4 tables / 44 columns
--
-- Safety:
--   - This file contains no DROP, TRUNCATE, DELETE, or automatic test data.
--   - CREATE TABLE IF NOT EXISTS is safe to rerun only when an existing table
--     already has the verified structure. It does not reconcile differences.
--   - Back up an existing database before changing an existing installation.
--   - ncb_esp is the live event table. Preserve its data and ingestion format.
--
-- Compatibility:
--   Verified against the project's local MariaDB 10.4 environment.
--   The foreign-key rules for fk_users_client and fk_user_sessions_user are
--   verified as ON UPDATE RESTRICT and ON DELETE RESTRICT in both the local
--   MariaDB database and the live MySQL database.
--   Character set/collation and table definitions below match the inspected
--   live database. Current AUTO_INCREMENT counter values are intentionally not
--   copied because they are data-state, not table-definition requirements.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `curovox_multi_tenant`
  CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_general_ci;

USE `curovox_multi_tenant`;

-- ============================================================================
-- 1. CLIENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS `clients` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `client_code` VARCHAR(50) NOT NULL,
  `client_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NULL,
  `phone_number` VARCHAR(20) NULL,
  `address` TEXT NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_clients_client_code` (`client_code`),
  KEY `idx_clients_status` (`status`)
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_general_ci;

-- ============================================================================
-- 2. USERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `client_id` INT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin', 'user') NOT NULL DEFAULT 'user',
  `reset_permission` ENUM('allowed', 'blocked') NOT NULL DEFAULT 'blocked',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_client_email` (`client_id`, `email`),
  KEY `idx_users_client_id` (`client_id`),
  KEY `idx_users_status` (`status`),
  CONSTRAINT `fk_users_client`
    FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  CONSTRAINT `chk_users_client_scope`
    CHECK (
      (`role` = 'super_admin' AND `client_id` IS NULL)
      OR (`role` = 'user' AND `client_id` IS NOT NULL)
    )
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_general_ci;

-- ============================================================================
-- 3. USER_SESSIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS `user_sessions` (
  `session_id` VARCHAR(128) NOT NULL,
  `user_id` INT NOT NULL,
  `login_at` DATETIME NOT NULL,
  `last_activity_at` DATETIME NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `logout_at` DATETIME NULL,
  `session_status` ENUM('active', 'logged_out', 'revoked', 'expired') NOT NULL DEFAULT 'active',
  `logout_reason` VARCHAR(100) NULL,
  PRIMARY KEY (`session_id`),
  KEY `idx_user_sessions_user_id` (`user_id`),
  KEY `idx_user_sessions_expiry` (`session_status`, `expires_at`),
  CONSTRAINT `fk_user_sessions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_general_ci;

-- ============================================================================
-- 4. NCB_ESP LIVE EVENT TABLE
-- ============================================================================
-- The application treats this as a live event table, polls it in ascending sno
-- order, and preserves its ingestion-compatible 17-column shape. Tenant
-- authorization is applied server-side through the authenticated client scope.
-- Event identity/pairing uses room, floor, tower, location, placeType, and
-- case-insensitive device_type. Start events (calling, emergency, code blue)
-- remain active until a matching cancel, acknowledged, or reset end event is
-- processed. `client_code` is retained for tenant classification and unknown-
-- event investigation; it is never trusted from the browser.

CREATE TABLE IF NOT EXISTS `ncb_esp` (
  `sno` INT NOT NULL AUTO_INCREMENT,
  `room` VARCHAR(35) NOT NULL,
  `floor` VARCHAR(20) NOT NULL,
  `callType` VARCHAR(20) NOT NULL,
  `device_type` VARCHAR(30) NOT NULL,
  `card_number` VARCHAR(20) NOT NULL,
  `location` VARCHAR(50) NOT NULL,
  `tower` VARCHAR(20) NOT NULL,
  `placeType` VARCHAR(30) NOT NULL,
  `attended` VARCHAR(100) NOT NULL,
  `date` DATE NOT NULL,
  `time` TIME NOT NULL,
  `time_of_DB` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `emp_no` VARCHAR(100) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `designation` VARCHAR(100) NOT NULL,
  `client_code` VARCHAR(50) NULL,
  PRIMARY KEY (`sno`),
  KEY `idx_client_code` (`client_code`)
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_general_ci;

-- ============================================================================
-- DATABASE USER SETUP (COMMENTED - RUN MANUALLY WITH DBA PRIVILEGES)
-- ============================================================================
-- The application reads and writes all four application tables:
--   - SELECT for authentication, sessions, clients, reports, monitoring, and
--     unknown-event investigation.
--   - INSERT/UPDATE for clients, users, user_sessions, and reset event rows.
--
-- Use a dedicated account, not root. Replace the placeholders locally and
-- execute these statements separately with a database administrator account.
-- Do not commit the real password or place it in this file.
--
-- CREATE USER 'curovox_app'@'localhost'
--   IDENTIFIED BY '<REPLACE_WITH_A_LONG_RANDOM_PASSWORD>';
--
-- GRANT SELECT, INSERT, UPDATE
--   ON `curovox_multi_tenant`.*
--   TO 'curovox_app'@'localhost';
--
-- FLUSH PRIVILEGES;
--
-- If the backend runs from a different host, use the narrowest required host
-- value instead of '%' and apply the same least-privilege grant.
--
-- Configure backend/.env locally:
--   DB_HOST=localhost
--   DB_PORT=3306
--   DB_NAME=curovox_multi_tenant
--   DB_USER=curovox_app
--   DB_PASS=<REPLACE_WITH_THE_SAME_LOCAL_PASSWORD>
--   FRONTEND_URL=http://localhost:5173
--
-- Keep backend/.env out of source control. Never log DB_PASS.

-- ============================================================================
-- INITIAL SUPER ADMIN SETUP (COMMENTED PROCEDURE)
-- ============================================================================
-- Do not insert a Super Admin through SQL. The application hashes passwords
-- with bcrypt and validates the name, email, password, confirmation, duplicate
-- account, and approved password policy in the supported CLI.
--
-- From the backend package directory, run:
--   npm run super-admin
--
-- The CLI:
--   1. Verifies the database connection and required schema.
--   2. Prompts for the full name and email.
--   3. Prompts for a masked password and confirmation.
--   4. Stores only the generated bcrypt password hash.
--   5. Creates role = 'super_admin', client_id = NULL,
--      reset_permission = 'allowed', and status = 'active'.
--
-- Never store a plaintext password or a copied password hash in this file.

-- ============================================================================
-- SAMPLE QUERIES (ALL COMMENTED OUT - NO SAMPLE DATA IS CREATED)
-- ============================================================================
-- These examples use values accepted by the current application logic.
-- Start events are: calling, emergency, code blue.
-- End events are: cancel, acknowledged, reset.
-- Keep the same room/device/floor/location/source fields when pairing an end
-- event with a start event. Replace SAMPLE_CLIENT_001 with a real authorized
-- client code only in a controlled local test.

-- -- Create a sample client:
-- INSERT INTO `clients`
--   (`client_code`, `client_name`, `email`, `phone_number`, `address`, `status`)
-- VALUES
--   ('SAMPLE_CLIENT_001', 'Sample Curovox Client', NULL, NULL, NULL, 'active');

-- -- View registered clients:
-- SELECT
--   `id`, `client_code`, `client_name`, `email`, `phone_number`, `address`,
--   `status`, `created_at`, `updated_at`
-- FROM `clients`
-- ORDER BY `id`;

-- -- View users without exposing password hashes:
-- SELECT
--   `id`, `client_id`, `name`, `email`, `role`, `reset_permission`, `status`,
--   `created_at`, `updated_at`
-- FROM `users`
-- ORDER BY `id`;

-- -- View active sessions without exposing session identifiers:
-- SELECT
--   `user_id`, `login_at`, `last_activity_at`, `expires_at`, `session_status`,
--   `logout_at`, `logout_reason`
-- FROM `user_sessions`
-- WHERE `session_status` = 'active'
-- ORDER BY `expires_at`;

-- -- Sample Calling event:
-- INSERT INTO `ncb_esp`
--   (`room`, `floor`, `callType`, `device_type`, `card_number`, `location`,
--    `tower`, `placeType`, `attended`, `date`, `time`, `emp_no`, `name`,
--    `designation`, `client_code`)
-- VALUES
--   ('SAMPLE-101', '1', 'calling', 'Bed Module', '', 'Sample Room 101', 'A',
--    'Room', '', CURRENT_DATE, CURRENT_TIME, '', '', '', 'SAMPLE_CLIENT_001');

-- -- Sample Emergency event for the same source:
-- INSERT INTO `ncb_esp`
--   (`room`, `floor`, `callType`, `device_type`, `card_number`, `location`,
--    `tower`, `placeType`, `attended`, `date`, `time`, `emp_no`, `name`,
--    `designation`, `client_code`)
-- VALUES
--   ('SAMPLE-101', '1', 'emergency', 'Bed Module', '', 'Sample Room 101', 'A',
--    'Room', '', CURRENT_DATE, CURRENT_TIME, '', '', '', 'SAMPLE_CLIENT_001');

-- -- Sample Code Blue event for the same source:
-- INSERT INTO `ncb_esp`
--   (`room`, `floor`, `callType`, `device_type`, `card_number`, `location`,
--    `tower`, `placeType`, `attended`, `date`, `time`, `emp_no`, `name`,
--    `designation`, `client_code`)
-- VALUES
--   ('SAMPLE-101', '1', 'code blue', 'Bed Module', '', 'Sample Room 101', 'A',
--    'Room', '', CURRENT_DATE, CURRENT_TIME, '', '', '', 'SAMPLE_CLIENT_001');

-- -- Sample Cancel event for the same source:
-- INSERT INTO `ncb_esp`
--   (`room`, `floor`, `callType`, `device_type`, `card_number`, `location`,
--    `tower`, `placeType`, `attended`, `date`, `time`, `emp_no`, `name`,
--    `designation`, `client_code`)
-- VALUES
--   ('SAMPLE-101', '1', 'cancel', 'Bed Module', '', 'Sample Room 101', 'A',
--    'Room', '', CURRENT_DATE, CURRENT_TIME, '', '', '', 'SAMPLE_CLIENT_001');

-- -- View tenant-specific alert/event records:
-- SET @sample_client_code = 'SAMPLE_CLIENT_001';
-- SELECT
--   `sno`, `room`, `floor`, `callType`, `device_type`, `card_number`, `location`,
--   `tower`, `placeType`, `attended`, `date`, `time`, `time_of_DB`, `emp_no`,
--   `name`, `designation`, `client_code`
-- FROM `ncb_esp`
-- WHERE `client_code` = @sample_client_code
-- ORDER BY `sno` ASC;

-- ============================================================================
-- READ-ONLY DATABASE VERIFICATION QUERIES
-- ============================================================================

-- Database name and default character set/collation:
SELECT
  DATABASE() AS database_name,
  DEFAULT_CHARACTER_SET_NAME AS default_character_set,
  DEFAULT_COLLATION_NAME AS default_collation
FROM INFORMATION_SCHEMA.SCHEMATA
WHERE SCHEMA_NAME = DATABASE();

-- Expected: 4 tables.
SELECT COUNT(*) AS total_tables
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_TYPE = 'BASE TABLE';

-- Expected: 44 columns.
SELECT COUNT(*) AS total_columns
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE();

-- Expected table-wise counts: clients 9, ncb_esp 17, users 10,
-- user_sessions 8.
SELECT
  TABLE_NAME,
  COUNT(*) AS column_count
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
GROUP BY TABLE_NAME
ORDER BY TABLE_NAME;

-- Complete table definitions:
SHOW CREATE TABLE `clients`;
SHOW CREATE TABLE `users`;
SHOW CREATE TABLE `user_sessions`;
SHOW CREATE TABLE `ncb_esp`;

-- Column definitions in ordinal order:
SELECT
  TABLE_NAME,
  ORDINAL_POSITION,
  COLUMN_NAME,
  COLUMN_TYPE,
  IS_NULLABLE,
  COLUMN_DEFAULT,
  EXTRA,
  COLUMN_KEY
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME, ORDINAL_POSITION;

-- Indexes:
SELECT
  TABLE_NAME,
  INDEX_NAME,
  NON_UNIQUE,
  SEQ_IN_INDEX,
  COLUMN_NAME,
  INDEX_TYPE
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

-- Primary, unique, and foreign-key constraints:
SELECT
  k.TABLE_NAME,
  k.CONSTRAINT_NAME,
  tc.CONSTRAINT_TYPE,
  k.COLUMN_NAME,
  k.REFERENCED_TABLE_NAME,
  k.REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE AS k
INNER JOIN INFORMATION_SCHEMA.TABLE_CONSTRAINTS AS tc
  ON tc.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
 AND tc.TABLE_NAME = k.TABLE_NAME
 AND tc.CONSTRAINT_NAME = k.CONSTRAINT_NAME
WHERE k.CONSTRAINT_SCHEMA = DATABASE()
ORDER BY k.TABLE_NAME, k.CONSTRAINT_NAME, k.ORDINAL_POSITION;

-- Storage engines and table collations:
SELECT
  TABLE_NAME,
  ENGINE,
  TABLE_COLLATION,
  CREATE_OPTIONS
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME;

