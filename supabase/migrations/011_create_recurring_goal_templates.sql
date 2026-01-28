-- Migration: Create recurring_goal_templates table
-- Description: Templates for recurring/repeatable goals that get cloned on scheduled days

-- Create recurring_goal_templates table
CREATE TABLE IF NOT EXISTS recurring_goal_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  context TEXT,
  
  -- Recurrence pattern
  recurrence_type TEXT NOT NULL,
  days_of_week INTEGER[],        -- For weekly: [1,3,5] = Mon,Wed,Fri (1=Mon, 7=Sun)
  days_of_month INTEGER[],       -- For monthly: [1,15] = 1st and 15th
  
  -- Template reference (the goal created for LLM breakdown)
  template_goal_id UUID REFERENCES goals(id) ON DELETE SET NULL,
  breakdown_status TEXT NOT NULL DEFAULT 'pending',
  
  -- Metadata
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_instance_date DATE,       -- Track when last instance was generated
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Check constraints
  CONSTRAINT recurring_templates_recurrence_type_check 
    CHECK (recurrence_type IN ('daily', 'weekly', 'monthly')),
  CONSTRAINT recurring_templates_breakdown_status_check 
    CHECK (breakdown_status IN ('pending', 'breaking_down', 'ready', 'failed')),
  -- Ensure days_of_week is provided for weekly recurrence
  CONSTRAINT recurring_templates_weekly_days_check 
    CHECK (recurrence_type != 'weekly' OR (days_of_week IS NOT NULL AND array_length(days_of_week, 1) > 0)),
  -- Ensure days_of_month is provided for monthly recurrence
  CONSTRAINT recurring_templates_monthly_days_check 
    CHECK (recurrence_type != 'monthly' OR (days_of_month IS NOT NULL AND array_length(days_of_month, 1) > 0))
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_recurring_templates_user_id ON recurring_goal_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_recurring_templates_active ON recurring_goal_templates(user_id, is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_recurring_templates_template_goal ON recurring_goal_templates(template_goal_id);

-- Enable Row Level Security
ALTER TABLE recurring_goal_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own templates
CREATE POLICY "Users can view their own recurring templates"
  ON recurring_goal_templates
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own recurring templates"
  ON recurring_goal_templates
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own recurring templates"
  ON recurring_goal_templates
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own recurring templates"
  ON recurring_goal_templates
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create trigger to auto-update updated_at
CREATE TRIGGER recurring_goal_templates_updated_at
  BEFORE UPDATE ON recurring_goal_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
