-- Migration: Create daily_states and reflections tables
-- Description: Tables for tracking daily energy levels and weekly reflections

-- ============================================================================
-- DAILY_STATES TABLE
-- ============================================================================
-- Stores user's daily energy level for matching tasks to current capacity

CREATE TABLE IF NOT EXISTS daily_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  energy_level TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Check constraint for energy_level
  CONSTRAINT daily_states_energy_level_check CHECK (energy_level IN ('low', 'medium', 'high')),

  -- Unique constraint: one energy level per user per day
  CONSTRAINT daily_states_user_date_unique UNIQUE (user_id, date)
);

-- Create index for querying by user_id
CREATE INDEX IF NOT EXISTS idx_daily_states_user_id ON daily_states(user_id);

-- Enable Row Level Security
ALTER TABLE daily_states ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own daily states
CREATE POLICY "Users can view their own daily states"
  ON daily_states
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own daily states"
  ON daily_states
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own daily states"
  ON daily_states
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own daily states"
  ON daily_states
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- REFLECTIONS TABLE
-- ============================================================================
-- Stores weekly reflections with user notes and AI-generated insights

CREATE TABLE IF NOT EXISTS reflections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  summary TEXT,
  biggest_win TEXT,
  biggest_blocker TEXT,
  next_week_focus TEXT,
  ai_insights JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Unique constraint: one reflection per user per week
  CONSTRAINT reflections_user_week_unique UNIQUE (user_id, week_start)
);

-- Create index for querying by user_id
CREATE INDEX IF NOT EXISTS idx_reflections_user_id ON reflections(user_id);

-- Enable Row Level Security
ALTER TABLE reflections ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own reflections
CREATE POLICY "Users can view their own reflections"
  ON reflections
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own reflections"
  ON reflections
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own reflections"
  ON reflections
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reflections"
  ON reflections
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create trigger to auto-update updated_at for reflections
-- (Uses the update_updated_at_column function created in 001_create_goals_table.sql)
CREATE TRIGGER reflections_updated_at
  BEFORE UPDATE ON reflections
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
