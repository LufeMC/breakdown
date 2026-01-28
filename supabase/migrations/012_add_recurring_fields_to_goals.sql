-- Migration: Add recurring fields to goals table
-- Description: Link goal instances back to their recurring template

-- Add recurring_template_id to track which template spawned this goal instance
ALTER TABLE goals 
ADD COLUMN IF NOT EXISTS recurring_template_id UUID REFERENCES recurring_goal_templates(id) ON DELETE SET NULL;

-- Add instance_date to track which day this instance was generated for
ALTER TABLE goals 
ADD COLUMN IF NOT EXISTS instance_date DATE;

-- Create index for finding instances by template
CREATE INDEX IF NOT EXISTS idx_goals_recurring_template ON goals(recurring_template_id) WHERE recurring_template_id IS NOT NULL;

-- Create index for finding instances by date
CREATE INDEX IF NOT EXISTS idx_goals_instance_date ON goals(user_id, instance_date) WHERE instance_date IS NOT NULL;

-- Create unique constraint to prevent duplicate instances for the same template on the same day
CREATE UNIQUE INDEX IF NOT EXISTS idx_goals_unique_instance 
ON goals(recurring_template_id, instance_date) 
WHERE recurring_template_id IS NOT NULL AND instance_date IS NOT NULL;
