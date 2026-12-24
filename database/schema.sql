-- ============================================================================
-- SOLARIS AI - Relational Database Schema (MySQL / phpMyAdmin)
-- Engine: InnoDB | Charset: utf8mb4
-- Notes:
--   * Stores electrical measurements in DECIMAL with nullable device-specific fields.
--   * Adds composite indexes on (system_id, recorded_at) for time-series queries.
--   * Tracks data_source ('simulation', 'csv', 'hardware') for transparency.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `solaris_ai`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `solaris_ai`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Roles & Users (RBAC)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `roles` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(32) NOT NULL UNIQUE,
  `description` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO `roles` (`name`, `description`) VALUES
  ('user', 'Homeowner or property owner with access to owned systems'),
  ('technician', 'Assigned maintenance technician with read/maintenance access'),
  ('admin', 'Platform administrator with global oversight and user management')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `role_id` INT UNSIGNED NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_users_role`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. Properties & Solar Systems
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `properties` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(140) NOT NULL,
  `property_type` ENUM('residential', 'commercial') NOT NULL DEFAULT 'residential',
  `country` VARCHAR(80) NULL,
  `city` VARCHAR(80) NULL,
  `address` VARCHAR(255) NULL,
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'UTC',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_properties_user` (`user_id`),
  CONSTRAINT `fk_properties_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `solar_systems` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `property_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(140) NOT NULL,
  `data_source_mode` ENUM('simulation', 'csv', 'hardware') NOT NULL DEFAULT 'simulation',
  `status` ENUM('active', 'inactive', 'maintenance') NOT NULL DEFAULT 'active',
  `installed_capacity_kw` DECIMAL(8, 3) NOT NULL DEFAULT 0.000,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_systems_property` (`property_id`),
  CONSTRAINT `fk_systems_property`
    FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `inverters` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `model` VARCHAR(120) NOT NULL,
  `rated_power_kw` DECIMAL(8, 3) NOT NULL,
  `efficiency_pct` DECIMAL(5, 2) NOT NULL DEFAULT 95.00,
  `status` ENUM('online', 'offline', 'fault', 'standby') NOT NULL DEFAULT 'online',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_inverters_system` (`system_id`),
  CONSTRAINT `fk_inverters_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `batteries` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `chemistry` VARCHAR(60) NULL,
  `capacity_kwh` DECIMAL(8, 3) NOT NULL,
  `min_soc_pct` DECIMAL(5, 2) NOT NULL DEFAULT 20.00,
  `current_soc_pct` DECIMAL(5, 2) NOT NULL DEFAULT 80.00,
  `charge_efficiency_pct` DECIMAL(5, 2) NOT NULL DEFAULT 94.00,
  `discharge_efficiency_pct` DECIMAL(5, 2) NOT NULL DEFAULT 94.00,
  `max_charge_kw` DECIMAL(8, 3) NULL,
  `max_discharge_kw` DECIMAL(8, 3) NULL,
  `cycle_count` INT UNSIGNED NULL,
  `temperature_c` DECIMAL(5, 2) NULL,
  `estimated_health_note` VARCHAR(255) NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_batteries_system` (`system_id`),
  CONSTRAINT `fk_batteries_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `solar_panels` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `array_name` VARCHAR(100) NOT NULL,
  `panel_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `total_capacity_kw` DECIMAL(8, 3) NOT NULL,
  `tilt_deg` DECIMAL(5, 2) NULL,
  `azimuth_deg` DECIMAL(5, 2) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_panels_system` (`system_id`),
  CONSTRAINT `fk_panels_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `device_connections` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `protocol` ENUM('mqtt', 'modbus', 'rest_api', 'csv_importer') NOT NULL,
  `endpoint_ref` VARCHAR(255) NULL,
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `last_sync_at` TIMESTAMP NULL,
  CONSTRAINT `fk_connections_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. Time-Series Telemetry & Appliances
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `energy_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `recorded_at` DATETIME(3) NOT NULL,
  `data_source` ENUM('simulation', 'csv', 'hardware') NOT NULL DEFAULT 'simulation',
  `data_quality` ENUM('valid', 'partial', 'estimated', 'invalid') NOT NULL DEFAULT 'valid',
  `solar_kw` DECIMAL(9, 4) NOT NULL DEFAULT 0.0000,
  `load_kw` DECIMAL(9, 4) NOT NULL DEFAULT 0.0000,
  `battery_charge_kw` DECIMAL(9, 4) NOT NULL DEFAULT 0.0000,
  `battery_discharge_kw` DECIMAL(9, 4) NOT NULL DEFAULT 0.0000,
  `battery_soc_pct` DECIMAL(5, 2) NULL,
  `grid_import_kw` DECIMAL(9, 4) NOT NULL DEFAULT 0.0000,
  `generator_kw` DECIMAL(9, 4) NOT NULL DEFAULT 0.0000,
  `inverter_status` ENUM('online', 'offline', 'fault', 'standby') NOT NULL DEFAULT 'online',
  `battery_temp_c` DECIMAL(5, 2) NULL,
  `irradiance_wm2` DECIMAL(7, 2) NULL,
  INDEX `idx_logs_system_time` (`system_id`, `recorded_at`),
  CONSTRAINT `fk_logs_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `appliances` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `rated_watts` DECIMAL(9, 2) NOT NULL,
  `estimated_daily_hours` DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
  `priority` ENUM('essential', 'important', 'optional') NOT NULL DEFAULT 'optional',
  `schedule_type` ENUM('fixed', 'flexible') NOT NULL DEFAULT 'flexible',
  `duration_hours` DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
  `preferred_window` VARCHAR(60) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_appliances_system` (`system_id`),
  CONSTRAINT `fk_appliances_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `appliance_schedules` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `appliance_id` BIGINT UNSIGNED NOT NULL,
  `recommended_start` DATETIME NOT NULL,
  `recommended_end` DATETIME NOT NULL,
  `expected_solar_kw` DECIMAL(8, 3) NULL,
  `explanation` VARCHAR(500) NOT NULL,
  `status` ENUM('proposed', 'accepted', 'dismissed') NOT NULL DEFAULT 'proposed',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_schedules_appliance` (`appliance_id`),
  CONSTRAINT `fk_schedules_appliance`
    FOREIGN KEY (`appliance_id`) REFERENCES `appliances` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. Forecasts, Simulations, Alerts, Recommendations & Maintenance
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `energy_forecasts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `target_timestamp` DATETIME NOT NULL,
  `predicted_solar_kwh` DECIMAL(9, 4) NOT NULL,
  `uncertainty_kwh` DECIMAL(9, 4) NULL,
  `model_name` VARCHAR(64) NOT NULL,
  `mae` DECIMAL(8, 4) NULL,
  `rmse` DECIMAL(8, 4) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_solar_fc_system_time` (`system_id`, `target_timestamp`),
  CONSTRAINT `fk_solar_fc_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `consumption_forecasts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `target_timestamp` DATETIME NOT NULL,
  `predicted_load_kwh` DECIMAL(9, 4) NOT NULL,
  `uncertainty_kwh` DECIMAL(9, 4) NULL,
  `model_name` VARCHAR(64) NOT NULL,
  `mae` DECIMAL(8, 4) NULL,
  `rmse` DECIMAL(8, 4) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_load_fc_system_time` (`system_id`, `target_timestamp`),
  CONSTRAINT `fk_load_fc_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `simulations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `parameters_json` JSON NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_simulations_system` (`system_id`),
  CONSTRAINT `fk_simulations_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_simulations_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `simulation_results` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `simulation_id` BIGINT UNSIGNED NOT NULL,
  `baseline_duration_hours` DECIMAL(8, 2) NULL,
  `simulated_duration_hours` DECIMAL(8, 2) NULL,
  `energy_delta_kwh` DECIMAL(9, 4) NOT NULL,
  `financial_delta` DECIMAL(12, 2) NOT NULL,
  `summary_json` JSON NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_sim_results_simulation`
    FOREIGN KEY (`simulation_id`) REFERENCES `simulations` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `alerts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `alert_type` VARCHAR(64) NOT NULL,
  `severity` ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'info',
  `metric_name` VARCHAR(64) NULL,
  `observed_value` DECIMAL(10, 4) NULL,
  `expected_value` DECIMAL(10, 4) NULL,
  `message` TEXT NOT NULL,
  `investigation_hint` TEXT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `detected_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_alerts_system_read` (`system_id`, `is_read`),
  CONSTRAINT `fk_alerts_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `ai_recommendations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `category` VARCHAR(64) NOT NULL,
  `recommendation_text` TEXT NOT NULL,
  `rationale` TEXT NOT NULL,
  `source_type` ENUM('rule_engine', 'llm_grounded') NOT NULL DEFAULT 'rule_engine',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_recs_system` (`system_id`),
  CONSTRAINT `fk_recs_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `maintenance_records` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `technician_id` BIGINT UNSIGNED NULL,
  `title` VARCHAR(160) NOT NULL,
  `notes` TEXT NOT NULL,
  `status` ENUM('open', 'in_progress', 'resolved') NOT NULL DEFAULT 'open',
  `performed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_maint_system` (`system_id`),
  CONSTRAINT `fk_maint_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_maint_tech`
    FOREIGN KEY (`technician_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. Tariffs, Savings, Reports & Audit Trail
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `electricity_tariffs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `property_id` BIGINT UNSIGNED NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `grid_rate_per_kwh` DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
  `generator_rate_per_kwh` DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
  `monthly_subscription_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `annual_opex_estimate` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `capex_investment` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_tariffs_property`
    FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `savings_records` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `period_start` DATE NOT NULL,
  `period_end` DATE NOT NULL,
  `solar_utilized_kwh` DECIMAL(10, 3) NOT NULL DEFAULT 0.000,
  `avoided_cost` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `estimated_opex` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `net_savings_estimate` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_savings_system_period` (`system_id`, `period_start`),
  CONSTRAINT `fk_savings_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `reports` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `system_id` BIGINT UNSIGNED NOT NULL,
  `generated_by` BIGINT UNSIGNED NOT NULL,
  `report_type` ENUM('daily', 'weekly', 'monthly', 'custom') NOT NULL,
  `file_format` ENUM('pdf', 'xlsx', 'json') NOT NULL DEFAULT 'pdf',
  `file_path` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_reports_system`
    FOREIGN KEY (`system_id`) REFERENCES `solar_systems` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_reports_user`
    FOREIGN KEY (`generated_by`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `actor_user_id` BIGINT UNSIGNED NULL,
  `action` VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(64) NOT NULL,
  `entity_id` VARCHAR(64) NULL,
  `details_json` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_audit_actor_time` (`actor_user_id`, `created_at`),
  CONSTRAINT `fk_audit_actor`
    FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;