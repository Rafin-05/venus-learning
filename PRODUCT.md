# Product

<!-- impeccable:product-schema 1 -->

> Note on this file: the interview round for this record went unanswered, so facts below are taken from the repository and the team's own records where the code proves them, and anything that could not be proven is marked **(inferred)**. Correct any inferred line rather than treating it as confirmed.

## Platform

web

## Users

- **Learners (primary — inferred).** People taking instructor-led courses on the web: discovering courses, enrolling, watching lessons, taking quizzes and coding challenges, sitting a monitored final exam, and earning a certificate.
- **Instructors.** People who create courses (multi-page: course details, then units with lessons, assignments, quizzes, and a final exam), teach, mentor learners, and withdraw earnings.
- **Administrators.** People who approve courses and instructor registrations, verify finance top-ups, and run the platform. Admins sign in through a separate portal (`/login/admin`).

## Product Purpose

Venus Learning is an AI e-learning platform and the SE 331 capstone project of Imam Hasan Rafin, Imam Hossain Safin, and Kaniz Fatema Ema at Daffodil International University (supervisor: Md. Rashedul Alam). It is a rebuild of a supplied legacy PHP LearnSpace application, not a from-scratch build of the 49-FR proposal.

It exists so learners can take structured, instructor-led courses online — video and document lessons, quizzes, coding challenges, contests, and a final exam — with progress, certificates, mentor help, and payments handled in one place. Success means a learner can go from discovering a course to holding a certificate they earned by passing the final exam.

## Positioning

**(Inferred.)** Learning you can trust: the certificate is earned, not given. A monitored final exam gates certification, video progress is measured honestly (a lesson counts as watched at 90%), and exam monitoring flags suspicious behaviour without recording video.

## Operating Context

- Courses are created by instructors, submitted for review, and stay **Pending** until an admin approves them; learners cannot see a course before approval.
- A lesson counts as watched once the learner has watched 90% of it.
- One final exam per course, locked until all required lessons are 100% complete, taken only through the monitored exam route; regular quizzes stay after their unit or lesson and are unmonitored.
- Exam monitoring is camera alerts only — no video is recorded or stored. Risk score: 0–29 Low, 30–59 Medium, 60+ High.
- Deep Focus sessions (30/60 minutes) with badges; switching tabs ends the session with no badge.
- Mentor hiring: browse mentors, request sessions, live sessions, ratings. Payments use bKash / Nagad / Rocket top-ups held pending admin verification; withdrawals are instructor-only.
- Coding challenges run on a self-hosted Judge0 runner.
- Runs locally in Docker (`docker compose up -d --build`, site at http://localhost:8080) and is designed for a small VPS, not a serverless host.

## Capabilities and Constraints

- Roles: learner, instructor, admin, with separate login portals; a wrong-role sign-in signs the account straight back out with a pointer to the right portal.
- Course discovery, enrolment (free courses enrol and go straight to learning; paid courses are not yet payable in-app), curriculum authoring, categories managed by admins.
- Quizzes, assignments, one final exam per course with an instructor-set pass mark, contests and leaderboard, certificates, learner/instructor profiles with photo upload, issue reporting.
- Stack: Next.js 16.4.2 / React 19 / TypeScript frontend, Django 5.2 + DRF monolith (single `core` app), MySQL 8.4, Redis 7, Nginx, two Gunicorn replicas.
- Demo accounts exist only with `DEBUG=true` and `ENABLE_DEMO_ACCOUNTS=true`; no accounts are bundled or created automatically.
- **(Inferred.)** Free and self-hosted where possible: no paid third-party service is a required dependency of the core learning path.
- Still missing (not yet built): recommender / semantic search, LiveKit live classes.
- Open decision: with a final exam in place, should regular quizzes still block the certificate, or is passing the final enough on its own? **(Undecided.)**

## Brand Commitments

- Name: Venus Learning. The supplied Venus Learning wordmark replaces the old LearnSpace branding.
- Voice: plain, practical, learner-first; no invented claims about courses, outcomes, or results.

## Evidence on Hand

- Repository: `Rafin-05/venus-learning` (Next.js frontend, Django backend, `backend/API_CONTRACT.md`, `docs/TEST_RESULTS.md`).
- Seeded demo data via `docker compose exec api1 python manage.py seed_demo` (sample courses, lessons, quizzes, a coding problem, a contest).
- No testimonials, benchmarks, or public launch claims exist; future work must not fabricate them.

## Product Principles

1. **Certificates are earned.** Nothing unlocks a certificate except passing the final exam.
2. **Monitoring flags, it does not record.** Proctoring alerts on behaviour; it never stores a learner's video.
3. **One clear path per role.** Learners, instructors, and admins each have their own portal and landing page.
4. **Approval before visibility.** No course reaches learners until an admin has approved it.
5. **Free and self-hosted where possible (inferred).** The core path should not depend on a paid service.

## Accessibility & Inclusion

- Visible keyboard focus on links, buttons, and inputs (`outline: 2px solid var(--accent)`).
- Motion is removed under `prefers-reduced-motion`.
- No product-specific accessibility standard has been formally adopted. **(Undecided.)**
