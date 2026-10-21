SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS docvault
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE docvault;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS notification_actions, notification_deliveries, notification_preferences, notifications;
DROP TABLE IF EXISTS team_role_permissions, team_members, teams, team_approvals, team_comments;
DROP TABLE IF EXISTS document_tag_links, document_tags, document_versions, document_comments, documents, document_folders, document_categories;
DROP TABLE IF EXISTS shared_link_views, shared_links;
DROP TABLE IF EXISTS webhooks, api_keys, integrations, sessions, audit_events;
DROP TABLE IF EXISTS payment_methods, data_exports, account_deletion_requests;
DROP TABLE IF EXISTS invoices, subscriptions, plans, plan_features;
DROP TABLE IF EXISTS user_security_settings, user_storage, user_preferences, users;
DROP TABLE IF EXISTS system_incidents, service_health, system_jobs;
DROP TABLE IF EXISTS site_content_blocks, site_navigation, site_pages, plans_public, landing_faqs, landing_features;
DROP TABLE IF EXISTS admin_role_permissions, admin_roles, admin_role_assignments, admin_settings;
DROP TABLE IF EXISTS verification_tokens, password_reset_tokens, recovery_codes, data_exports, account_deletion_requests;
DROP TABLE IF EXISTS uploads, upload_review_fields, renewal_checklists, expiry_reminders;
DROP TABLE IF EXISTS team_approvals, team_comments, payment_methods;
DROP TABLE IF EXISTS user_security_settings, system_background_queues, storage_classes, storage_health_checks;
DROP TABLE IF EXISTS admin_metrics, admin_storage_history, admin_activity_heatmap;
DROP TABLE IF EXISTS saved_searches, offline_documents, sync_queue_items, folder_access_requests;
DROP TABLE IF EXISTS maintenance_windows, supported_file_types;
DROP TABLE IF EXISTS user_onboarding, integration_sync_folders, integration_import_jobs;
DROP TABLE IF EXISTS app_settings;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE app_settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_value LONGTEXT NULL,
  setting_type ENUM('string','text','number','boolean','json') NOT NULL DEFAULT 'string',
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(26) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(40) NULL,
  display_name VARCHAR(150) NULL,
  company VARCHAR(150) NULL,
  job_title VARCHAR(150) NULL,
  password_hash VARCHAR(255) NULL,
  password_changed_at DATETIME NULL,
  pending_email VARCHAR(190) NULL,
  avatar_url VARCHAR(500) NULL,
  status ENUM('active','pending','suspended','deleted') NOT NULL DEFAULT 'active',
  email_verified_at DATETIME NULL,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_secret VARCHAR(255) NULL,
  locale VARCHAR(20) NOT NULL DEFAULT 'en-IN',
  timezone VARCHAR(60) NOT NULL DEFAULT 'Asia/Kolkata',
  last_login_at DATETIME NULL,
  last_login_ip VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_users_status (status),
  INDEX idx_users_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_preferences (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  compact_mode BOOLEAN NOT NULL DEFAULT FALSE,
  show_thumbnails BOOLEAN NOT NULL DEFAULT TRUE,
  reduce_motion BOOLEAN NOT NULL DEFAULT FALSE,
  theme ENUM('light','dark','system') NOT NULL DEFAULT 'system',
  language VARCHAR(20) NOT NULL DEFAULT 'en',
  date_format VARCHAR(30) NOT NULL DEFAULT 'DD MMM YYYY',
  default_document_view ENUM('grid','list') NOT NULL DEFAULT 'list',
  privacy_settings JSON NULL,
  region VARCHAR(30) NOT NULL DEFAULT 'India',
  timezone_label VARCHAR(100) NOT NULL DEFAULT '(UTC +05:30) Chennai, Kolkata, Mumbai, New Delhi',
  week_starts_on VARCHAR(10) NOT NULL DEFAULT 'Monday',
  keep_previous_versions BOOLEAN NOT NULL DEFAULT TRUE,
  auto_empty_trash_after_days INT UNSIGNED NOT NULL DEFAULT 30,
  auto_save_integrations BOOLEAN NOT NULL DEFAULT FALSE,
  block_external_downloads BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_preferences_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_security_settings (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  block_downloads BOOLEAN NOT NULL DEFAULT TRUE,
  require_two_factor_for_sharing BOOLEAN NOT NULL DEFAULT FALSE,
  session_idle_timeout_minutes INT UNSIGNED NOT NULL DEFAULT 30,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_security_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE verification_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  email VARCHAR(190) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  purpose ENUM('email_verification','signup_verification','password_reset') NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_verification_email (email),
  CONSTRAINT fk_verification_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE recovery_codes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  code_hash CHAR(64) NOT NULL UNIQUE,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_recovery_codes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_recovery_codes_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_onboarding (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  use_case ENUM('personal','student','professional','team') NULL,
  selected_category VARCHAR(100) NULL,
  custom_category VARCHAR(100) NULL,
  current_step TINYINT UNSIGNED NOT NULL DEFAULT 1,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_onboarding_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_storage (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  storage_used_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  storage_limit_bytes BIGINT UNSIGNED NOT NULL DEFAULT 10737418240,
  document_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_storage_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  session_token_hash CHAR(64) NOT NULL UNIQUE,
  device_name VARCHAR(150) NULL,
  browser VARCHAR(100) NULL,
  platform VARCHAR(100) NULL,
  ip_address VARCHAR(45) NULL,
  location VARCHAR(150) NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at DATETIME NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user (user_id),
  INDEX idx_sessions_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  actor_type ENUM('user','admin','system') NOT NULL DEFAULT 'user',
  actor_name VARCHAR(150) NULL,
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100) NULL,
  resource_id VARCHAR(100) NULL,
  description VARCHAR(255) NULL,
  ip_address VARCHAR(45) NULL,
  location VARCHAR(150) NULL,
  user_agent VARCHAR(500) NULL,
  outcome ENUM('success','allowed','denied','flagged','logged','failed') NOT NULL DEFAULT 'success',
  metadata JSON NULL,
  occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_user_time (user_id, occurred_at),
  INDEX idx_audit_action (action),
  INDEX idx_audit_outcome (outcome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_categories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  parent_id BIGINT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  icon VARCHAR(50) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES document_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(26) NOT NULL UNIQUE,
  owner_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NULL,
  team_id BIGINT UNSIGNED NULL,
  folder_id BIGINT UNSIGNED NULL,
  name VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NULL,
  file_type VARCHAR(20) NULL,
  mime_type VARCHAR(150) NULL,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  storage_key VARCHAR(500) NULL,
  thumbnail_key VARCHAR(500) NULL,
  preview_key VARCHAR(500) NULL,
  checksum_sha256 CHAR(64) NULL,
  expiry_date DATE NULL,
  issue_date DATE NULL,
  status ENUM('valid','expiring','expired') NOT NULL DEFAULT 'valid',
  ocr_status ENUM('pending','processing','completed','failed','not_requested') NOT NULL DEFAULT 'not_requested',
  ocr_confidence DECIMAL(5,2) NULL,
  extracted_metadata JSON NULL,
  description TEXT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_documents_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_documents_category FOREIGN KEY (category_id) REFERENCES document_categories(id) ON DELETE SET NULL,
  INDEX idx_documents_owner (owner_id),
  INDEX idx_documents_category (category_id),
  INDEX idx_documents_expiry (expiry_date),
  INDEX idx_documents_status (status),
  INDEX idx_documents_deleted (is_deleted)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_tags (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  color VARCHAR(20) NULL,
  UNIQUE KEY uk_tag_owner (owner_id, name),
  CONSTRAINT fk_tags_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_tag_links (
  document_id BIGINT UNSIGNED NOT NULL,
  tag_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (document_id, tag_id),
  CONSTRAINT fk_tag_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_tag_link FOREIGN KEY (tag_id) REFERENCES document_tags(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_versions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  version_number INT UNSIGNED NOT NULL,
  storage_key VARCHAR(500) NOT NULL,
  file_size_bytes BIGINT UNSIGNED NOT NULL,
  checksum_sha256 CHAR(64) NULL,
  change_note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_document_version (document_id, version_number),
  CONSTRAINT fk_versions_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_versions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_comments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  parent_id BIGINT UNSIGNED NULL,
  body TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_comments_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_parent FOREIGN KEY (parent_id) REFERENCES document_comments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE saved_searches (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  icon VARCHAR(50) NULL,
  query_text VARCHAR(255) NULL,
  filters JSON NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_saved_search_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_saved_search_user (user_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE offline_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NOT NULL,
  availability ENUM('available_offline','cloud_only','waiting_to_upload') NOT NULL DEFAULT 'cloud_only',
  local_cache_key VARCHAR(500) NULL,
  local_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  last_synced_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_offline_document (user_id, document_id),
  CONSTRAINT fk_offline_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_offline_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sync_queue_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NULL,
  upload_id BIGINT UNSIGNED NULL,
  operation ENUM('upload','download','update','delete') NOT NULL,
  status ENUM('pending','syncing','synced','failed') NOT NULL DEFAULT 'pending',
  encrypted_locally BOOLEAN NOT NULL DEFAULT TRUE,
  progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  retry_count INT UNSIGNED NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  queued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  synced_at DATETIME NULL,
  CONSTRAINT fk_sync_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sync_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  INDEX idx_sync_user_status (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE folder_access_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  folder_id BIGINT UNSIGNED NOT NULL,
  requester_id BIGINT UNSIGNED NOT NULL,
  reviewer_id BIGINT UNSIGNED NULL,
  team_id BIGINT UNSIGNED NULL,
  message TEXT NULL,
  status ENUM('pending','approved','denied') NOT NULL DEFAULT 'pending',
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_folder_access_requester FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_folder_access_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE uploads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NULL,
  original_filename VARCHAR(255) NOT NULL,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  file_type VARCHAR(20) NULL,
  mime_type VARCHAR(150) NULL,
  storage_key VARCHAR(500) NULL,
  status ENUM('queued','uploading','reading','reviewing','ready','completed','failed','canceled') NOT NULL DEFAULT 'queued',
  progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ocr_progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_uploads_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_uploads_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  INDEX idx_uploads_user_status (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE sync_queue_items
  ADD CONSTRAINT fk_sync_upload FOREIGN KEY (upload_id) REFERENCES uploads(id) ON DELETE SET NULL;

CREATE TABLE upload_review_fields (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  upload_id BIGINT UNSIGNED NOT NULL,
  field_label VARCHAR(100) NOT NULL,
  field_key VARCHAR(100) NOT NULL,
  field_value TEXT NULL,
  confidence_percent DECIMAL(5,2) NULL,
  needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_upload_fields_upload FOREIGN KEY (upload_id) REFERENCES uploads(id) ON DELETE CASCADE,
  INDEX idx_upload_fields_upload (upload_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE renewal_checklists (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_renewal_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  INDEX idx_renewal_document (document_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expiry_reminders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NOT NULL,
  reminder_days INT UNSIGNED NOT NULL,
  channel ENUM('email','push','banner') NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sent_at DATETIME NULL,
  snoozed_until DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_expiry_reminder (user_id, document_id, reminder_days, channel),
  CONSTRAINT fk_expiry_reminder_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_expiry_reminder_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE teams (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(150) NOT NULL UNIQUE,
  avatar_url VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_teams_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_folders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  team_id BIGINT UNSIGNED NULL,
  parent_id BIGINT UNSIGNED NULL,
  name VARCHAR(150) NOT NULL,
  color VARCHAR(20) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_folder_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_folder_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_folder_parent FOREIGN KEY (parent_id) REFERENCES document_folders(id) ON DELETE CASCADE,
  INDEX idx_folders_owner (owner_id),
  INDEX idx_folders_team (team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE folder_access_requests
  ADD CONSTRAINT fk_folder_access_folder FOREIGN KEY (folder_id) REFERENCES document_folders(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_folder_access_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;

ALTER TABLE documents ADD CONSTRAINT fk_documents_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;
ALTER TABLE documents ADD CONSTRAINT fk_documents_folder FOREIGN KEY (folder_id) REFERENCES document_folders(id) ON DELETE SET NULL;

CREATE TABLE team_members (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  invited_email VARCHAR(190) NULL,
  role ENUM('owner','admin','editor','viewer') NOT NULL,
  status ENUM('active','pending','revoked') NOT NULL DEFAULT 'active',
  invited_at DATETIME NULL,
  joined_at DATETIME NULL,
  UNIQUE KEY uk_team_user (team_id, user_id),
  UNIQUE KEY uk_team_invite (team_id, invited_email),
  CONSTRAINT fk_team_members_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_team_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE team_role_permissions (
  role_name VARCHAR(30) NOT NULL PRIMARY KEY,
  permissions JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE team_approvals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NULL,
  requested_by BIGINT UNSIGNED NOT NULL,
  reviewer_id BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  status ENUM('pending','approved','rejected','changes_requested') NOT NULL DEFAULT 'pending',
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_approval_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_approval_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  CONSTRAINT fk_approval_requester FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_approval_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_team_approval_status (team_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE team_comments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  team_id BIGINT UNSIGNED NOT NULL,
  document_id BIGINT UNSIGNED NULL,
  approval_id BIGINT UNSIGNED NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_team_comment_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_team_comment_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  CONSTRAINT fk_team_comment_approval FOREIGN KEY (approval_id) REFERENCES team_approvals(id) ON DELETE CASCADE,
  CONSTRAINT fk_team_comment_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE shared_links (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(26) NOT NULL UNIQUE,
  document_id BIGINT UNSIGNED NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  recipient_name VARCHAR(150) NULL,
  recipient_email VARCHAR(190) NULL,
  access_type ENUM('view','download','edit','code') NOT NULL DEFAULT 'view',
  access_code VARCHAR(20) NULL,
  password_hash VARCHAR(255) NULL,
  max_views INT UNSIGNED NULL,
  view_count INT UNSIGNED NOT NULL DEFAULT 0,
  allow_download BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at DATETIME NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_shares_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_shares_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_shares_document (document_id),
  INDEX idx_shares_active_expiry (is_active, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE shared_link_views (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  shared_link_id BIGINT UNSIGNED NOT NULL,
  viewer_id BIGINT UNSIGNED NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(500) NULL,
  event_type ENUM('view','download','password_attempt') NOT NULL,
  viewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_share_views_link FOREIGN KEY (shared_link_id) REFERENCES shared_links(id) ON DELETE CASCADE,
  CONSTRAINT fk_share_views_user FOREIGN KEY (viewer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  category ENUM('security','expiry','sharing','team','document','billing','system') NOT NULL,
  icon VARCHAR(50) NULL,
  tone VARCHAR(20) NULL,
  title VARCHAR(255) NOT NULL,
  body TEXT NULL,
  action_url VARCHAR(500) NULL,
  urgency BOOLEAN NOT NULL DEFAULT FALSE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at DATETIME NULL,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notifications_user_read (user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_actions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  notification_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(100) NOT NULL,
  action_type VARCHAR(50) NOT NULL,
  action_payload JSON NULL,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_notification_actions FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_preferences (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  expiry_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  security_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  share_activity BOOLEAN NOT NULL DEFAULT TRUE,
  team_activity BOOLEAN NOT NULL DEFAULT TRUE,
  billing_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  marketing_emails BOOLEAN NOT NULL DEFAULT FALSE,
  email_digest ENUM('realtime','daily','weekly','none') NOT NULL DEFAULT 'daily',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_preferences_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plans (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  monthly_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  yearly_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  storage_bytes BIGINT UNSIGNED NOT NULL,
  max_members INT UNSIGNED NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plan_features (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  plan_id BIGINT UNSIGNED NOT NULL,
  feature_key VARCHAR(100) NOT NULL,
  feature_label VARCHAR(150) NOT NULL,
  feature_value VARCHAR(255) NULL,
  is_included BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uk_plan_feature (plan_id, feature_key),
  CONSTRAINT fk_plan_features_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscriptions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  plan_id BIGINT UNSIGNED NOT NULL,
  provider VARCHAR(50) NOT NULL DEFAULT 'manual',
  provider_subscription_id VARCHAR(255) NULL,
  status ENUM('active','trialing','past_due','canceled','expired') NOT NULL DEFAULT 'active',
  billing_cycle ENUM('monthly','yearly') NOT NULL DEFAULT 'monthly',
  amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  starts_at DATETIME NOT NULL,
  renews_at DATETIME NULL,
  ends_at DATETIME NULL,
  canceled_at DATETIME NULL,
  CONSTRAINT fk_subscriptions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES plans(id),
  INDEX idx_subscriptions_user_status (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  subscription_id BIGINT UNSIGNED NULL,
  invoice_number VARCHAR(50) NOT NULL UNIQUE,
  provider_invoice_id VARCHAR(255) NULL,
  amount DECIMAL(10,2) NOT NULL,
  tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('draft','open','paid','void','failed') NOT NULL DEFAULT 'open',
  billing_date DATE NOT NULL,
  due_date DATE NULL,
  paid_at DATETIME NULL,
  invoice_url VARCHAR(500) NULL,
  CONSTRAINT fk_invoices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_invoices_subscription FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payment_methods (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  provider VARCHAR(50) NOT NULL,
  provider_payment_method_id VARCHAR(255) NOT NULL,
  method_type VARCHAR(30) NOT NULL,
  brand VARCHAR(50) NULL,
  last4 VARCHAR(4) NULL,
  expiry_month TINYINT UNSIGNED NULL,
  expiry_year SMALLINT UNSIGNED NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_methods_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_payment_methods_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE data_exports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  export_type ENUM('full_account','audit_csv') NOT NULL,
  format ENUM('zip','csv') NOT NULL,
  status ENUM('requested','processing','ready','failed','expired') NOT NULL DEFAULT 'requested',
  storage_key VARCHAR(500) NULL,
  expires_at DATETIME NULL,
  error_message TEXT NULL,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_data_exports_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_data_exports_user (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE account_deletion_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(255) NULL,
  status ENUM('pending_confirmation','scheduled','canceled','completed') NOT NULL DEFAULT 'pending_confirmation',
  recovery_expires_at DATETIME NULL,
  confirmation_token_hash CHAR(64) NULL,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_account_deletion_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_account_deletion_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE integrations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  provider VARCHAR(50) NOT NULL,
  provider_account_id VARCHAR(255) NULL,
  provider_email VARCHAR(190) NULL,
  inbound_vault_email VARCHAR(190) NULL,
  auto_save BOOLEAN NOT NULL DEFAULT FALSE,
  credentials_encrypted TEXT NULL,
  status ENUM('connected','disconnected','error') NOT NULL DEFAULT 'connected',
  last_synced_at DATETIME NULL,
  metadata JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_provider (user_id, provider),
  CONSTRAINT fk_integrations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE integration_sync_folders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  integration_id BIGINT UNSIGNED NOT NULL,
  provider_folder_id VARCHAR(255) NULL,
  provider_folder_path VARCHAR(500) NULL,
  sync_direction ENUM('import','bidirectional') NOT NULL DEFAULT 'import',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_synced_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sync_folder_integration FOREIGN KEY (integration_id) REFERENCES integrations(id) ON DELETE CASCADE,
  INDEX idx_sync_folder_integration (integration_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE integration_import_jobs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  integration_id BIGINT UNSIGNED NOT NULL,
  provider_file_id VARCHAR(255) NULL,
  provider_file_name VARCHAR(255) NULL,
  status ENUM('queued','downloading','importing','completed','failed') NOT NULL DEFAULT 'queued',
  upload_id BIGINT UNSIGNED NULL,
  error_message TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_import_integration FOREIGN KEY (integration_id) REFERENCES integrations(id) ON DELETE CASCADE,
  CONSTRAINT fk_import_upload FOREIGN KEY (upload_id) REFERENCES uploads(id) ON DELETE SET NULL,
  INDEX idx_import_integration_status (integration_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE api_keys (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  key_prefix VARCHAR(20) NOT NULL,
  key_hash CHAR(64) NOT NULL UNIQUE,
  permissions JSON NULL,
  last_used_at DATETIME NULL,
  expires_at DATETIME NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_api_keys_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE webhooks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  endpoint_url VARCHAR(500) NOT NULL,
  secret_hash VARCHAR(255) NOT NULL,
  events JSON NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_triggered_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_webhooks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_jobs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_type VARCHAR(100) NOT NULL,
  status ENUM('queued','running','completed','failed','canceled') NOT NULL DEFAULT 'queued',
  payload JSON NULL,
  result JSON NULL,
  error_message TEXT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_jobs_status_type (status, job_type),
  INDEX idx_jobs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE service_health (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_key VARCHAR(100) NOT NULL UNIQUE,
  service_name VARCHAR(150) NOT NULL,
  status ENUM('operational','degraded','down','maintenance') NOT NULL DEFAULT 'operational',
  latency_ms INT UNSIGNED NULL,
  uptime_percent DECIMAL(5,3) NULL,
  last_checked_at DATETIME NULL,
  metadata JSON NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_incidents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  service_key VARCHAR(100) NULL,
  severity ENUM('minor','major','critical') NOT NULL DEFAULT 'minor',
  status ENUM('investigating','identified','monitoring','resolved') NOT NULL DEFAULT 'investigating',
  description TEXT NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  INDEX idx_incidents_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_background_queues (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  queue_key VARCHAR(100) NOT NULL UNIQUE,
  queue_name VARCHAR(150) NOT NULL,
  queued_jobs BIGINT UNSIGNED NOT NULL DEFAULT 0,
  processing_jobs BIGINT UNSIGNED NOT NULL DEFAULT 0,
  failed_jobs BIGINT UNSIGNED NOT NULL DEFAULT 0,
  utilization_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE storage_classes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_key VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  used_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  capacity_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE storage_health_checks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  check_key VARCHAR(100) NOT NULL UNIQUE,
  label VARCHAR(150) NOT NULL,
  status_value VARCHAR(100) NOT NULL,
  status_type ENUM('ok','warning','error') NOT NULL DEFAULT 'ok',
  checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_metrics (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  metric_key VARCHAR(100) NOT NULL,
  metric_date DATE NOT NULL,
  metric_value DECIMAL(20,4) NOT NULL,
  dimension VARCHAR(100) NULL,
  UNIQUE KEY uk_admin_metric (metric_key, metric_date, dimension),
  INDEX idx_admin_metric_date (metric_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_storage_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  record_date DATE NOT NULL,
  standard_documents_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  ocr_derivatives_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uk_admin_storage_history_date (record_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_activity_heatmap (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  activity_date DATE NOT NULL,
  hour_slot TINYINT UNSIGNED NOT NULL,
  activity_level TINYINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uk_admin_activity (activity_date, hour_slot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE maintenance_windows (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  status ENUM('scheduled','in_progress','completed','canceled') NOT NULL DEFAULT 'scheduled',
  is_read_only BOOLEAN NOT NULL DEFAULT TRUE,
  show_status BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE supported_file_types (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  extension VARCHAR(20) NOT NULL UNIQUE,
  mime_type VARCHAR(150) NOT NULL,
  max_file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 52428800,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_pages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(150) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  meta_title VARCHAR(255) NULL,
  meta_description VARCHAR(500) NULL,
  og_image_url VARCHAR(500) NULL,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  published_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_content_blocks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  page_slug VARCHAR(150) NOT NULL,
  section_key VARCHAR(100) NOT NULL,
  locale VARCHAR(20) NOT NULL DEFAULT 'en',
  content JSON NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_page_section_locale (page_slug, section_key, locale),
  CONSTRAINT fk_content_page FOREIGN KEY (page_slug) REFERENCES site_pages(slug) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_navigation (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  location VARCHAR(50) NOT NULL,
  parent_id BIGINT UNSIGNED NULL,
  label VARCHAR(100) NOT NULL,
  url VARCHAR(500) NOT NULL,
  open_in_new_tab BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_navigation_parent FOREIGN KEY (parent_id) REFERENCES site_navigation(id) ON DELETE CASCADE,
  INDEX idx_navigation_location (location, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE landing_features (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  icon VARCHAR(50) NULL,
  eyebrow VARCHAR(100) NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE landing_faqs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  question VARCHAR(255) NOT NULL,
  answer TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plans_public (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  plan_key VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  monthly_price DECIMAL(10,2) NOT NULL,
  yearly_price DECIMAL(10,2) NULL,
  cta_label VARCHAR(100) NULL,
  cta_url VARCHAR(500) NOT NULL DEFAULT '/signup',
  badge VARCHAR(50) NULL,
  features JSON NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  is_system BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_role_assignments (
  user_id BIGINT UNSIGNED NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_admin_assignment_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_admin_assignment_role FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_role_permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id BIGINT UNSIGNED NOT NULL,
  permission_key VARCHAR(100) NOT NULL,
  is_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY uk_role_permission (role_id, permission_key),
  CONSTRAINT fk_admin_permission_role FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_group VARCHAR(50) NOT NULL,
  setting_label VARCHAR(150) NOT NULL,
  setting_value JSON NULL,
  value_type ENUM('boolean','string','number','json') NOT NULL DEFAULT 'string',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO document_categories (name, slug, icon, sort_order) VALUES
  ('Identity', 'identity', 'id-card', 1),
  ('Education', 'education', 'graduation-cap', 2),
  ('Finance', 'finance', 'landmark', 3),
  ('Property', 'property', 'house', 4),
  ('Medical', 'medical', 'heart-pulse', 5),
  ('Vehicle', 'vehicle', 'car', 6);

INSERT INTO plans (code, name, monthly_price, yearly_price, storage_bytes, max_members) VALUES
  ('free', 'Free', 0, 0, 10737418240, 1),
  ('plus', 'Plus', 199, 1990, 107374182400, 1),
  ('team', 'Team', 799, 7990, 549755813888, 10),
  ('enterprise', 'Enterprise', 0, 0, 1099511627776, NULL);

INSERT INTO team_role_permissions (role_name, permissions) VALUES
  ('owner', JSON_OBJECT('view', true, 'comment', true, 'upload', true, 'share', true, 'approve', true, 'delete', true, 'manage_members', true, 'manage_billing', true)),
  ('admin', JSON_OBJECT('view', true, 'comment', true, 'upload', true, 'share', true, 'approve', true, 'delete', true, 'manage_members', true, 'manage_billing', false)),
  ('editor', JSON_OBJECT('view', true, 'comment', true, 'upload', true, 'share', false, 'approve', false, 'delete', false, 'manage_members', false, 'manage_billing', false)),
  ('viewer', JSON_OBJECT('view', true, 'comment', true, 'upload', false, 'share', false, 'approve', false, 'delete', false, 'manage_members', false, 'manage_billing', false));

INSERT INTO admin_roles (name, description, is_system) VALUES
  ('Super Admin', 'Full platform administration access', TRUE),
  ('Support Admin', 'Customer support and user review access', FALSE),
  ('Billing Admin', 'Plans, subscriptions and invoice access', FALSE),
  ('Operations', 'System health, queue and storage access', FALSE);

INSERT INTO admin_role_permissions (role_id, permission_key, is_allowed)
SELECT id, 'users.manage', TRUE FROM admin_roles
WHERE name IN ('Super Admin', 'Support Admin');

INSERT INTO admin_role_permissions (role_id, permission_key, is_allowed)
SELECT id, 'content.manage', TRUE FROM admin_roles WHERE name = 'Super Admin';

INSERT INTO admin_role_permissions (role_id, permission_key, is_allowed)
SELECT id, 'billing.manage', TRUE FROM admin_roles
WHERE name IN ('Super Admin', 'Billing Admin');

INSERT INTO admin_role_permissions (role_id, permission_key, is_allowed)
SELECT id, 'system.operate', TRUE FROM admin_roles
WHERE name IN ('Super Admin', 'Operations');

INSERT INTO admin_role_permissions (role_id, permission_key, is_allowed)
SELECT id, 'audit.view', TRUE FROM admin_roles
WHERE name IN ('Super Admin', 'Support Admin', 'Billing Admin', 'Operations');

INSERT INTO admin_role_permissions (role_id, permission_key, is_allowed)
SELECT id, 'access.manage', TRUE FROM admin_roles WHERE name = 'Super Admin';

INSERT INTO site_pages (slug, title, meta_title, meta_description, status) VALUES
  ('home', 'DocVault', 'DocVault - Secure document vault', 'Store, organize, share, and track important documents securely.', 'published'),
  ('privacy', 'Privacy Policy', 'Privacy Policy - DocVault', 'How DocVault handles and protects personal information.', 'published'),
  ('terms', 'Terms of Service', 'Terms of Service - DocVault', 'Terms governing use of DocVault.', 'published');

INSERT INTO site_content_blocks (page_slug, section_key, locale, content, sort_order) VALUES
  ('home', 'brand', 'en', JSON_OBJECT(
    'name', 'DocVault'
  ), 1),
  ('home', 'header', 'en', JSON_OBJECT(
    'signin_label', 'Sign in',
    'signin_url', '/login',
    'cta_label', 'Start your vault',
    'cta_url', '/signup'
  ), 2),
  ('home', 'hero', 'en', JSON_OBJECT(
    'eyebrow', 'Private document vault',
    'title', 'Every document, *filed*, found, and never expired.',
    'description', 'One calm, secure place for the documents that keep life moving.',
    'primary_cta', 'Start your vault',
    'primary_cta_url', '/signup',
    'secondary_cta', 'See how it works',
    'secondary_cta_url', '#how',
    'trust', 'AES-256 at rest · TLS 1.3 · Mumbai region'
  ), 3),
  ('home', 'hero_visual', 'en', JSON_OBJECT(
    'passport', JSON_OBJECT(
      'topline', 'REPUBLIC OF INDIA · PASSPORT',
      'title', 'PASSPORT',
      'fields', JSON_ARRAY(
        JSON_OBJECT('label', 'SURNAME', 'value', 'VAISHNANI'),
        JSON_OBJECT('label', 'GIVEN NAME', 'value', 'ARYAN'),
        JSON_OBJECT('label', 'PASSPORT NO.', 'value', 'Z 4829175'),
        JSON_OBJECT('label', 'DATE OF EXPIRY', 'value', '14 DEC 2026')
      ),
      'highlights', JSON_ARRAY(
        JSON_OBJECT('value', 'VAISHNANI'),
        JSON_OBJECT('value', 'Z1234567'),
        JSON_OBJECT('value', '14 DEC 2026')
      ),
      'stamp', 'VERIFIED'
    ),
    'extracted', JSON_OBJECT(
      'icon', 'Sparkles',
      'title', 'Extracted fields',
      'rows', JSON_ARRAY(
        JSON_OBJECT('label', 'SURNAME', 'value', 'Vaishnani', 'confidence', '99%'),
        JSON_OBJECT('label', 'PASSPORT NO.', 'value', 'Z1234567', 'confidence', '98%'),
        JSON_OBJECT('label', 'DATE OF EXPIRY', 'value', '14 Dec 2026', 'confidence', '99%'),
        JSON_OBJECT('label', 'PLACE OF ISSUE', 'value', 'Ahmedabad', 'confidence', '96%')
      ),
      'cta', 'Confirm and file'
    )
  ), 4),
  ('home', 'proof_points', 'en', JSON_ARRAY(
    JSON_OBJECT('value', '47', 'label', 'documents normally filed in five folders'),
    JSON_OBJECT('value', '14', 'label', 'days of expiry coverage in a calm queue'),
    JSON_OBJECT('value', '100%', 'label', 'of uploads encrypted at rest'),
    JSON_OBJECT('value', '1-click', 'label', 'revoke for every access code and share link')
  ), 5),
  ('home', 'steps_header', 'en', JSON_OBJECT(
    'eyebrow', 'How it works',
    'title', 'From a phone photo to a filed record in\nfour steps.'
  ), 6),
  ('home', 'steps', 'en', JSON_ARRAY(
    JSON_OBJECT('number', '01', 'icon', 'UploadCloud', 'title', 'Upload', 'description', 'Drag in PDFs or photos. Keep originals protected.'),
    JSON_OBJECT('number', '02', 'icon', 'ScanText', 'title', 'Understand', 'description', 'OCR reads dates, names and document identifiers.'),
    JSON_OBJECT('number', '03', 'icon', 'FolderOpen', 'title', 'Organize', 'description', 'Use categories, tags, folders and linked documents.'),
    JSON_OBJECT('number', '04', 'icon', 'Share2', 'title', 'Remember and share', 'description', 'Get expiry reminders and send controlled links.')
  ), 7),
  ('home', 'categories_header', 'en', JSON_OBJECT(
    'eyebrow', 'Made for real paperwork',
    'title', 'One vault for every folder\nin your life.',
    'description', 'Start with the categories that match your life. Every document is tagged, searchable by the text inside it, and has its own reminder schedule.',
    'count_suffix', 'documents',
    'link_label', 'Open category'
  ), 8),
  ('home', 'document_categories', 'en', JSON_ARRAY(
    JSON_OBJECT('name', 'Identity', 'icon', 'Home', 'copy', 'Aadhaar, PAN, passport, driving licence', 'count', 12, 'url', '/app/documents/identity'),
    JSON_OBJECT('name', 'Education', 'icon', 'GraduationCap', 'copy', 'Marksheets, degree, enrolment letters', 'count', 8, 'url', '/app/documents/education'),
    JSON_OBJECT('name', 'Finance', 'icon', 'Wallet', 'copy', 'Bank statements, policies, tax records', 'count', 15, 'url', '/app/documents/finance'),
    JSON_OBJECT('name', 'Property', 'icon', 'Building2', 'copy', 'Rental agreements, deeds, utility bills', 'count', 5, 'url', '/app/documents/property'),
    JSON_OBJECT('name', 'Medical', 'icon', 'HeartPulse', 'copy', 'Prescriptions, reports, health insurance', 'count', 7, 'url', '/app/documents/medical'),
    JSON_OBJECT('name', 'Vehicle', 'icon', 'Car', 'copy', 'Insurance, PUC, registration and service records', 'count', 4, 'url', '/app/documents')
  ), 9),
  ('home', 'features_header', 'en', JSON_OBJECT(
    'eyebrow', 'Everything in the vault',
    'title', 'Built for the documents that cannot go\nmissing.'
  ), 10),
  ('home', 'security_header', 'en', JSON_OBJECT(
    'eyebrow', 'Security & privacy',
    'title', 'Your paperwork stays yours.',
    'description', 'Documents are encrypted before they leave your device. Access codes expire on their own, and every view is recorded in an audit trail you can export whenever you need it.'
  ), 11),
  ('home', 'security', 'en', JSON_ARRAY(
    JSON_OBJECT('title', 'Encryption at rest', 'description', 'Files are encrypted before being written to object storage.'),
    JSON_OBJECT('title', 'Masked identifiers', 'description', 'Sensitive OCR fields remain masked in list views.'),
    JSON_OBJECT('title', 'Controlled sharing', 'description', 'Links support passwords, access limits and expiry.')
  ), 12),
  ('home', 'security_access', 'en', JSON_OBJECT(
    'icon', 'Lock',
    'document_title', 'Passport — Aryan Vaishnani',
    'shared_with', 'Shared with Kavya Shah',
    'badge', 'View only',
    'code', 'K7XQ92MD4P',
    'expires', 'Expires in 22 hours',
    'views', '3 of 10 views used',
    'progress', 30,
    'controls', JSON_ARRAY(
      JSON_OBJECT('icon', 'KeyRound', 'label', 'Password required', 'value', 'On'),
      JSON_OBJECT('icon', 'Lock', 'label', 'Download blocked', 'value', 'On'),
      JSON_OBJECT('icon', 'History', 'label', 'Audit entry', 'value', 'Recorded')
    ),
    'revoke_label', 'Revoke access'
  ), 13),
  ('home', 'trusted', 'en', JSON_OBJECT(
    'eyebrow', 'For families and small teams',
    'title', 'Share the vault,\nnot the password.',
    'description', 'Give one person a document, not your account. Every share is scoped, timed and revocable — whether it goes to a family member or a colleague.',
    'cards', JSON_ARRAY(
      JSON_OBJECT(
        'icon', 'Users',
        'title', 'Family paperwork',
        'description', 'Send an insurance policy to a parent or a rental agreement to a landlord without making them sign up.',
        'points', JSON_ARRAY('No account needed for recipients', 'View-only by default', 'Links expire on their own')
      ),
      JSON_OBJECT(
        'icon', 'UserCheck',
        'title', 'Working teams',
        'description', 'Owners, admins, editors and viewers with approvals before anything leaves the workspace.',
        'points', JSON_ARRAY('Roles and per-document permissions', 'Approvals before external sharing', 'Audit log export for compliance')
      )
    )
  ), 14),
  ('home', 'pricing', 'en', JSON_OBJECT(
    'eyebrow', 'Simple plans',
    'title', 'Start free. Upgrade when the vault fills up.',
    'description', 'Every plan includes encrypted storage, expiry reminders and revocable sharing.',
    'monthly_suffix', '/ month',
    'yearly_suffix', 'billed yearly',
    'no_card_note', 'No card required',
    'free_label', 'Free',
    'custom_label', 'Custom',
    'currency_symbol', '₹'
  ), 15),
  ('home', 'faq_header', 'en', JSON_OBJECT(
    'eyebrow', 'Questions, answered',
    'title', 'Before you file your first document.'
  ), 16),
  ('home', 'closing', 'en', JSON_OBJECT(
    'eyebrow', 'Ready when you are',
    'title', 'Your documents deserve a *vault*.',
    'description', 'Start free. No card required.',
    'primary_cta', 'Start your vault',
    'primary_cta_url', '/signup',
    'secondary_cta', 'Sign in',
    'secondary_cta_url', '/login'
  ), 17),
  ('home', 'footer', 'en', JSON_OBJECT(
    'copyright', '© 2026 DocVault'
  ), 18);

INSERT INTO site_navigation (location, label, url, sort_order, is_active) VALUES
  ('header', 'Features', '/#features', 1, TRUE),
  ('header', 'Security', '/#security', 2, TRUE),
  ('header', 'Pricing', '/#pricing', 3, TRUE),
  ('header', 'FAQ', '/#faq', 4, TRUE),
  ('footer', 'Privacy', '/pages/privacy', 1, TRUE),
  ('footer', 'Terms', '/pages/terms', 2, TRUE),
  ('footer', 'Security', '/#security', 3, TRUE),
  ('footer', 'System states', '/states', 4, TRUE);

INSERT INTO landing_features (icon, eyebrow, title, description, sort_order, is_active) VALUES
  ('UploadCloud', 'Capture', 'Upload once. Find it anywhere.', 'Add documents in seconds with secure cloud storage and OCR.', 1, TRUE),
  ('ScanText', 'Understand', 'OCR that reads the details.', 'Extract expiry dates and important metadata automatically.', 2, TRUE),
  ('FolderOpen', 'Organize', 'A place for every document.', 'Organize with categories, tags, search, and linked records.', 3, TRUE),
  ('Bell', 'Remember', 'Renewals without the scramble.', 'Receive reminders before passports, policies, and certificates expire.', 4, TRUE),
  ('ShieldCheck', 'Protect', 'Private by design.', 'Encrypted storage and fine-grained access keep files controlled.', 5, TRUE);

INSERT INTO landing_faqs (question, answer, sort_order, is_active) VALUES
  ('Is DocVault secure?', 'DocVault uses encrypted storage, controlled sharing, audit logs, and account security features.', 1, TRUE),
  ('How much storage is included?', 'The Free plan includes 10 GB. Paid plans provide additional storage and team features.', 2, TRUE),
  ('Can I share documents securely?', 'Yes. Create password-protected links or access codes with expiry and view limits.', 3, TRUE),
  ('Does DocVault read documents?', 'OCR can extract supported text and metadata for review before saving.', 4, TRUE);

INSERT INTO plans_public (plan_key, name, description, monthly_price, yearly_price, cta_label, cta_url, badge, features, sort_order, is_featured, is_active) VALUES
  ('free', 'Free', 'Secure essentials for personal documents', 0, 0, 'Your plan', '/signup', NULL, JSON_ARRAY('10 GB storage', '200 OCR pages a month', '10 active share links', 'Expiry reminders by email'), 1, FALSE, TRUE),
  ('plus', 'Plus', 'More space and protection for power users', 199, 1990, 'Upgrade to Plus', '/signup', NULL, JSON_ARRAY('100 GB storage', 'Unlimited OCR', 'Password and view-limit links', 'Redaction and e-sign'), 2, TRUE, TRUE),
  ('team', 'Team', 'Shared workflows and controls for teams', 799, 7990, 'Upgrade to Team', '/signup', NULL, JSON_ARRAY('500 GB shared storage', 'Roles and approvals', 'Audit log export', 'API keys and webhooks'), 3, FALSE, TRUE),
  ('enterprise', 'Enterprise', 'Custom storage, security, and support', 0, NULL, 'Contact sales', '/signup', 'CUSTOM', JSON_ARRAY('Custom storage', 'Unlimited members', 'Dedicated support', 'Enterprise controls'), 4, FALSE, TRUE);

INSERT INTO site_content_blocks (page_slug, section_key, locale, content, sort_order) VALUES
  ('privacy', 'hero', 'en', JSON_OBJECT(
    'title', 'Privacy Policy',
    'description', 'How DocVault handles, stores and protects personal information.'
  ), 1),
  ('privacy', 'body', 'en', JSON_OBJECT(
    'paragraphs', JSON_ARRAY(
      'DocVault stores the documents you upload and the account details needed to operate the service. We do not sell personal information.',
      'Documents are encrypted at rest and in transit. Access is limited to the people you explicitly share with, and every share can be revoked.',
      'You can export or delete your account data from the settings area. Audit records are retained for security and compliance.'
    )
  ), 2),
  ('terms', 'hero', 'en', JSON_OBJECT(
    'title', 'Terms of Service',
    'description', 'The terms that govern use of the DocVault platform.'
  ), 1),
  ('terms', 'body', 'en', JSON_OBJECT(
    'paragraphs', JSON_ARRAY(
      'You are responsible for the documents you upload and for keeping your account credentials secure.',
      'Share links and access codes must only be sent to people who are allowed to view the underlying document.',
      'DocVault may suspend accounts that abuse the service, attempt unauthorised access, or violate applicable law.'
    )
  ), 2);

INSERT INTO system_background_queues (queue_key, queue_name, queued_jobs, processing_jobs, failed_jobs, utilization_percent) VALUES
  ('ocr-processing', 'OCR processing', 1248, 42, 0, 62),
  ('document-previews', 'Document previews', 84, 8, 0, 9),
  ('email-delivery', 'Email delivery', 12, 2, 0, 3),
  ('retention-cleanup', 'Retention cleanup', 0, 0, 0, 1);

INSERT INTO storage_classes (class_key, name, used_bytes, capacity_bytes) VALUES
  ('documents', 'Standard documents', 34309494784000, 39582418534400),
  ('ocr', 'OCR derivatives', 11452920627200, 15393162772480),
  ('archives', 'Archive & backups', 6816972099584, 10995116277760);

INSERT INTO storage_health_checks (check_key, label, status_value, status_type) VALUES
  ('encryption-at-rest', 'Encryption at rest', 'Enabled', 'ok'),
  ('lifecycle-policies', 'Lifecycle policies', 'Synced', 'ok'),
  ('cross-region-backup', 'Cross-region backup', 'Complete', 'ok'),
  ('multipart-uploads', 'Multipart uploads', '18 stale', 'warning');

INSERT INTO supported_file_types (extension, mime_type, max_file_size_bytes, is_enabled, sort_order) VALUES
  ('pdf', 'application/pdf', 52428800, TRUE, 1),
  ('jpg', 'image/jpeg', 52428800, TRUE, 2),
  ('jpeg', 'image/jpeg', 52428800, TRUE, 3),
  ('png', 'image/png', 52428800, TRUE, 4),
  ('docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 52428800, TRUE, 5);

INSERT INTO maintenance_windows (title, description, starts_at, ends_at, status, is_read_only, show_status) VALUES
  ('Storage platform upgrade', 'Documents, share links and access codes remain safe and read-only access continues through available offline copies.', '2026-11-03 23:30:00', '2026-11-04 00:15:00', 'scheduled', TRUE, TRUE);

-- ---------------------------------------------------------------------------
-- user-service tables (registration, OTP, captcha, login throttling, vaults).
-- user-service/app/main.py also creates these idempotently on boot, so an existing volume
-- does not need a manual migration.
-- ---------------------------------------------------------------------------

CREATE TABLE auth_otps (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  purpose VARCHAR(40) NOT NULL DEFAULT 'signup',
  code_hash CHAR(64) NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_otp_email_purpose (email, purpose),
  INDEX idx_auth_otp_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_captchas (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  answer_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_captcha_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_login_attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  ip_address VARCHAR(45) NULL,
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_login_attempt_email_time (email, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_vaults (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(26) NOT NULL UNIQUE,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  use_case VARCHAR(30) NOT NULL DEFAULT 'personal',
  region VARCHAR(40) NOT NULL DEFAULT 'ap-south-1',
  encryption_mode VARCHAR(40) NOT NULL DEFAULT 'client-side',
  reminder_days JSON NULL,
  categories JSON NULL,
  settings JSON NULL,
  status ENUM('active','archived','deleted') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_vaults_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_vaults_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
