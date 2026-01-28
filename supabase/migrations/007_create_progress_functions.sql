-- Migration: Create progress calculation helper functions
-- Description: SQL functions for calculating action plan progress based on task completion

-- Function: get_action_plan_progress
-- Returns the percentage (0-100) of completed tasks for an action plan
CREATE OR REPLACE FUNCTION get_action_plan_progress(plan_uuid UUID)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  total_tasks INTEGER;
  completed_tasks INTEGER;
BEGIN
  -- Count total tasks and completed tasks for this action plan
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE t.status = 'completed')
  INTO total_tasks, completed_tasks
  FROM tasks t
  JOIN phases p ON p.id = t.phase_id
  WHERE p.action_plan_id = plan_uuid;

  -- Return 0 if no tasks exist
  IF total_tasks = 0 THEN
    RETURN 0;
  END IF;

  -- Calculate percentage (rounded to nearest integer)
  RETURN ROUND((completed_tasks::NUMERIC / total_tasks::NUMERIC) * 100)::INTEGER;
END;
$$;

-- Function: get_action_plan_substate
-- Returns a text label based on progress percentage:
-- 'not_started' = 0%
-- 'just_started' = 1-33%
-- 'midway' = 34-66%
-- 'almost_done' = 67-99%
-- 'completed' = 100%
CREATE OR REPLACE FUNCTION get_action_plan_substate(plan_uuid UUID)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  progress INTEGER;
BEGIN
  -- Get the progress percentage
  progress := get_action_plan_progress(plan_uuid);

  -- Return the appropriate substate label
  IF progress = 0 THEN
    RETURN 'not_started';
  ELSIF progress >= 1 AND progress <= 33 THEN
    RETURN 'just_started';
  ELSIF progress >= 34 AND progress <= 66 THEN
    RETURN 'midway';
  ELSIF progress >= 67 AND progress <= 99 THEN
    RETURN 'almost_done';
  ELSE
    RETURN 'completed';
  END IF;
END;
$$;

-- Add comments for documentation
COMMENT ON FUNCTION get_action_plan_progress(UUID) IS 'Returns the percentage (0-100) of completed tasks for an action plan';
COMMENT ON FUNCTION get_action_plan_substate(UUID) IS 'Returns progress label: not_started (0%), just_started (1-33%), midway (34-66%), almost_done (67-99%), completed (100%)';
