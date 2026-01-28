-- Migration: Add kanban_status to tasks table
-- Description: Enable per-task kanban status for granular progress tracking

-- Step 1: Add kanban_status column to tasks table with default 'todo'
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS kanban_status TEXT NOT NULL DEFAULT 'todo';

-- Step 2: Add check constraint for valid kanban status values
ALTER TABLE tasks ADD CONSTRAINT tasks_kanban_status_check 
  CHECK (kanban_status IN ('todo', 'about_to_do', 'doing', 'almost_done', 'completed'));

-- Step 3: Sync existing tasks with their action plan's kanban status
UPDATE tasks t
SET kanban_status = ap.kanban_status
FROM phases p
JOIN action_plans ap ON p.action_plan_id = ap.id
WHERE t.phase_id = p.id;

-- Step 4: Set completed tasks to 'completed' kanban status
UPDATE tasks SET kanban_status = 'completed' WHERE status = 'completed';

-- Step 5: Create index for efficient filtering by kanban status
CREATE INDEX IF NOT EXISTS idx_tasks_kanban_status ON tasks(kanban_status);
