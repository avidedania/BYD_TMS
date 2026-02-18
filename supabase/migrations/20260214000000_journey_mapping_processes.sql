-- =====================================================
-- Journey Mapping Process List
-- =====================================================
-- Replaces default processes with the "Journey Mapping Of the Job process" list.
-- Existing processes are deactivated so existing job-process links remain valid.
-- New jobs will only see these process names when assigning.
-- =====================================================

-- Only run if journey mapping list not already applied
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM processes WHERE name = 'Thanks note' AND sequence_number = 35) THEN
    -- Deactivate all existing processes (keeps existing job_processes references intact)
    UPDATE processes SET is_active = false;

    -- Insert journey mapping processes (exact list from spreadsheet)
    INSERT INTO processes (name, description, sequence_number, is_active) VALUES
      ('Date', 'Job process date', 1, true),
      ('Job name', 'Job name', 2, true),
      ('Job Number', 'Job number', 3, true),
      ('Medium- Brochure', 'Medium e.g. Brochure', 4, true),
      ('Size', 'Size', 5, true),
      ('Quantity', 'Quantity', 6, true),
      ('Competiton information if any - we should give uploading option)', 'Competition information with upload option', 7, true),
      ('Meeting', 'Meeting', 8, true),
      ('Briefing', 'Briefing', 9, true),
      ('Assignmnet Objective', 'Assignment objective', 10, true),
      ('Brain Storming', 'Brain storming', 11, true),
      ('Insight: Value proposition', 'Insight and value proposition', 12, true),
      ('What to say', 'What to say', 13, true),
      ('Reasons to belive (Content)', 'Reasons to believe - content', 14, true),
      ('How to say', 'How to say', 15, true),
      ('Mood Board', 'Mood board', 16, true),
      ('Feedback', 'Feedback', 17, true),
      ('Final Visual', 'Final visual', 18, true),
      ('Copy', 'Copy', 19, true),
      ('Content', 'Content', 20, true),
      ('Visual', 'Visual', 21, true),
      ('Mandate', 'Mandate', 22, true),
      ('CTA', 'CTA', 23, true),
      ('Frist Presentation', 'First presentation', 24, true),
      ('Feed back', 'Feedback', 25, true),
      ('Reitriation- Correction 1', 'Reiteration - Correction 1', 26, true),
      ('Visual (2)', 'Visual - revision', 27, true),
      ('Copy (2)', 'Copy - revision', 28, true),
      ('Content (2)', 'Content - revision', 29, true),
      ('Mandate (2)', 'Mandate - revision', 30, true),
      ('CTA (2)', 'CTA - revision', 31, true),
      ('Final Approval', 'Final approval', 32, true),
      ('Delivery', 'Delivery', 33, true),
      ('Payments', 'Payments', 34, true),
      ('Thanks note', 'Thanks note', 35, true);
  END IF;
END $$;
