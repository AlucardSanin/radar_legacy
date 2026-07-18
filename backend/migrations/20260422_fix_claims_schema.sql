-- Migration: Add deleted_at to claims table
-- Created at: 2026-04-22

ALTER TABLE claims ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL AFTER updated_at;
ALTER TABLE orders ADD COLUMN claim_reason TEXT NULL DEFAULT NULL AFTER status;
