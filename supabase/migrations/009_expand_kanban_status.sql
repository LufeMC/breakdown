-- Migration: Expand kanban_status to include granular "in progress" states
-- Description: Replace single 'in_progress' with 'about_to_do', 'doing', 'almost_done'

-- Step 1: Drop the existing check constraint
ALTER TABLE action_plans DROP CONSTRAINT IF EXISTS action_plans_kanban_status_check;

-- Step 2: Migrate existing 'in_progress' records to 'doing' (the middle state)
UPDATE action_plans SET kanban_status = 'doing' WHERE kanban_status = 'in_progress';

-- Step 3: Add the new check constraint with expanded status values
ALTER TABLE action_plans ADD CONSTRAINT action_plans_kanban_status_check 
  CHECK (kanban_status IN ('todo', 'about_to_do', 'doing', 'almost_done', 'completed'));
