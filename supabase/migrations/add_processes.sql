-- Insert 33 default task management processes into existing processes table
-- Note: The processes table already exists in schema.sql with columns:
-- id, name, description, sequence_number, is_active, created_at, updated_at

INSERT INTO processes (name, description, sequence_number, is_active) VALUES
('Project Initiation', 'Initial project setup and requirements gathering', 1, true),
('Client Consultation', 'Meet with client to understand needs and expectations', 2, true),
('Requirement Analysis', 'Analyze and document project requirements', 3, true),
('Feasibility Study', 'Assess technical and business feasibility', 4, true),
('Project Planning', 'Create detailed project plan and timeline', 5, true),
('Resource Allocation', 'Assign team members and resources', 6, true),
('Design Briefing', 'Create design brief and specifications', 7, true),
('Wireframing', 'Create wireframes and mockups', 8, true),
('UI/UX Design', 'Design user interface and experience', 9, true),
('Design Review', 'Review and approve designs with stakeholders', 10, true),
('Development Setup', 'Set up development environment and tools', 11, true),
('Database Design', 'Design database schema and relationships', 12, true),
('Backend Development', 'Develop server-side logic and APIs', 13, true),
('Frontend Development', 'Develop client-side interface', 14, true),
('Integration', 'Integrate frontend with backend services', 15, true),
('Code Review', 'Peer review of code quality and standards', 16, true),
('Unit Testing', 'Write and execute unit tests', 17, true),
('Integration Testing', 'Test integrated components', 18, true),
('Quality Assurance', 'Comprehensive QA testing', 19, true),
('Bug Fixing', 'Identify and fix bugs and issues', 20, true),
('Performance Optimization', 'Optimize application performance', 21, true),
('Security Audit', 'Review and enhance security measures', 22, true),
('Documentation', 'Create technical and user documentation', 23, true),
('User Acceptance Testing', 'Client testing and feedback', 24, true),
('Revisions', 'Implement client feedback and changes', 25, true),
('Deployment Preparation', 'Prepare for production deployment', 26, true),
('Staging Deployment', 'Deploy to staging environment', 27, true),
('Production Deployment', 'Deploy to production environment', 28, true),
('Post-Launch Monitoring', 'Monitor application performance', 29, true),
('Training', 'Train client team on system usage', 30, true),
('Handover', 'Transfer project to client', 31, true),
('Support Setup', 'Set up ongoing support and maintenance', 32, true),
('Project Closure', 'Final review and project closure', 33, true)
ON CONFLICT DO NOTHING;

