/*
# Seed default rubric templates and site design

## Overview
This migration seeds the two default AI grading rubric templates (speaking and writing)
and the default site design configuration row that match the existing JSON-file seed data.

## Seeded Data

1. **rubric_templates** — Two default rubric templates:
   - "ESL Communicative Speaking Rubric" (category: speaking) with 4 criteria
     covering pronunciation, fluency, grammar, and task completion, each with
     4 achievement levels (Exemplary, Proficient, Developing, Emerging).
   - "Academic & Opinion Writing Rubric" (category: writing) with 4 criteria
     covering task achievement, coherence, grammar, and lexical resource,
     each with 4 achievement levels.

2. **site_design** — Single default configuration row (id=1) matching the
   existing default site design:
   - Site title: "Ms. Hung's English Class"
   - Hero image and teacher avatar pointing to bundled asset paths
   - Navy accent theme, solid wallpaper in soft blue (#F2F7FF)

## Security
No security changes — uses existing tables and policies from the schema migration.

## Important Notes
1. Uses explicit IDs (rubric_tpl_speaking, rubric_tpl_writing) matching the
   existing application's seed data so references remain stable.
2. The site_design row is inserted only if it doesn't already exist (idempotent).
3. Rubric templates use INSERT ... ON CONFLICT DO NOTHING so re-running is safe.
*/

-- Seed default site design (single row, id = 1)
INSERT INTO site_design (id, site_title, site_tagline, hero_kicker, hero_headline, hero_subheading, pre_class_subheading, post_class_subheading, hero_image_url, teacher_avatar_url, wallpaper_type, wallpaper_color, wallpaper_image_url, wallpaper_opacity, accent_theme, updated_at)
VALUES (
  1,
  'Ms. Hung''s English Class',
  'Flipped ESL Studio',
  'Flipped Classroom ESL & EFL Learning Hub',
  'Prepare before class, practice deeply after class.',
  'Watch curated lessons before class, record authentic speaking tasks, and grow with personalized AI and teacher feedback.',
  'PRE-CLASS: Get Ready Before Class',
  'POST-CLASS: Practise and Improve',
  '/src/assets/images/hero_classroom_banner_1795750051047.jpg',
  '/src/assets/images/ms_hung_avatar_1795750050453.jpg',
  'solid',
  '#F2F7FF',
  '',
  0.14,
  'navy',
  now()
)
ON CONFLICT (id) DO NOTHING;

-- Seed default speaking rubric template
INSERT INTO rubric_templates (id, title, category, description, criteria, created_at, updated_at)
VALUES (
  'rubric_tpl_speaking',
  'ESL Communicative Speaking Rubric',
  'speaking',
  'Evaluates spoken clarity, natural pacing, grammatical accuracy, and task achievement for short pitches and discussions.',
  '[
    {
      "id": "rc_sp_1",
      "name": "Pronunciation & Intonation",
      "weightPercent": 25,
      "description": "Word stress, final consonants, and natural sentence rhythm.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Consistently clear articulation, accurate word stress, and expressive intonation."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Easily understood with only occasional minor stress or sound slips."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Generally intelligible, though repeated sound omissions require listener effort."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Frequent pronunciation breakdowns make meaning difficult to follow."}
      ]
    },
    {
      "id": "rc_sp_2",
      "name": "Fluency & Coherence",
      "weightPercent": 25,
      "description": "Smoothness of delivery, minimal hesitation, and logical linking.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Natural pace with confident signposting and rare self-correction."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Maintains steady flow with brief natural pauses to organize ideas."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Noticeable pauses or filler words when forming longer sentences."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Fragmented speech with frequent stops and limited linking."}
      ]
    },
    {
      "id": "rc_sp_3",
      "name": "Grammar & Vocabulary Control",
      "weightPercent": 25,
      "description": "Accurate verb tenses, collocations, and unit vocabulary usage.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Rich, natural collocations and accurate mix of simple and complex clauses."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Appropriate topic vocabulary with only minor grammatical slips."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Relies on basic structures; recurring tense or agreement errors."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Limited vocabulary and frequent errors obscure intended meaning."}
      ]
    },
    {
      "id": "rc_sp_4",
      "name": "Task Completion",
      "weightPercent": 25,
      "description": "Fully addresses all prompt parts within the target time.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Addresses every prompt requirement with concrete, engaging examples."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Covers all main prompt points clearly."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Addresses most points but leaves one aspect underdeveloped."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Misses key prompt questions or ends far below target length."}
      ]
    }
  ]'::jsonb,
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

-- Seed default writing rubric template
INSERT INTO rubric_templates (id, title, category, description, criteria, created_at, updated_at)
VALUES (
  'rubric_tpl_writing',
  'Academic & Opinion Writing Rubric',
  'writing',
  'Measures thesis clarity, paragraph cohesion, grammatical range, and lexical precision while preserving student voice.',
  '[
    {
      "id": "rc_wr_1",
      "name": "Task Achievement & Ideas",
      "weightPercent": 30,
      "description": "Clear position, relevant supporting examples, and target word count.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Insightful thesis and well-developed supporting reasons meeting target length."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Clear stance with relevant examples supporting each main point."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Identifiable main idea, though support is brief or slightly repetitive."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Unclear stance or off-topic details below required length."}
      ]
    },
    {
      "id": "rc_wr_2",
      "name": "Coherence & Cohesion",
      "weightPercent": 25,
      "description": "Logical paragraph progression and natural transition signals.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Seamless paragraph unity and varied linking devices used naturally."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Clear paragraph structure with accurate transitions."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Basic sequencing; transitions occasionally feel mechanical."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Ideas appear disconnected without clear paragraph flow."}
      ]
    },
    {
      "id": "rc_wr_3",
      "name": "Grammatical Range & Accuracy",
      "weightPercent": 25,
      "description": "Control of complex sentences, tense consistency, and punctuation.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Consistent accuracy across complex clauses with virtually no slips."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Good sentence variety with occasional non-intrusive errors."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Simple structures mostly accurate; complex clauses show recurring errors."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Frequent grammar and punctuation errors impede comprehension."}
      ]
    },
    {
      "id": "rc_wr_4",
      "name": "Lexical Resource",
      "weightPercent": 20,
      "description": "Precision, collocations, and appropriate register.",
      "levels": [
        {"levelName": "Exemplary", "minPercent": 90, "maxPercent": 100, "descriptor": "Precise academic/descriptive vocabulary and natural collocations."},
        {"levelName": "Proficient", "minPercent": 75, "maxPercent": 89, "descriptor": "Effective vocabulary range with occasional awkward word choice."},
        {"levelName": "Developing", "minPercent": 60, "maxPercent": 74, "descriptor": "Adequate everyday words; some repetition."},
        {"levelName": "Emerging", "minPercent": 0, "maxPercent": 59, "descriptor": "Very limited word range with frequent spelling/meaning errors."}
      ]
    }
  ]'::jsonb,
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;
