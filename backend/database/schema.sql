-- Curovox MultiTenant approved schema.
-- Run only against the local curovox_multi_tenant database after a backup.
-- This script creates the three multi-tenant tables only:
-- clients, users, and user_sessions. The existing 17-column ncb_esp live event
-- table is intentionally preserved and is not created or altered here.

USE `curovox_multi_tenant`;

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
