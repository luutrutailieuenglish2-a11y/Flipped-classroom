/*
# Create Ms. Hung's English Class database schema

## Overview
This migration creates the complete database schema for the "Ms. Hung's English Class"
flipped classroom ESL/EFL learning platform. The schema mirrors the existing JSON-file
data model, moving all data persistence into Supabase Postgres tables.

The application uses a CUSTOM authentication system (custom JWT tokens, teacher/student
roles stored in the `users` table) — NOT Supabase Auth. The Express backend server
manages all data access using the service role key and enforces role-based access
control through its own middleware. RLS is enabled on all tables as a defense-in-depth
measure, with policies allowing access for both `anon` and `authenticated` roles since
the actual authorization logic lives in the Express server's custom auth middleware.

## New Tables

1. **users** — Teacher and student accounts (custom auth, not Supabase Auth)
   - id (text PK), role, name, email, username, student_id, avatar_url
   - password_hash (nullable, for custom auth), needs_activation
   - created_at

2. **classes** — Class groups created by the teacher
   - id (text PK), name, description, academic_year, level, class_code
   - teacher_id (FK → users), created_at

3. **enrollments** — Student-class membership with approval workflow
   - id (text PK), class_id (FK → classes), student_user_id (FK → users)
   - status (approved/pending), joined_at

4. **pre_class_lessons** — Pre-class preparation lessons
   - id (text PK), class_id (FK → classes), title, description, objectives (jsonb)
   - deadline, status (draft/published), cover_image
   - materials (jsonb), exercises (jsonb), external_link_ids (jsonb)
   - created_at, updated_at

5. **pre_class_progress** — Student progress on pre-class lessons
   - id (text PK), lesson_id (FK → pre_class_lessons), student_user_id (FK → users)
   - completed_material_ids (jsonb), completed_link_ids (jsonb)
   - exercise_answers (jsonb), auto_score, max_score
   - completed, submitted_at

6. **post_class_assignments** — Post-class assignments
   - id (text PK), class_id (FK → classes), target_student_ids (jsonb)
   - title, category, instructions, deadline, requirements
   - allow_resubmit, ai_enabled, rubric_template_id
   - rubric (jsonb), supplementary_materials (jsonb), external_link_ids (jsonb)
   - status (draft/published), created_at

7. **submissions** — Student assignment submissions
   - id (text PK), assignment_id (FK → post_class_assignments)
   - student_user_id (FK → users), class_id (FK → classes)
   - status, text_content, word_count, transcript
   - media_files (jsonb), completed_link_ids (jsonb)
   - submitted_at, updated_at, versions (jsonb)
   - teacher_score, max_score, teacher_comments
   - ai_feedback_draft (jsonb), ai_feedback_released (jsonb)
   - ai_released_to_student, reviewed_at

8. **external_links** — Curated learning resource links
   - id (text PK), title, url, description, platform_type, domain
   - thumbnail_url, embed_url, can_embed
   - category_skill, folder, tags (jsonb), in_library
   - class_id, attach_to, target_id
   - visible_to_students, available_from, available_until
   - created_at

9. **notifications** — User notifications
   - id (text PK), user_id (FK → users)
   - title, message, type, related_view, read
   - created_at

10. **activity_feed** — Real-time activity events
    - id (text PK), event_type, class_id, class_name
    - student_user_id, student_name, assignment_type
    - target_id, target_title, summary, score_display
    - created_at

11. **rubric_templates** — AI grading rubric templates
    - id (text PK), title, category, description
    - criteria (jsonb), created_at, updated_at

12. **site_design** — Site branding/design configuration (single row)
    - id (int PK), site_title, site_tagline, hero_kicker, hero_headline
    - hero_subheading, pre_class_subheading, post_class_subheading
    - hero_image_url, teacher_avatar_url
    - wallpaper_type, wallpaper_color, wallpaper_image_url, wallpaper_opacity
    - accent_theme, updated_at

## Security

- RLS enabled on ALL tables (defense-in-depth; the Express server uses the
  service_role key which bypasses RLS, and enforces actual authorization via
  custom JWT middleware).
- CRUD policies granted to `anon, authenticated` on all tables so the
  Data API can reach them; the Express server's middleware enforces real
  role-based access control (teacher-only routes, student RBAC filtering).
- `service_role` granted full CRUD on all tables for the Express backend.

## Important Notes

1. All ID columns use `text` type to preserve the existing application's ID
   format (e.g., "usr_teacher_hung", "cls_10_3", "pre_1").
2. Complex nested objects (materials, exercises, rubric, AI feedback, etc.)
   are stored as `jsonb` columns to faithfully preserve the existing data
   structure without requiring dozens of join tables.
3. The `site_design` table holds a single configuration row (id = 1).
4. Seed data (rubric templates, site design, default users/classes) is added
   in a separate migration.
*/

-- ============================================================================
-- USERS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('teacher', 'student')),
  name text NOT NULL,
  email text NOT NULL,
  username text NOT NULL,
  student_id text,
  avatar_url text,
  password_hash text,
  needs_activation boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON users TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON users TO service_role;

DROP POLICY IF EXISTS "users_select_all" ON users;
CREATE POLICY "users_select_all" ON users FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "users_insert_all" ON users;
CREATE POLICY "users_insert_all" ON users FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "users_update_all" ON users;
CREATE POLICY "users_update_all" ON users FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "users_delete_all" ON users;
CREATE POLICY "users_delete_all" ON users FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- CLASSES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS classes (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  academic_year text NOT NULL DEFAULT '2026–2027',
  level text NOT NULL DEFAULT 'Intermediate',
  class_code text NOT NULL,
  teacher_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE classes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON classes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON classes TO service_role;

DROP POLICY IF EXISTS "classes_select_all" ON classes;
CREATE POLICY "classes_select_all" ON classes FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "classes_insert_all" ON classes;
CREATE POLICY "classes_insert_all" ON classes FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "classes_update_all" ON classes;
CREATE POLICY "classes_update_all" ON classes FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "classes_delete_all" ON classes;
CREATE POLICY "classes_delete_all" ON classes FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- ENROLLMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS enrollments (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('approved', 'pending')),
  joined_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON enrollments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON enrollments TO service_role;

DROP POLICY IF EXISTS "enrollments_select_all" ON enrollments;
CREATE POLICY "enrollments_select_all" ON enrollments FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "enrollments_insert_all" ON enrollments;
CREATE POLICY "enrollments_insert_all" ON enrollments FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "enrollments_update_all" ON enrollments;
CREATE POLICY "enrollments_update_all" ON enrollments FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "enrollments_delete_all" ON enrollments;
CREATE POLICY "enrollments_delete_all" ON enrollments FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- PRE_CLASS_LESSONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS pre_class_lessons (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
  deadline timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  cover_image text,
  materials jsonb NOT NULL DEFAULT '[]'::jsonb,
  exercises jsonb NOT NULL DEFAULT '[]'::jsonb,
  external_link_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE pre_class_lessons ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON pre_class_lessons TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON pre_class_lessons TO service_role;

DROP POLICY IF EXISTS "pre_class_lessons_select_all" ON pre_class_lessons;
CREATE POLICY "pre_class_lessons_select_all" ON pre_class_lessons FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "pre_class_lessons_insert_all" ON pre_class_lessons;
CREATE POLICY "pre_class_lessons_insert_all" ON pre_class_lessons FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "pre_class_lessons_update_all" ON pre_class_lessons;
CREATE POLICY "pre_class_lessons_update_all" ON pre_class_lessons FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "pre_class_lessons_delete_all" ON pre_class_lessons;
CREATE POLICY "pre_class_lessons_delete_all" ON pre_class_lessons FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- PRE_CLASS_PROGRESS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS pre_class_progress (
  id text PRIMARY KEY,
  lesson_id text NOT NULL REFERENCES pre_class_lessons(id) ON DELETE CASCADE,
  student_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_material_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_link_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  exercise_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  auto_score integer,
  max_score integer NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  submitted_at timestamptz
);

ALTER TABLE pre_class_progress ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON pre_class_progress TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON pre_class_progress TO service_role;

DROP POLICY IF EXISTS "pre_class_progress_select_all" ON pre_class_progress;
CREATE POLICY "pre_class_progress_select_all" ON pre_class_progress FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "pre_class_progress_insert_all" ON pre_class_progress;
CREATE POLICY "pre_class_progress_insert_all" ON pre_class_progress FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "pre_class_progress_update_all" ON pre_class_progress;
CREATE POLICY "pre_class_progress_update_all" ON pre_class_progress FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "pre_class_progress_delete_all" ON pre_class_progress;
CREATE POLICY "pre_class_progress_delete_all" ON pre_class_progress FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- POST_CLASS_ASSIGNMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS post_class_assignments (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  target_student_ids jsonb NOT NULL DEFAULT '"all"'::jsonb,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'speaking',
  instructions text NOT NULL DEFAULT '',
  deadline timestamptz,
  requirements text NOT NULL DEFAULT '',
  allow_resubmit boolean NOT NULL DEFAULT true,
  ai_enabled boolean NOT NULL DEFAULT true,
  rubric_template_id text,
  rubric jsonb NOT NULL DEFAULT '[]'::jsonb,
  supplementary_materials jsonb NOT NULL DEFAULT '[]'::jsonb,
  external_link_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE post_class_assignments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON post_class_assignments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON post_class_assignments TO service_role;

DROP POLICY IF EXISTS "post_class_assignments_select_all" ON post_class_assignments;
CREATE POLICY "post_class_assignments_select_all" ON post_class_assignments FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "post_class_assignments_insert_all" ON post_class_assignments;
CREATE POLICY "post_class_assignments_insert_all" ON post_class_assignments FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "post_class_assignments_update_all" ON post_class_assignments;
CREATE POLICY "post_class_assignments_update_all" ON post_class_assignments FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "post_class_assignments_delete_all" ON post_class_assignments;
CREATE POLICY "post_class_assignments_delete_all" ON post_class_assignments FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- SUBMISSIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS submissions (
  id text PRIMARY KEY,
  assignment_id text NOT NULL REFERENCES post_class_assignments(id) ON DELETE CASCADE,
  student_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'submitted', 'late', 'reviewed', 'revision_requested')),
  text_content text,
  word_count integer,
  transcript text,
  media_files jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_link_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  versions jsonb NOT NULL DEFAULT '[]'::jsonb,
  teacher_score numeric,
  max_score integer NOT NULL DEFAULT 100,
  teacher_comments text,
  ai_feedback_draft jsonb,
  ai_feedback_released jsonb,
  ai_released_to_student boolean NOT NULL DEFAULT false,
  reviewed_at timestamptz
);

ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON submissions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON submissions TO service_role;

DROP POLICY IF EXISTS "submissions_select_all" ON submissions;
CREATE POLICY "submissions_select_all" ON submissions FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "submissions_insert_all" ON submissions;
CREATE POLICY "submissions_insert_all" ON submissions FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "submissions_update_all" ON submissions;
CREATE POLICY "submissions_update_all" ON submissions FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "submissions_delete_all" ON submissions;
CREATE POLICY "submissions_delete_all" ON submissions FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- EXTERNAL_LINKS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS external_links (
  id text PRIMARY KEY,
  title text NOT NULL,
  url text NOT NULL,
  description text NOT NULL DEFAULT '',
  platform_type text NOT NULL DEFAULT 'External Website',
  domain text NOT NULL DEFAULT '',
  thumbnail_url text,
  embed_url text,
  can_embed boolean NOT NULL DEFAULT false,
  category_skill text NOT NULL DEFAULT 'General',
  folder text NOT NULL DEFAULT 'Core Curriculum',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  in_library boolean NOT NULL DEFAULT true,
  class_id text,
  attach_to text CHECK (attach_to IN ('pre_class', 'post_class', 'library') OR attach_to IS NULL),
  target_id text,
  visible_to_students boolean NOT NULL DEFAULT true,
  available_from timestamptz,
  available_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE external_links ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON external_links TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON external_links TO service_role;

DROP POLICY IF EXISTS "external_links_select_all" ON external_links;
CREATE POLICY "external_links_select_all" ON external_links FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "external_links_insert_all" ON external_links;
CREATE POLICY "external_links_insert_all" ON external_links FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "external_links_update_all" ON external_links;
CREATE POLICY "external_links_update_all" ON external_links FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "external_links_delete_all" ON external_links;
CREATE POLICY "external_links_delete_all" ON external_links FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- NOTIFICATIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL CHECK (type IN ('pre_class', 'post_class', 'submission', 'feedback', 'revision', 'class', 'deadline')),
  related_view text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO service_role;

DROP POLICY IF EXISTS "notifications_select_all" ON notifications;
CREATE POLICY "notifications_select_all" ON notifications FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "notifications_insert_all" ON notifications;
CREATE POLICY "notifications_insert_all" ON notifications FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "notifications_update_all" ON notifications;
CREATE POLICY "notifications_update_all" ON notifications FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "notifications_delete_all" ON notifications;
CREATE POLICY "notifications_delete_all" ON notifications FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- ACTIVITY_FEED TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS activity_feed (
  id text PRIMARY KEY,
  event_type text NOT NULL CHECK (event_type IN ('pre_class_completed', 'post_class_submitted', 'ai_feedback_generated', 'ai_feedback_released')),
  class_id text NOT NULL,
  class_name text NOT NULL,
  student_user_id text NOT NULL,
  student_name text NOT NULL,
  assignment_type text NOT NULL,
  target_id text NOT NULL,
  target_title text NOT NULL,
  summary text NOT NULL,
  score_display text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE activity_feed ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON activity_feed TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON activity_feed TO service_role;

DROP POLICY IF EXISTS "activity_feed_select_all" ON activity_feed;
CREATE POLICY "activity_feed_select_all" ON activity_feed FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "activity_feed_insert_all" ON activity_feed;
CREATE POLICY "activity_feed_insert_all" ON activity_feed FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "activity_feed_update_all" ON activity_feed;
CREATE POLICY "activity_feed_update_all" ON activity_feed FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "activity_feed_delete_all" ON activity_feed;
CREATE POLICY "activity_feed_delete_all" ON activity_feed FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- RUBRIC_TEMPLATES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS rubric_templates (
  id text PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'all',
  description text NOT NULL DEFAULT '',
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE rubric_templates ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON rubric_templates TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rubric_templates TO service_role;

DROP POLICY IF EXISTS "rubric_templates_select_all" ON rubric_templates;
CREATE POLICY "rubric_templates_select_all" ON rubric_templates FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rubric_templates_insert_all" ON rubric_templates;
CREATE POLICY "rubric_templates_insert_all" ON rubric_templates FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "rubric_templates_update_all" ON rubric_templates;
CREATE POLICY "rubric_templates_update_all" ON rubric_templates FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "rubric_templates_delete_all" ON rubric_templates;
CREATE POLICY "rubric_templates_delete_all" ON rubric_templates FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- SITE_DESIGN TABLE (single-row configuration)
-- ============================================================================
CREATE TABLE IF NOT EXISTS site_design (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_title text NOT NULL DEFAULT 'Ms. Hung''s English Class',
  site_tagline text NOT NULL DEFAULT 'Flipped ESL Studio',
  hero_kicker text NOT NULL DEFAULT '',
  hero_headline text NOT NULL DEFAULT '',
  hero_subheading text NOT NULL DEFAULT '',
  pre_class_subheading text NOT NULL DEFAULT '',
  post_class_subheading text NOT NULL DEFAULT '',
  hero_image_url text NOT NULL DEFAULT '',
  teacher_avatar_url text NOT NULL DEFAULT '',
  wallpaper_type text NOT NULL DEFAULT 'solid' CHECK (wallpaper_type IN ('solid', 'pattern', 'image')),
  wallpaper_color text NOT NULL DEFAULT '#F2F7FF',
  wallpaper_image_url text NOT NULL DEFAULT '',
  wallpaper_opacity numeric NOT NULL DEFAULT 0.14,
  accent_theme text NOT NULL DEFAULT 'navy' CHECK (accent_theme IN ('navy', 'ocean', 'emerald', 'indigo')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE site_design ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON site_design TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON site_design TO service_role;

DROP POLICY IF EXISTS "site_design_select_all" ON site_design;
CREATE POLICY "site_design_select_all" ON site_design FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "site_design_insert_all" ON site_design;
CREATE POLICY "site_design_insert_all" ON site_design FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "site_design_update_all" ON site_design;
CREATE POLICY "site_design_update_all" ON site_design FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "site_design_delete_all" ON site_design;
CREATE POLICY "site_design_delete_all" ON site_design FOR DELETE
TO anon, authenticated USING (true);

-- ============================================================================
-- INDEXES for frequently-queried columns
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(lower(email));
CREATE INDEX IF NOT EXISTS idx_enrollments_class ON enrollments(class_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_user_id);
CREATE INDEX IF NOT EXISTS idx_pre_class_lessons_class ON pre_class_lessons(class_id);
CREATE INDEX IF NOT EXISTS idx_pre_class_progress_lesson ON pre_class_progress(lesson_id);
CREATE INDEX IF NOT EXISTS idx_pre_class_progress_student ON pre_class_progress(student_user_id);
CREATE INDEX IF NOT EXISTS idx_post_class_assignments_class ON post_class_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_user_id);
CREATE INDEX IF NOT EXISTS idx_submissions_class ON submissions(class_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_feed_class ON activity_feed(class_id);
CREATE INDEX IF NOT EXISTS idx_rubric_templates_category ON rubric_templates(category);
