-- Migration: Create tasks table
-- Description: Tasks table for storing individual action items within phases

-- Create tasks table
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phase_id UUID NOT NULL REFERENCES phases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL,
  energy_required TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'pending',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,

  -- Check constraints
  CONSTRAINT tasks_estimated_minutes_check CHECK (estimated_minutes >= 5 AND estimated_minutes <= 45),
  CONSTRAINT tasks_energy_required_check CHECK (energy_required IN ('low', 'medium', 'high')),
  CONSTRAINT tasks_status_check CHECK (status IN ('pending', 'completed'))
);

-- Create index on phase_id for efficient joins
CREATE INDEX IF NOT EXISTS idx_tasks_phase_id ON tasks(phase_id);

-- Create composite index on phase_id and sort_order for ordered queries
CREATE INDEX IF NOT EXISTS idx_tasks_phase_sort_order ON tasks(phase_id, sort_order);

-- Enable Row Level Security
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Access control through phases, action_plans, and goals tables join
-- Users can only access tasks for their own goals' action plans' phases

CREATE POLICY "Users can view their own tasks"
  ON tasks
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM phases
      JOIN action_plans ON action_plans.id = phases.action_plan_id
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE phases.id = tasks.phase_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert tasks for their own phases"
  ON tasks
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM phases
      JOIN action_plans ON action_plans.id = phases.action_plan_id
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE phases.id = tasks.phase_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own tasks"
  ON tasks
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM phases
      JOIN action_plans ON action_plans.id = phases.action_plan_id
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE phases.id = tasks.phase_id
      AND goals.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM phases
      JOIN action_plans ON action_plans.id = phases.action_plan_id
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE phases.id = tasks.phase_id
      AND goals.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own tasks"
  ON tasks
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM phases
      JOIN action_plans ON action_plans.id = phases.action_plan_id
      JOIN goals ON goals.id = action_plans.goal_id
      WHERE phases.id = tasks.phase_id
      AND goals.user_id = auth.uid()
    )
  );
