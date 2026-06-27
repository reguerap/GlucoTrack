-- ============================================================
-- GlucoTrack Database Initialization
-- Run this as root user against your MariaDB instance
-- ============================================================

CREATE DATABASE IF NOT EXISTS glucotrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'glucotrack'@'%' -- Set your own username
  IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD'; -- Set your own password

GRANT SELECT, INSERT, UPDATE, DELETE
  ON glucotrack.*
  TO 'glucotrack'@'%';

FLUSH PRIVILEGES;

USE glucotrack;

CREATE TABLE IF NOT EXISTS patients (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL COMMENT 'LibreLink patient UUID',
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  country VARCHAR(10) NOT NULL,
  first_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_patient_id (patient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sensors (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  serial_number VARCHAR(20) NOT NULL,
  activated_at DATETIME NOT NULL,
  warmup_minutes INT NOT NULL DEFAULT 60,
  patient_type TINYINT,
  first_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_serial_number (serial_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS patient_targets (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL COMMENT 'LibreLink patient UUID',
  target_low INT NOT NULL,
  target_high INT NOT NULL,
  recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_patient_targets (patient_id, target_low, target_high)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS readings (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL COMMENT 'LibreLink patient UUID',
  factory_timestamp DATETIME NOT NULL,
  timestamp DATETIME NOT NULL,
  value INT NOT NULL COMMENT 'mg/dL',
  trend_arrow TINYINT COMMENT '1=falling fast, 2=falling, 3=stable, 4=rising, 5=rising fast',
  trend_message VARCHAR(255) DEFAULT NULL,
  measurement_color TINYINT COMMENT '1=green, 2=yellow, 3=orange, 4=red',
  is_high BOOLEAN NOT NULL DEFAULT FALSE,
  is_low BOOLEAN NOT NULL DEFAULT FALSE,
  type TINYINT NOT NULL DEFAULT 0 COMMENT '0=auto, 1=scan',
  source ENUM('history', 'logbook') NOT NULL DEFAULT 'history',
  raw_json JSON DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_factory_timestamp_source (factory_timestamp, source),
  INDEX idx_patient_timestamp (patient_id, timestamp),
  INDEX idx_timestamp (timestamp),
  INDEX idx_value (value)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
