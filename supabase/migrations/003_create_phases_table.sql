-- Migration: Create phases table
-- Description: Phases table for grouping tasks within action plans

-- Create phases table
CREATE TABLE IF NOT EXISTS phases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_plan_id UUID NOT NULL REFERENCES action_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Check constraints
  CONSTRAINT phases_status_check CHECK (status IN ('pending', 'in_progress', 'completed'))
);

-- Create index on action_plan_id for efficient joins
CREATE INDEX IF NOT EXISTS idx_phases_action_plan_id ON phases(action_plan_id);

-- Create index on sort_order for ordering
CREATE INDEX IF NOT EXISTS idx_phases_sort_order ON phases(action_plan_id, sort_order);

-- Enable Row Level Security
ALTER TABLE phases ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Access control through action_plans and goals tables join
-- Users can only access phases for their own goals' action plans

CREATE POLICY "Users can view their own phases"
  ON phases
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM action_plans
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE action_plans.id = phases.action_plan_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert phases for their own action plans"
  ON phases
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM action_plans
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE action_plans.id = phases.action_plan_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own phases"
  ON phases
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM action_plans
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE action_plans.id = phases.action_plan_id
      AND goals.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM action_plans
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE action_plans.id = phases.action_plan_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own phases"
  ON phases
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM action_plans
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE action_plans.id = phases.action_plan_id
      AND goals.user_id = auth.uid()
    )
  );
