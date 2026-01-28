# PRD: Breakdown - Personal Goal Management

## Introduction

A desktop productivity app that transforms vague intentions into clear action plans. Users capture goals at any time horizon (quarterly/monthly/weekly/daily), and the app automatically breaks them down into smaller goals until reaching actionable daily items. Each daily goal gets an **Action Plan** - a structured breakdown with milestones and bite-sized tasks. A Kanban board displays Action Plans with granular progress tracking. Daily AI recommendations surface the right work based on energy and deadlines.

**Core Philosophy:** Overwhelm ≠ too much work. Overwhelm = unclear next action.

**Key Innovation:** Goals cascade automatically. A quarterly goal becomes monthly goals → weekly goals → daily goals → Action Plans. You manage Action Plans on the Kanban; the system handles the hierarchy.

**User-Friendly Language:** This app is for non-technical users. We never use jargon like "PRD" or "sprint". Instead:
- "PRD" → **Action Plan**
- "User Stories" → **Steps** or **Tasks**
- "Acceptance Criteria" → **Done When**
- "Milestones" → **Phases**

## Goals

- Enable frictionless goal capture at any time horizon without planning pressure
- Automatically break down higher-horizon goals into lower-horizon goals until reaching daily goals
- Generate clear Action Plans for each daily goal with phases and tasks
- Display only Action Plans on a Kanban board with granular progress states
- Provide AI-powered daily recommendations based on energy, deadlines, and context
- Create a delightful, cute UI that makes productivity feel approachable

## User Stories

### Epic 1: Goal Capture & Hierarchy

#### US-001: Create a new goal at any horizon
**Description:** As a user, I want to capture a goal at any time horizon so the system can break it down for me.

**Acceptance Criteria:**
- [ ] Goal creation modal with single text input for title
- [ ] Horizon selector: Daily / Weekly / Monthly / Quarterly
- [ ] Optional deadline date picker (auto-calculated based on horizon if not set)
- [ ] Confidence selector: "I know how to do this" / "I need help figuring this out"
- [ ] Optional context field (free text, e.g., "This is for my YC application")
- [ ] Goal saves immediately on submit
- [ ] System immediately begins breakdown cascade
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-002: View goal hierarchy tree
**Description:** As a user, I want to see how my goals break down into sub-goals so I understand the full picture.

**Acceptance Criteria:**
- [ ] Hierarchy view shows goals as expandable tree
- [ ] Root nodes are the original goals I entered
- [ ] Child nodes are AI-generated sub-goals at lower horizons
- [ ] Leaf nodes (daily goals) show link to their Action Plans
- [ ] Color coding by horizon: Quarterly=purple, Monthly=blue, Weekly=green, Daily=orange
- [ ] Collapse/expand all button
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-003: View goals by horizon (flat view)
**Description:** As a user, I want to see all goals at a specific horizon to understand my commitments at that level.

**Acceptance Criteria:**
- [ ] Tab navigation: Daily / Weekly / Monthly / Quarterly
- [ ] Each tab shows only goals at that horizon
- [ ] Goal cards show: title, parent goal (if any), deadline, breakdown status
- [ ] AI-generated goals are visually distinguished (subtle badge)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-004: Edit a goal
**Description:** As a user, I want to edit goal details so I can refine my intentions.

**Acceptance Criteria:**
- [ ] Click goal to open edit modal
- [ ] Can edit: title, deadline, confidence, context
- [ ] Cannot change horizon (would break hierarchy)
- [ ] Warning if goal has children: "Editing this may update the breakdown"
- [ ] Option to keep existing breakdown or regenerate
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-005: Delete a goal
**Description:** As a user, I want to delete goals I no longer want to pursue.

**Acceptance Criteria:**
- [ ] Delete button on goal card (subtle, appears on hover)
- [ ] If goal has children: "Delete this goal and all sub-goals?" with count
- [ ] Cascade delete: goal → child goals → Action Plans → tasks
- [ ] If goal is a child, parent remains intact
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

### Epic 2: Hierarchical Goal Breakdown (AI System)

#### US-006: Automatic goal breakdown cascade
**Description:** As a system, I need to automatically break down goals into sub-goals at the next lower horizon until reaching daily goals.

**Acceptance Criteria:**
- [ ] When a goal is created/updated, breakdown triggers automatically
- [ ] Breakdown chain:
  - Quarterly → generates 2-4 Monthly goals
  - Monthly → generates 2-4 Weekly goals
  - Weekly → generates 2-5 Daily goals
  - Daily → generates 1 Action Plan (see Epic 3)
- [ ] Each generated sub-goal inherits context from parent
- [ ] Deadlines cascade appropriately
- [ ] Breakdown runs asynchronously with progress indicator
- [ ] Typecheck passes

#### US-007: Goal Breakdown Agent (LLM Agent 0)
**Description:** As a system, I need an LLM agent that breaks a goal at horizon N into sub-goals at horizon N-1.

**Acceptance Criteria:**
- [ ] Agent receives: goal title, horizon, deadline, confidence, context, parent chain
- [ ] Agent asks 3-5 clarifying questions if goal is ambiguous (see Prompt Template below)
- [ ] Agent outputs: array of sub-goals with titles and suggested deadlines
- [ ] Sub-goals must be:
  - Specific to the parent goal (not generic)
  - Appropriately scoped for target horizon
  - Collectively exhaustive (completing all = completing parent)
  - Mutually exclusive (minimal overlap)
- [ ] Output is structured JSON with schema validation
- [ ] Typecheck passes

#### US-008: View breakdown status
**Description:** As a user, I want to see the breakdown status of my goals so I know when planning is complete.

**Acceptance Criteria:**
- [ ] Goal cards show breakdown status: pending / breaking down / ready / failed
- [ ] "Breaking down" state shows spinner and current depth (e.g., "Creating weekly goals...")
- [ ] "Ready" means all descendants down to Action Plans are generated
- [ ] "Failed" shows error with retry button
- [ ] Notification when breakdown completes
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-009: Manual adjustment of generated sub-goals
**Description:** As a user, I want to edit, delete, or add AI-generated sub-goals to refine the plan.

**Acceptance Criteria:**
- [ ] AI-generated goals are fully editable like user-created goals
- [ ] Can delete individual sub-goals without affecting siblings
- [ ] Can add new sub-goals at any level manually
- [ ] Adding/editing a sub-goal does not re-trigger parent breakdown
- [ ] Deleting all sub-goals shows prompt to regenerate
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-010: Re-generate breakdown for a goal
**Description:** As a user, I want to regenerate the breakdown if I don't like the AI's suggestions.

**Acceptance Criteria:**
- [ ] "Regenerate" button on goals with children
- [ ] Optional feedback: "What should be different?"
- [ ] Confirmation: "This will replace X sub-goals and Y Action Plans. Continue?"
- [ ] Deletes existing children and regenerates fresh
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

### Epic 3: Action Plan Generation for Daily Goals

#### US-011: Automatic Action Plan generation for daily goals
**Description:** As a system, I need to automatically generate an Action Plan when a daily goal is created.

**Acceptance Criteria:**
- [ ] When a daily goal is created (manually or via breakdown), Action Plan generation triggers
- [ ] Action Plan generation uses the two-step LLM pipeline (see Technical Specs)
- [ ] Action Plan is linked to the daily goal
- [ ] Daily goal status updates: pending → generating → ready
- [ ] Typecheck passes

#### US-012: Action Plan Generator Agent (LLM Agent 1)
**Description:** As a system, I need an LLM agent that creates structured Action Plans for daily goals.

**Acceptance Criteria:**
- [ ] Agent receives: daily goal + full ancestor chain (weekly → monthly → quarterly context)
- [ ] Agent asks clarifying questions if goal is ambiguous
- [ ] Agent outputs structured Action Plan with:
  - Clear objective
  - "Done when" criteria
  - Phases (logical groupings)
  - Tasks within each phase (5-45 min each, action verb starts)
- [ ] No task can start with: "Think about", "Work on", "Finish", "Continue"
- [ ] Typecheck passes

#### US-013: Action Plan Optimizer Agent (LLM Agent 2)
**Description:** As a system, I need an LLM agent that validates and optimizes Action Plans.

**Acceptance Criteria:**
- [ ] Agent receives: generated Action Plan
- [ ] Agent assigns energy level (low/medium/high) to each task
- [ ] Agent validates total estimated time is realistic (<4 hours)
- [ ] Agent flags overloaded plans for user review
- [ ] Agent reorders tasks if dependencies are wrong
- [ ] Typecheck passes

#### US-014: View Action Plan details
**Description:** As a user, I want to view the full Action Plan for a daily goal.

**Acceptance Criteria:**
- [ ] Action Plan view shows: objective, "done when" criteria
- [ ] Shows parent goal hierarchy as breadcrumb (Quarterly > Monthly > Weekly > Daily)
- [ ] Phases displayed as expandable sections
- [ ] Tasks within each phase shown as checklist
- [ ] Each task shows: title, estimated time, energy level (color-coded)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-015: Regenerate Action Plan
**Description:** As a user, I want to regenerate an Action Plan if it doesn't fit my needs.

**Acceptance Criteria:**
- [ ] "Regenerate" button on Action Plan view
- [ ] Optional feedback: "What should be different?"
- [ ] Preserves daily goal, regenerates Action Plan contents
- [ ] Old phases/tasks deleted, new ones created
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

### Epic 4: Kanban Board (Action Plans Only)

#### US-016: View Kanban board
**Description:** As a user, I want to see all my Action Plans on a Kanban board to visualize work status.

**Acceptance Criteria:**
- [ ] Kanban board is the primary/home view of the app
- [ ] Three columns: To-do | In Progress | Complete
- [ ] Only Action Plans appear on the board (not goals, not individual tasks)
- [ ] Each card shows: daily goal title, parent goal name, task progress (e.g., "3/8 tasks"), deadline
- [ ] Cards are draggable between columns
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-017: In Progress sub-states
**Description:** As a user, I want to see granular progress within "In Progress" so I know how far along each Action Plan is.

**Acceptance Criteria:**
- [ ] "In Progress" column has 3 swimlanes: Just Started | Midway | Almost Done
- [ ] Sub-state is auto-calculated based on task completion:
  - Just Started: 1-33% of tasks complete
  - Midway: 34-66% of tasks complete
  - Almost Done: 67-99% of tasks complete
- [ ] Cards automatically move between swimlanes as tasks complete
- [ ] Swimlanes are visually distinct (subtle background color)
- [ ] Manual override allowed (drag between swimlanes)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-018: Move Action Plan to To-do
**Description:** As a user, I want to move an Action Plan to To-do to indicate I haven't started.

**Acceptance Criteria:**
- [ ] Drag card to To-do column
- [ ] Status updates to 'todo'
- [ ] All tasks remain intact
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-019: Move Action Plan to In Progress
**Description:** As a user, I want to move an Action Plan to In Progress when I start working.

**Acceptance Criteria:**
- [ ] Drag card to In Progress column
- [ ] Status updates to 'in_progress'
- [ ] Card lands in appropriate swimlane based on task completion %
- [ ] If no tasks complete, lands in "Just Started"
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-020: Move Action Plan to Complete
**Description:** As a user, I want to move an Action Plan to Complete when finished.

**Acceptance Criteria:**
- [ ] Drag card to Complete column
- [ ] If not all tasks complete, prompt: "Mark all remaining tasks as done?"
- [ ] Status updates to 'completed'
- [ ] Parent daily goal status updates to 'completed'
- [ ] Cascade check: if all sibling daily goals complete, mark parent weekly goal complete, etc.
- [ ] Celebration animation (confetti)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-021: Filter Kanban by goal hierarchy
**Description:** As a user, I want to filter the Kanban to see Action Plans from a specific goal.

**Acceptance Criteria:**
- [ ] Filter dropdown showing goal hierarchy
- [ ] Can filter by: All, specific Quarterly goal, specific Monthly goal, specific Weekly goal
- [ ] Selected filter persists across sessions
- [ ] Clear filter button to show all
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-022: Quick task toggle from Kanban
**Description:** As a user, I want to quickly complete tasks without leaving the Kanban view.

**Acceptance Criteria:**
- [ ] Click card to expand inline task list
- [ ] Checkboxes to complete individual tasks
- [ ] Task completion updates progress and swimlane in real-time
- [ ] Collapse task list by clicking elsewhere
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-023: Kanban card color coding
**Description:** As a user, I want Action Plan cards colored by their root goal so I can see strategic alignment.

**Acceptance Criteria:**
- [ ] Each quarterly goal gets assigned a color (from cute pastel palette)
- [ ] All descendant Action Plans inherit the color as left border/accent
- [ ] If no quarterly ancestor, uses neutral gray
- [ ] Color legend visible in filter area
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

### Epic 5: Daily Recommendations ("My Day")

#### US-024: Set daily energy level
**Description:** As a user, I want to indicate my energy level so recommendations match my capacity.

**Acceptance Criteria:**
- [ ] Daily prompt when opening app: "How's your energy today?"
- [ ] Three options with cute icons: Low (battery 1/3), Medium (battery 2/3), High (battery 3/3)
- [ ] Selection saves to daily_states table
- [ ] Can change energy level anytime from header
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-025: View daily recommendations ("My Day")
**Description:** As a user, I want AI-powered recommendations for what to work on today.

**Acceptance Criteria:**
- [ ] "My Day" panel (collapsible sidebar or dedicated view)
- [ ] Shows 3-5 recommended Action Plans/tasks for today
- [ ] Each recommendation shows:
  - Title
  - Parent goal context
  - "Why today?" explanation
  - Estimated time
  - Energy match indicator
- [ ] Recommendations consider: deadlines, energy level, dependencies, momentum
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-026: Daily Recommendation Agent (LLM Agent 3)
**Description:** As a system, I need an AI agent that generates personalized daily recommendations.

**Acceptance Criteria:**
- [ ] Agent receives: all active Action Plans, today's energy level, recent completion history, deadlines
- [ ] Agent outputs: ranked list of 5-7 recommendations with reasons
- [ ] Prioritization factors:
  - Deadline proximity (urgent items surface)
  - Energy match (low energy day = low energy tasks)
  - Momentum (continue Action Plans that are "Almost Done")
  - Strategic importance (from high-priority quarterly goals)
  - Dependencies (unblock other work)
- [ ] Agent explains each recommendation in 1 sentence
- [ ] Typecheck passes

#### US-027: Accept/dismiss recommendations
**Description:** As a user, I want to accept or dismiss daily recommendations.

**Acceptance Criteria:**
- [ ] "Start" button → opens Action Plan, marks as in_progress
- [ ] "Not today" button → dismisses for today, AI may suggest alternative
- [ ] "Hide this" button → excludes from future recommendations
- [ ] Accepted items appear at top of Kanban "In Progress"
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-028: Recommendation refresh
**Description:** As a user, I want to refresh recommendations after completing items.

**Acceptance Criteria:**
- [ ] "Refresh" button regenerates recommendations
- [ ] Auto-refresh when energy level changes
- [ ] Auto-refresh when a recommended Action Plan is completed
- [ ] Loading state during regeneration
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-029: End of day summary
**Description:** As a user, I want to see what I accomplished at the end of the day.

**Acceptance Criteria:**
- [ ] Trigger at configurable time (default 6pm) or manual
- [ ] Shows: Action Plans completed, tasks completed, total focused time
- [ ] Compares to recommendations: "You completed 4/5 recommended items"
- [ ] Suggests tomorrow's focus based on what remains
- [ ] Option to add reflection notes
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

### Epic 6: Weekly Review

#### US-030: View weekly summary
**Description:** As a user, I want a strategic weekly summary of progress across all goals.

**Acceptance Criteria:**
- [ ] Weekly Review accessible from main nav
- [ ] Shows week date range
- [ ] "What moved the needle" section: completed Action Plans grouped by quarterly goal
- [ ] "What stalled" section: Action Plans stuck in "Just Started" for >3 days
- [ ] "What's blocked" section: Action Plans with unmet dependencies
- [ ] Goal hierarchy progress bars (e.g., "Q1 Goal: 45% complete")
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-031: View AI weekly insights
**Description:** As a user, I want AI insights for strategic adjustments.

**Acceptance Criteria:**
- [ ] "AI Insights" section in Weekly Review
- [ ] Insights include:
  - Goals to consider dropping (low progress, low priority)
  - Action Plans to defer (not urgent)
  - Goals needing re-breakdown (children aren't progressing)
  - Overcommitment warnings (too many active Action Plans)
- [ ] Each insight has a reason and one-click action
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-032: Save weekly reflection
**Description:** As a user, I want to save reflection notes for the week.

**Acceptance Criteria:**
- [ ] Free-text reflection input
- [ ] Optional structured fields: "Biggest win", "Biggest blocker", "Next week's focus"
- [ ] Saves to reflections table
- [ ] Previous weeks viewable in archive
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

### Epic 7: Authentication & Data Sync

#### US-033: User registration
**Description:** As a new user, I want to create an account.

**Acceptance Criteria:**
- [ ] Registration form: email + password
- [ ] Supabase Auth integration
- [ ] Email verification required
- [ ] Redirect to onboarding after verification
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-034: User login
**Description:** As a returning user, I want to log in.

**Acceptance Criteria:**
- [ ] Login form: email + password
- [ ] "Remember me" checkbox
- [ ] "Forgot password" link with reset flow
- [ ] Redirect to Kanban board after login
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-035: Real-time data sync
**Description:** As a user, I want my data to sync in real-time across devices.

**Acceptance Criteria:**
- [ ] Supabase Realtime subscriptions for goals, Action Plans, tasks
- [ ] Changes reflect within 2 seconds
- [ ] Offline indicator when disconnected
- [ ] Typecheck passes

---

### Epic 8: Desktop App Shell

#### US-036: Electron app packaging
**Description:** As a developer, I need to package the app for desktop distribution.

**Acceptance Criteria:**
- [ ] Electron wrapper
- [ ] Builds for macOS (.dmg), Windows (.exe), Linux (.AppImage)
- [ ] App icon and name configured
- [ ] Auto-updater configured
- [ ] Typecheck passes

#### US-037: System tray integration
**Description:** As a user, I want quick access from system tray.

**Acceptance Criteria:**
- [ ] App minimizes to tray
- [ ] Tray icon shows number of "In Progress" Action Plans
- [ ] Click to restore window
- [ ] Right-click menu: "My Day", "Open Kanban", "Quit"
- [ ] Typecheck passes

#### US-038: Global keyboard shortcut
**Description:** As a user, I want a global shortcut for quick capture.

**Acceptance Criteria:**
- [ ] Configurable shortcut (default: Cmd/Ctrl + Shift + G)
- [ ] Opens quick-capture modal even when minimized
- [ ] Can add goal or view today's recommendations
- [ ] Typecheck passes

---

### Epic 9: Cute UI Design System

#### US-039: Design system foundation
**Description:** As a developer, I need a consistent cute design system.

**Acceptance Criteria:**
- [ ] Color palette: soft pastels (lavender, mint, peach, sky blue) + coral accent
- [ ] Typography: Nunito for headings, Inter for body
- [ ] Border radius: 12-16px on cards
- [ ] Shadows: soft, diffused
- [ ] Spacing scale: 4px base
- [ ] Typecheck passes

#### US-040: Cute micro-interactions
**Description:** As a user, I want delightful micro-interactions.

**Acceptance Criteria:**
- [ ] Button hover: subtle scale + color shift
- [ ] Action Plan completion: confetti burst
- [ ] Kanban drag: card lifts with shadow
- [ ] Energy selection: battery fills with animation
- [ ] Loading states: cute animated character or bouncing dots
- [ ] Empty states: illustrated characters with encouraging messages
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

#### US-041: Onboarding flow
**Description:** As a new user, I want friendly onboarding.

**Acceptance Criteria:**
- [ ] 4-step carousel after first login:
  - Step 1: "Capture goals at any level"
  - Step 2: "Watch them break down into action plans"
  - Step 3: "Track progress on your board"
  - Step 4: "Get daily recommendations that match your energy"
- [ ] Skip option
- [ ] Cute illustrations for each step
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

---

## Functional Requirements

### Goal Hierarchy
- FR-1: Goals exist at four horizons: quarterly, monthly, weekly, daily
- FR-2: Goals can have parent-child relationships (quarterly → monthly → weekly → daily)
- FR-3: Creating a goal at horizon N triggers automatic breakdown to horizon N-1, recursively until daily
- FR-4: Daily goals always have exactly one Action Plan
- FR-5: Deleting a goal cascades to all descendants

### Breakdown Engine
- FR-6: LLM Agent 0 breaks goals from horizon N to N-1
- FR-7: Breakdown generates 2-5 sub-goals per parent
- FR-8: Sub-goals inherit context and have appropriate deadlines
- FR-9: Users can edit, delete, or regenerate AI-generated sub-goals

### Action Plan Generation
- FR-10: Two-step LLM pipeline: Generator (Agent 1) + Optimizer (Agent 2)
- FR-11: Action Plans contain: objective, done_when criteria, phases, tasks
- FR-12: Tasks are atomic, actionable, time-boxed (5-45 min)

### Kanban Board
- FR-13: Kanban displays only Action Plans (not goals, not individual tasks)
- FR-14: Columns: To-do, In Progress, Complete
- FR-15: In Progress has sub-states: Just Started (1-33%), Midway (34-66%), Almost Done (67-99%)
- FR-16: Sub-state calculated from task completion percentage
- FR-17: Cards are draggable between columns
- FR-18: Completing an Action Plan cascades completion up the goal hierarchy

### Daily Recommendations
- FR-19: LLM Agent 3 generates personalized daily recommendations
- FR-20: Recommendations consider: deadlines, energy, momentum, strategic importance, dependencies
- FR-21: Users can accept, dismiss, or permanently hide recommendations
- FR-22: End of day summary compares accomplishments to recommendations

### Weekly Review
- FR-23: Weekly summary shows progress by goal hierarchy
- FR-24: AI insights identify stalled, blocked, or droppable work
- FR-25: Users can save structured reflections

---

## Non-Goals (Out of Scope)

- **Mobile apps:** Desktop only in v1
- **Team collaboration:** Single-user only
- **Calendar integration:** No Google Calendar/Outlook sync
- **Time tracking:** No Pomodoro or time logging
- **Recurring goals:** No "every week" patterns
- **Third-party integrations:** No Slack, Notion, Linear
- **Offline-first:** Requires internet
- **Manual task creation outside Action Plans:** All tasks come from Action Plan generation
- **Custom Kanban columns:** Fixed column structure
- **Magic link auth:** Email/password only

---

## Design Considerations

### Visual Style: "Soft Productivity"
- **Mood:** Calm, approachable, encouraging
- **Colors:** Soft pastels + one coral accent
- **Typography:** Nunito (headings), Inter (body)
- **Iconography:** Phosphor Icons (rounded, filled)
- **Illustrations:** Friendly characters for empty states

### Key Screens
1. **Kanban Board (Home):** Action Plans as cards, drag-and-drop, filter by goal
2. **My Day:** Daily recommendations sidebar/panel
3. **Goal Tree:** Hierarchy view of all goals and their breakdown
4. **Action Plan Detail:** Full plan with phases and tasks
5. **Weekly Review:** Dashboard with progress and AI insights

### Interaction Principles
- Kanban is the primary interaction surface
- Goals are background context; Action Plans are foreground action
- Recommendations reduce decision fatigue
- Celebrate completions with appropriate delight

### Language Guidelines (Non-Technical Users)
| Technical Term | User-Friendly Term |
|----------------|-------------------|
| PRD | Action Plan |
| User Story | Step / Task |
| Acceptance Criteria | Done When |
| Milestone | Phase |
| Sprint | Week |
| Backlog | To-do |
| Scope | What's included |
| Dependencies | Blockers |

---

## Technical Considerations

### Stack
- **Frontend:** React + TypeScript
- **Desktop:** Electron
- **Styling:** Tailwind CSS + Radix UI
- **State:** Zustand
- **Backend:** Supabase (Postgres + Auth + Realtime + Edge Functions)
- **LLM:** OpenAI GPT-4 or Anthropic Claude

### Database Schema (Supabase)

```sql
-- Users handled by Supabase Auth

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  parent_goal_id uuid references goals(id) on delete cascade,
  title text not null,
  horizon text not null check (horizon in ('daily', 'weekly', 'monthly', 'quarterly')),
  deadline date,
  confidence_level text check (confidence_level in ('known', 'unknown')),
  context text,
  status text default 'active' check (status in ('active', 'completed', 'dropped')),
  breakdown_status text default 'pending' check (breakdown_status in ('pending', 'breaking_down', 'ready', 'failed')),
  is_ai_generated boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_goals_parent on goals(parent_goal_id);
create index idx_goals_user_horizon on goals(user_id, horizon);

create table action_plans (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid references goals(id) on delete cascade unique,
  objective text,
  done_when text[],
  constraints text[],
  risks text[],
  kanban_status text default 'todo' check (kanban_status in ('todo', 'in_progress', 'completed')),
  kanban_color text,
  ai_context jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table phases (
  id uuid primary key default gen_random_uuid(),
  action_plan_id uuid references action_plans(id) on delete cascade,
  title text not null,
  sort_order int not null,
  status text default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  created_at timestamptz default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  phase_id uuid references phases(id) on delete cascade,
  title text not null,
  estimated_minutes int check (estimated_minutes between 5 and 45),
  energy_required text check (energy_required in ('low', 'medium', 'high')),
  status text default 'pending' check (status in ('pending', 'completed')),
  sort_order int not null,
  created_at timestamptz default now(),
  completed_at timestamptz
);

create table daily_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  date date not null,
  energy_level text check (energy_level in ('low', 'medium', 'high')),
  unique (user_id, date)
);

create table daily_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  date date not null,
  action_plan_id uuid references action_plans(id) on delete cascade,
  reason text,
  priority int,
  status text default 'pending' check (status in ('pending', 'accepted', 'dismissed', 'hidden')),
  created_at timestamptz default now()
);

create table reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  week_start date not null,
  summary text,
  biggest_win text,
  biggest_blocker text,
  next_week_focus text,
  ai_insights jsonb,
  created_at timestamptz default now(),
  unique (user_id, week_start)
);

-- Helper functions
create or replace function get_action_plan_progress(plan_uuid uuid)
returns int as $$
  select coalesce(
    (select round(100.0 * count(*) filter (where status = 'completed') / nullif(count(*), 0))
     from tasks t
     join phases p on t.phase_id = p.id
     where p.action_plan_id = plan_uuid),
    0
  )::int;
$$ language sql stable;

create or replace function get_action_plan_substate(plan_uuid uuid)
returns text as $$
  declare
    progress int;
  begin
    progress := get_action_plan_progress(plan_uuid);
    if progress = 0 then return 'not_started';
    elsif progress <= 33 then return 'just_started';
    elsif progress <= 66 then return 'midway';
    elsif progress < 100 then return 'almost_done';
    else return 'completed';
    end if;
  end;
$$ language plpgsql stable;

-- Enable RLS on all tables
alter table goals enable row level security;
alter table action_plans enable row level security;
alter table phases enable row level security;
alter table tasks enable row level security;
alter table daily_states enable row level security;
alter table daily_recommendations enable row level security;
alter table reflections enable row level security;

-- RLS policies
create policy "Users own goals" on goals for all using (auth.uid() = user_id);
create policy "Users own action_plans" on action_plans for all using (
  goal_id in (select id from goals where user_id = auth.uid())
);
create policy "Users own phases" on phases for all using (
  action_plan_id in (select ap.id from action_plans ap join goals g on ap.goal_id = g.id where g.user_id = auth.uid())
);
create policy "Users own tasks" on tasks for all using (
  phase_id in (
    select p.id from phases p
    join action_plans ap on p.action_plan_id = ap.id
    join goals g on ap.goal_id = g.id
    where g.user_id = auth.uid()
  )
);
create policy "Users own daily_states" on daily_states for all using (auth.uid() = user_id);
create policy "Users own recommendations" on daily_recommendations for all using (auth.uid() = user_id);
create policy "Users own reflections" on reflections for all using (auth.uid() = user_id);
```

---

## LLM Agent Specifications

### Agent 0: Goal Breakdown Agent

**Purpose:** Break a goal at horizon N into sub-goals at horizon N-1.

**Prompt Template:**
```
You are helping someone break down their goals into smaller, actionable pieces.

## The Goal
Title: {goal_title}
Level: {horizon} (Quarterly/Monthly/Weekly)
Deadline: {deadline}
Context: {context}
Confidence: {confidence} ("I know how" or "I need help")

## Your Job

1. If the goal is unclear, ask 3-5 clarifying questions with lettered options:
   Example:
   1. What's the main outcome you want?
      A. [Option]
      B. [Option]
      C. [Option]
      D. Other: [please specify]

2. Once clear, break this {horizon} goal into {target_horizon} goals.

## Rules
- Generate 2-5 sub-goals
- Each sub-goal must be specific (not generic like "make progress")
- Sub-goals should be completable within their horizon timeframe
- Completing ALL sub-goals should complete the parent goal
- Sub-goals should not overlap significantly
- Assign realistic deadlines that fit within the parent deadline

## Output Format (JSON)
{
  "needs_clarification": true/false,
  "questions": [...] // if needs_clarification
  "sub_goals": [
    {
      "title": "...",
      "suggested_deadline": "YYYY-MM-DD",
      "why": "Brief explanation of why this sub-goal matters"
    }
  ]
}
```

---

### Agent 1: Action Plan Generator

**Purpose:** Create a structured Action Plan for a daily goal.

**Prompt Template:**
```
You are helping someone create a clear action plan for their daily goal.

## The Daily Goal
Title: {daily_goal_title}
Part of: {parent_chain} (Weekly > Monthly > Quarterly context)
Context: {context}

## Your Job

1. If the goal is unclear, ask 3-5 clarifying questions with lettered options.

2. Once clear, create an Action Plan with:
   - **Objective:** One sentence describing what "done" looks like
   - **Done When:** 3-5 specific, verifiable criteria
   - **Phases:** Logical groupings of tasks (2-4 phases)
   - **Tasks:** Specific actions within each phase

## Task Rules
- Each task must be atomic (one action)
- Each task must start with an action verb (Write, Create, Review, Send, etc.)
- Each task must take 5-45 minutes
- NO tasks starting with: "Think about", "Work on", "Finish", "Continue"
- Tasks must be specific enough that someone else could do them

## Output Format (JSON)
{
  "needs_clarification": true/false,
  "questions": [...],
  "action_plan": {
    "objective": "...",
    "done_when": ["...", "..."],
    "phases": [
      {
        "title": "Phase name",
        "tasks": [
          {"title": "Task description", "estimated_minutes": 15}
        ]
      }
    ]
  }
}
```

---

### Agent 2: Action Plan Optimizer

**Purpose:** Validate and enhance Action Plans with energy levels and sequencing.

**Prompt Template:**
```
You are reviewing an Action Plan to make sure it's realistic and well-organized.

## The Action Plan
{action_plan_json}

## Your Job

1. Assign energy level to each task:
   - "low": Routine, doesn't require deep focus (emails, simple edits)
   - "medium": Requires some focus but not intense (research, drafting)
   - "high": Requires deep concentration (complex writing, problem-solving)

2. Check total time is realistic (<4 hours of focused work)

3. Verify task order makes sense (dependencies first)

4. Flag any issues:
   - Tasks too vague
   - Tasks too large (>45 min)
   - Unrealistic total time
   - Wrong order

## Output Format (JSON)
{
  "is_valid": true/false,
  "issues": ["..."],
  "optimized_plan": {
    "phases": [
      {
        "title": "...",
        "tasks": [
          {
            "title": "...",
            "estimated_minutes": 15,
            "energy_required": "low/medium/high"
          }
        ]
      }
    ]
  },
  "total_minutes": 180,
  "warnings": ["..."]
}
```

---

### Agent 3: Daily Recommendation Agent

**Purpose:** Generate personalized daily recommendations based on context.

**Prompt Template:**
```
You are helping someone decide what to work on today.

## Today's Context
Energy Level: {energy_level} (low/medium/high)
Date: {today}

## Active Action Plans
{action_plans_json}
// Each includes: title, parent goal, deadline, progress %, tasks remaining

## Recent History
Completed yesterday: {yesterday_completed}
Stuck items: {stuck_items} (in "Just Started" for >3 days)

## Your Job

Recommend 3-5 items to focus on today, prioritizing:
1. **Deadline proximity** - Urgent items first
2. **Energy match** - Low energy day = low energy tasks
3. **Momentum** - Continue "Almost Done" items to completion
4. **Strategic value** - Items from important quarterly goals
5. **Unblocking** - Items that unblock other work

## Output Format (JSON)
{
  "recommendations": [
    {
      "action_plan_id": "uuid",
      "reason": "One sentence explaining why today",
      "priority": 1,
      "energy_match": "good/okay/stretch"
    }
  ],
  "summary": "Brief overview of the recommended day"
}
```

---

## Success Metrics

- **Goal Capture:** Time from idea to saved goal < 20 seconds
- **Breakdown Quality:** < 20% of AI-generated sub-goals are deleted/edited
- **Kanban Adoption:** Users move Action Plans between columns 5+ times/week
- **Recommendation Acceptance:** 60%+ of daily recommendations are accepted
- **Action Plan Completion Rate:** 70%+ reach "Complete" within deadline
- **Weekly Engagement:** 50%+ of active users open Weekly Review
- **Retention:** 40% weekly active retention after 4 weeks

---

## Open Questions

1. **Breakdown depth limits:** Should we cap hierarchy depth (e.g., max 4 levels)?
2. **Cross-goal dependencies:** Can tasks in one Action Plan depend on tasks in another?
3. **Partial breakdown:** Can users stop breakdown at weekly and manually add daily goals?
4. **Energy calibration:** How do we learn what "low energy" means for each user?
5. **Overdue handling:** How do Action Plans past deadline appear on Kanban?
6. **Goal archiving:** Should completed quarterly goals auto-archive?
7. **Dark mode:** Include in v1?

---

## Appendix: Breakdown Example

### User Input
```
Quarterly Goal: "Launch MVP of my SaaS product"
Deadline: March 31
Confidence: "I need help figuring this out"
Context: "Solo founder, B2B invoicing tool"
```

### AI Breakdown Cascade

**Monthly Goals (generated):**
1. "Complete core invoicing features" (Jan 31)
2. "Build user login and onboarding" (Feb 15)
3. "Create landing page and start marketing" (Mar 15)
4. "Get 5 beta users and gather feedback" (Mar 31)

**Weekly Goals for "Complete core invoicing features":**
1. "Design database structure for invoices" (Week 1)
2. "Build invoice create/edit/delete features" (Week 2)
3. "Create invoice display screens" (Week 3)
4. "Add PDF generation and email sending" (Week 4)

**Daily Goals for "Design database structure for invoices":**
1. "Research what data invoices need"
2. "Draft the database tables"
3. "Review against best practices"
4. "Create the database and sample data"

**Action Plan for "Research what data invoices need":**

```
Objective: Understand what information invoices typically contain

Done When:
- List of 10+ common invoice fields documented
- Notes on which fields are required vs optional
- Examples saved from 3+ real invoicing tools

Phases:

1. Research Phase
   - [ ] List 5 popular invoicing tools (15 min) [low energy]
   - [ ] Screenshot sample invoices from each (20 min) [low energy]
   - [ ] Identify common fields across all (15 min) [medium energy]

2. Documentation Phase
   - [ ] Create "Invoice Fields" document (10 min) [low energy]
   - [ ] List required vs optional fields (15 min) [medium energy]
   - [ ] Add notes on edge cases (15 min) [medium energy]
```

This Action Plan appears on the Kanban in "To-do", colored with the quarterly goal's assigned color (e.g., lavender).

---

*PRD generated for: Breakdown - Personal Goal Management*
*Platform: Desktop (Electron)*
*Scope: Full feature set with hierarchical breakdown and Kanban*
*Backend: Supabase*
*Language: User-friendly (non-technical)*
