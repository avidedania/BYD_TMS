-- Seed brochure-style creative workflow steps into processes table.
-- Safe to run multiple times: each step is inserted only if not already present (case-insensitive by name).

WITH base AS (
  SELECT COALESCE(MAX(sequence_number), 0) AS max_seq
  FROM processes
),
steps AS (
  SELECT *
  FROM (
    VALUES
      (1,  'Brief', 'Collect initial brief and required inputs'),
      (2,  'Meeting', 'Kickoff / clarification meeting'),
      (3,  'Briefing', 'Internal briefing and task understanding'),
      (4,  'Assignment Objective', 'Define objective and success criteria'),
      (5,  'Brainstorming', 'Generate concepts / directions'),
      (6,  'Insight: Value proposition', 'Clarify the core value proposition / insight'),
      (7,  'What to say', 'Define key messages / content pillars'),
      (8,  'Reasons to believe', 'Supporting points / proof (content)'),
      (9,  'How to say', 'Tone, style, and narrative approach'),
      (10, 'Mood Board', 'Visual references and direction'),
      (11, 'First Presentation', 'First draft/presentation to stakeholders'),
      (12, 'Feedback', 'Collect feedback and notes'),
      (13, 'Iteration - Correction 1', 'Apply first round of corrections'),
      (14, 'Final Visual', 'Finalize design/visuals'),
      (15, 'Copy', 'Finalize copy'),
      (16, 'Content', 'Finalize content blocks/assets'),
      (17, 'Visual (re-check)', 'Final visual QA pass'),
      (18, 'Mandate', 'Mandates/compliance checks'),
      (19, 'CTA', 'Call-to-action finalization'),
      (20, 'Final Approval', 'Final stakeholder/client approval'),
      (21, 'Completion Information', 'Upload completion info / supporting files if any'),
      (22, 'Delivery', 'Deliver final files/outputs'),
      (23, 'Payments', 'Payment confirmation / invoicing'),
      (24, 'Thanks note', 'Send thank-you note'),
      (25, 'Follow up', 'Post-delivery follow-up')
  ) AS v(ord, name, description)
)
INSERT INTO processes (name, description, sequence_number, is_active)
SELECT
  s.name,
  s.description,
  b.max_seq + s.ord,
  TRUE
FROM steps s
CROSS JOIN base b
WHERE NOT EXISTS (
  SELECT 1
  FROM processes p
  WHERE LOWER(p.name) = LOWER(s.name)
);

