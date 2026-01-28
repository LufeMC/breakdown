-- Migration: Add due_date to tasks table
-- Description: Adds a due_date field to tasks for scheduling them across the goal's timeline

-- Add due_date column to tasks table
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_date DATE;

-- Create index on due_date for efficient date-based queries
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);

-- Create composite index for querying tasks by phase and date
CREATE INDEX IF NOT EXISTS idx_tasks_phase_due_date ON tasks(phase_id, due_date);
