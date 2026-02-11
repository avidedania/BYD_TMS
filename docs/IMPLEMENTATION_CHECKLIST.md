# BYD_TMS - Implementation Checklist

**Quick Reference for Development Team**

---

## 🔴 CRITICAL (Deploy-Blocking) - 6-9 hours

### ✅ Task 1: Email Notification System (3-4h)
- [ ] Choose email provider (SendGrid/Mailgun/Resend)
- [ ] Install email SDK
- [ ] Create `lib/email.ts` utility
- [ ] Create `app/api/email/route.ts` endpoint
- [ ] Create 8 email templates:
  - [ ] Welcome email
  - [ ] Password reset email
  - [ ] Job assigned email
  - [ ] Task assigned email
  - [ ] Comment added email
  - [ ] File uploaded email
  - [ ] Status change email
  - [ ] Deadline reminder email
- [ ] Integrate email sending in `lib/notifications.ts`
- [ ] Add welcome email to user creation
- [ ] Add email credentials to `.env.local`
- [ ] Test all email triggers

### ✅ Task 2: Job Fields Database Migration (1-2h)
- [ ] Create migration file: `supabase/migrations/YYYYMMDDHHMMSS_add_job_fields.sql`
- [ ] Add columns: brand, medium, size, quantity, priority
- [ ] Set default priority to 'medium'
- [ ] Update existing jobs with defaults
- [ ] Test job creation with all fields
- [ ] Test job editing
- [ ] Verify priority filter works

### ✅ Task 3: Job Number Auto-Generation (1-2h)
- [ ] Create migration: `supabase/migrations/YYYYMMDDHHMMSS_add_job_number.sql`
- [ ] Add `job_number` column (VARCHAR 20, UNIQUE)
- [ ] Create `generate_job_number()` function
- [ ] Migrate existing jobs (generate numbers retroactively)
- [ ] Update `app/api/jobs/route.ts` POST handler
- [ ] Update `AddEditJobDialog.tsx` (display job_number, remove manual input)
- [ ] Update `JobDetailsDialog.tsx` (show job_number)
- [ ] Update all job list views (show job_number)
- [ ] Test job creation generates number

---

## 🟠 HIGH PRIORITY - 8-12 hours

### ✅ Task 4: File Version Control (4-5h)
- [ ] Create migration: `supabase/migrations/YYYYMMDDHHMMSS_add_file_versions.sql`
- [ ] Create `file_versions` table
- [ ] Add `current_version` column to `attachments`
- [ ] Modify `FileUpload.tsx` to track versions
- [ ] Implement version cleanup (keep last 3)
- [ ] Add version history UI to `AttachmentSection.tsx`
- [ ] Add version download functionality
- [ ] Test version tracking

### ✅ Task 5: Login Security (2-3h)
- [ ] Implement rate limiting in `app/api/auth/login/route.ts`
- [ ] Add session timeout check in `middleware.ts`
- [ ] Create password reset flow:
  - [ ] `app/api/auth/reset-password/route.ts`
  - [ ] `app/reset-password/page.tsx`
  - [ ] Email template for reset
- [ ] Add 8-character minimum validation in `app/login/page.tsx`
- [ ] Test rate limiting
- [ ] Test session timeout
- [ ] Test password reset flow

### ✅ Task 6: System Configuration Panel (2-3h)
- [ ] Create migration: `supabase/migrations/YYYYMMDDHHMMSS_add_settings.sql`
- [ ] Create `settings` table
- [ ] Create `app/admin_dashboard/settings/page.tsx`
- [ ] Create `lib/settings.ts` utility
- [ ] Add settings form (company name, logo, prefix, email from name)
- [ ] Add logo upload functionality
- [ ] Update `DashboardHeader.tsx` to use company name/logo
- [ ] Update email templates to use settings
- [ ] Test settings save/load

---

## 🟡 MEDIUM PRIORITY - 13-19 hours

### ✅ Task 7: Notification Preferences (2-3h)
- [ ] Add `notification_preferences` column/table
- [ ] Create preferences UI in profile page
- [ ] Add master toggle (enable/disable all emails)
- [ ] Add per-event toggles
- [ ] Update email sending to check preferences
- [ ] Test preferences

### ✅ Task 8: Bulk File Download (1-2h)
- [ ] Create ZIP generation API endpoint
- [ ] Add 500MB limit check
- [ ] Add bulk download button to `AttachmentSection.tsx`
- [ ] Test ZIP generation
- [ ] Test size limit enforcement

### ✅ Task 9: Documentation (6-8h)
- [ ] Write User Manual (15-20 pages PDF)
  - [ ] Login and authentication
  - [ ] User, job, task creation
  - [ ] File upload and comments
  - [ ] Dashboard navigation
  - [ ] Common workflows
- [ ] Write Technical Documentation (10-15 pages PDF)
  - [ ] System architecture
  - [ ] API endpoints reference
  - [ ] Database schema diagram
  - [ ] Deployment guide
  - [ ] Troubleshooting guide
- [ ] Export to PDF format

### ✅ Task 10: Training Sessions (4-6h)
- [ ] Prepare Session 1 materials (Administrator Training)
- [ ] Prepare Session 2 materials (End User Training)
- [ ] Schedule sessions with client
- [ ] Conduct Session 1 (1 hour)
- [ ] Conduct Session 2 (1 hour)
- [ ] Record sessions
- [ ] Share recordings with client

---

## 📊 PROGRESS TRACKING

### Phase 1: Critical (Days 1-2)
- [ ] Task 1: Email Notifications
- [ ] Task 2: Job Fields Migration
- [ ] Task 3: Job Number Generation

### Phase 2: High Priority (Days 3-4)
- [ ] Task 4: File Version Control
- [ ] Task 5: Login Security
- [ ] Task 6: System Configuration

### Phase 3: Polish (Days 5-7)
- [ ] Task 7: Notification Preferences
- [ ] Task 8: Bulk Download
- [ ] Task 9: Documentation
- [ ] Task 10: Training

---

## 🧪 TESTING CHECKLIST

After each task:
- [ ] Test on desktop (1920x1080, 1366x768)
- [ ] Test on mobile (iPhone, Android)
- [ ] Test on tablets
- [ ] Test all three user roles (Admin, Employee, Client)
- [ ] Verify database migrations
- [ ] Check error handling
- [ ] Test with different data sets
- [ ] Verify no console errors

---

## 🚀 DEPLOYMENT CHECKLIST

Before production:
- [ ] All Phase 1 tasks complete
- [ ] All Phase 2 tasks complete
- [ ] Email service configured and tested
- [ ] Database migrations applied
- [ ] Environment variables set
- [ ] SSL certificate installed
- [ ] Rate limiting configured
- [ ] Error logging setup
- [ ] User manual PDF created
- [ ] Technical documentation PDF created
- [ ] Training sessions completed
- [ ] Client sign-off received

---

**Last Updated:** February 11, 2026
