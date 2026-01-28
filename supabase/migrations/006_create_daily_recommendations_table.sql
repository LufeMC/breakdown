-- Migration: Create daily_recommendations table
-- Description: Stores AI-generated daily recommendations for Action Plans

-- ============================================================================
-- DAILY_RECOMMENDATIONS TABLE
-- ============================================================================
-- Stores AI-generated recommendations for which Action Plans to work on each day
-- Based on user's energy level, deadlines, and strategic priorities

CREATE TABLE IF NOT EXISTS daily_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  action_plan_id UUID NOT NULL REFERENCES action_plans(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  priority INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Check constraint for status
  CONSTRAINT daily_recommendations_status_check CHECK (status IN ('pending', 'accepted', 'dismissed', 'hidden'))
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_daily_recommendations_user_id ON daily_recommendations(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_recommendations_user_date ON daily_recommendations(user_id, date);
CREATE INDEX IF NOT EXISTS idx_daily_recommendations_action_plan_id ON daily_recommendations(action_plan_id);

-- Enable Row Level Security
ALTER TABLE daily_recommendations ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own daily recommendations
CREATE POLICY "Users can view their own daily recommendations"
  ON daily_recommendations
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own daily recommendations"
  ON daily_recommendations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own daily recommendations"
  ON daily_recommendations
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own daily recommendations"
  ON daily_recommendations
  FOR DELETE
  USING (auth.uid() = user_id);
