-- Migration: Create action_plans table
-- Description: Action plans table for storing AI-generated plans for daily goals

-- Create action_plans table
CREATE TABLE IF NOT EXISTS action_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL UNIQUE REFERENCES goals(id) ON DELETE CASCADE,
  objective TEXT NOT NULL,
  done_when TEXT[] NOT NULL DEFAULT '{}',
  constraints TEXT[] NOT NULL DEFAULT '{}',
  risks TEXT[] NOT NULL DEFAULT '{}',
  kanban_status TEXT NOT NULL DEFAULT 'todo',
  kanban_color TEXT,
  ai_context JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Check constraints
  CONSTRAINT action_plans_kanban_status_check CHECK (kanban_status IN ('todo', 'in_progress', 'completed'))
);

-- Create index on goal_id for efficient joins
CREATE INDEX IF NOT EXISTS idx_action_plans_goal_id ON action_plans(goal_id);

-- Create index on kanban_status for efficient filtering
CREATE INDEX IF NOT EXISTS idx_action_plans_kanban_status ON action_plans(kanban_status);

-- Enable Row Level Security
ALTER TABLE action_plans ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Access control through goals table join
-- Users can only access action plans for their own goals

CREATE POLICY "Users can view their own action plans"
  ON action_plans
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM goals
      WHERE goals.id = action_plans.goal_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert action plans for their own goals"
  ON action_plans
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM goals
      WHERE goals.id = action_plans.goal_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own action plans"
  ON action_plans
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM goals
      WHERE goals.id = action_plans.goal_id
      AND goals.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM goals
      WHERE goals.id = action_plans.goal_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own action plans"
  ON action_plans
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM goals
      WHERE goals.id = action_plans.goal_id
      AND goals.user_id = auth.uid()
    )
  );

-- Create trigger to auto-update updated_at (reuses function from goals migration)
CREATE TRIGGER action_plans_updated_at
  BEFORE UPDATE ON action_plans
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
