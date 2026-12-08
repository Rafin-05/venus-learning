from django.contrib.auth import authenticate
from django.core.management import call_command, CommandError
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .models import (Certificate, Contest, ContestAttempt, Course, DailyActivity,
                     Enrollment,
                     FocusSession, HackathonSubmission, Lesson, LessonProgress,
                     Rating, User)
from .mentor_models import MentorProfile, MentorSession, SessionRating
from .seed_instructor_data import (COURSES, EVENTS, INSTRUCTORS, JUDGE, LEARNERS,
                                       LESSON_VIDEOS)

PASSWORD = 'TestPass-2026!'
CATEGORIES = {
    'Programming', 'Data Science', 'Design', 'Business', 'Language',
    'Mathematics', 'Science', 'Engineering', 'Health & Medicine',
    'Arts & Music', 'Marketing', 'Finance & Accounting',
    'Personal Development', 'Exam Preparation',
}


@override_settings(DEBUG=True, ENABLE_DEMO_ACCOUNTS=True)
class SeedInstructorMentorCoursesTests(TestCase):
    def seed(self, *args):
        call_command('seed_instructor_mentor_courses', *args, verbosity=0)

    def test_seed_creates_instructors_mentors_judge_courses_and_ratings(self):
        self.seed()
        instructors = User.objects.filter(email__in=[s['email'] for s in INSTRUCTORS])
        self.assertEqual(instructors.count(), 11)
        for instructor in instructors:
            self.assertEqual(instructor.role, 'instructor')
            self.assertTrue(instructor.bio)
            self.assertTrue(instructor.title)
            self.assertTrue(instructor.expertise)
            self.assertTrue(instructor.profile_pic.startswith('/seed/instructors/'))
            profile = MentorProfile.objects.get(user=instructor)
            self.assertTrue(profile.is_available)
            self.assertTrue(profile.qualifications)
            self.assertTrue(profile.topics)
            self.assertGreater(profile.hourly_rate, 0)
            self.assertEqual(Course.objects.filter(instructor=instructor).count(), 3)

        judge = User.objects.get(email=JUDGE['email'])
        self.assertEqual(judge.role, 'judge')
        self.assertTrue(judge.is_verified)
        self.assertTrue(judge.is_active)
        self.assertTrue(judge.bio)
        self.assertIsNotNone(authenticate(email=JUDGE['email'], password=PASSWORD))

        courses = Course.objects.filter(title__in=[c['title'] for c in COURSES])
        self.assertEqual(courses.count(), 33)
        self.assertEqual({c.category for c in courses}, CATEGORIES)
        self.assertTrue(all(c.status == 'approved' for c in courses))
        self.assertTrue(all(c.thumbnail.startswith('/seed/courses/') for c in courses))
        self.assertEqual(len({c.thumbnail for c in courses}), 33)

        lessons = Lesson.objects.filter(unit__course__in=courses)
        self.assertEqual(lessons.count(), 99)
        self.assertEqual(sum(len(v) for v in LESSON_VIDEOS.values()), 99)
        for course in courses:
            self.assertEqual(Lesson.objects.filter(unit__course=course).count(), 3)
        for lesson in lessons:
            self.assertEqual(lesson.lesson_type, 'video')
            self.assertEqual(lesson.provider, 'youtube')
            self.assertTrue(lesson.provider_video_id)
            self.assertGreaterEqual(lesson.duration_seconds, 90)
            self.assertLessEqual(lesson.duration_seconds, 210)

        pictured = User.objects.filter(profile_pic__startswith='/seed/learners/learner-')
        self.assertEqual(pictured.count(), 10)
        learners = User.objects.filter(email__in=[x['email'] for x in LEARNERS])
        self.assertEqual(learners.count(), 10)
        for spec in LEARNERS:
            learner = User.objects.get(email=spec['email'])
            self.assertEqual(learner.full_name, spec['full_name'])
            self.assertEqual(learner.role, 'learner')
            self.assertEqual(learner.title, spec['title'])
            self.assertEqual(learner.bio, spec['bio'])
            self.assertEqual(learner.expertise, spec['expertise'])
            self.assertEqual(learner.profile_pic, f"/seed/learners/{spec['image']}")
            self.assertTrue(learner.check_password(PASSWORD))
            self.assertIn(learner.current_streak, [3, 5, 7, 4, 9, 6, 12, 8, 10, 14])
            self.assertGreaterEqual(
                DailyActivity.objects.filter(user=learner).count(),
                learner.current_streak)
            enrolments = Enrollment.objects.filter(learner=learner, course__in=courses)
            self.assertGreaterEqual(enrolments.count(), 9)
            self.assertEqual(enrolments.filter(completed_at__isnull=False).count(), 3)
            self.assertGreater(enrolments.filter(completed_at__isnull=True).count(), 0)
            self.assertEqual(Certificate.objects.filter(learner=learner, course__in=courses).count(), 3)
            self.assertGreaterEqual(FocusSession.objects.filter(
                learner=learner, target_minutes=30, status='completed').count(), 1)
            self.assertGreaterEqual(FocusSession.objects.filter(
                learner=learner, target_minutes=60, status='completed').count(), 1)
        self.assertEqual(Certificate.objects.filter(learner__in=learners, course__in=courses).count(), 30)
        self.assertEqual(FocusSession.objects.filter(
            learner__in=learners, target_minutes=30, status='completed').count(), 23)
        self.assertEqual(FocusSession.objects.filter(
            learner__in=learners, target_minutes=60, status='completed').count(), 20)
        self.assertGreater(LessonProgress.objects.filter(
            enrollment__learner__in=learners).count(), 0)
        self.assertEqual(Rating.objects.filter(course__in=courses).count(), 99)
        for course in courses:
            self.assertEqual(Rating.objects.filter(course=course).count(), 3)
            self.assertGreaterEqual(Enrollment.objects.filter(course=course).count(), 3)

    def test_seed_creates_contests_hackathons_and_judge_visibility(self):
        self.seed()
        events = Contest.objects.filter(title__in=[e['title'] for e in EVENTS])
        self.assertEqual(events.filter(event_type='contest').count(), 3)
        self.assertEqual(events.filter(event_type='hackathon').count(), 4)
        for event in events:
            self.assertTrue(event.poster_url.startswith('/seed/events/'))
            self.assertTrue(event.description)
            self.assertTrue(event.participation_details)
            self.assertIn('BDT', event.prize)
            self.assertEqual(len(event.prizes), 3)
        self.assertEqual(len({e.poster_url for e in events}), 7)
        contests = events.filter(event_type='contest')
        self.assertTrue(all(len(c.questions) == 5 for c in contests))
        self.assertEqual(ContestAttempt.objects.filter(contest__in=contests).count(), 18)

        ended = Contest.objects.get(title='Build for Bangladesh Hackathon')
        self.assertLess(ended.ends_at, timezone.now())
        self.assertFalse(ended.result_published)
        self.assertIsNone(ended.judge_result_submitted_at)
        self.assertEqual(HackathonSubmission.objects.filter(contest=ended).count(), 10)
        for submission in HackathonSubmission.objects.filter(contest=ended):
            self.assertIn('github.com/venus-learning-test/', submission.project_url)
            self.assertIn('GitHub repository:', submission.description)
            self.assertIn('PDF/project document:', submission.description)
            self.assertIsNone(submission.judge_score)
            self.assertIsNone(submission.judge_rank)
        smart_campus = Contest.objects.get(title='Smart Campus Solutions Hackathon')
        self.assertLess(smart_campus.ends_at, timezone.now())
        self.assertFalse(smart_campus.result_published)
        self.assertIsNone(smart_campus.judge_result_submitted_at)
        self.assertEqual(HackathonSubmission.objects.filter(contest=smart_campus).count(), 10)
        self.assertTrue(all(row.judge_score is None and row.judge_rank is None
                            for row in HackathonSubmission.objects.filter(contest=smart_campus)))
        active = Contest.objects.get(title='AI for Learning Hackathon')
        self.assertLessEqual(active.starts_at, timezone.now())
        self.assertGreater(active.ends_at, timezone.now())
        self.assertEqual(HackathonSubmission.objects.filter(contest=active).count(), 6)
        upcoming = Contest.objects.get(title='Green Campus Innovation Hackathon')
        self.assertGreater(upcoming.starts_at, timezone.now())

        judge = User.objects.get(email=JUDGE['email'])
        client = APIClient()
        client.force_authenticate(judge)
        response = client.get(f'/api/contests/{ended.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 10)
        response = client.get(f'/api/contests/{smart_campus.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 10)
        listed = client.get('/api/contests/')
        smart_row = next(row for row in listed.data['results'] if row['id'] == smart_campus.id)
        self.assertEqual(smart_row['judging_status'], 'awaiting_judging')
        self.assertEqual(smart_row['submission_count'], 10)
        self.assertEqual(smart_row['evaluated_submission_count'], 0)

        mentor_sessions = MentorSession.objects.filter(topic__startswith='Seed mentor session:')
        self.assertEqual(mentor_sessions.count(), 11)
        self.assertTrue(all(row.status == 'completed' for row in mentor_sessions))
        session_ratings = SessionRating.objects.filter(session__in=mentor_sessions)
        self.assertEqual(session_ratings.count(), 11)
        self.assertTrue(all(row.student_id == row.session.student_id and row.mentor_id == row.session.mentor_id and row.comment for row in session_ratings))

    def test_seed_is_idempotent_and_replace_courses_is_opt_in(self):
        learner = User.objects.create_user(
            'keep-me@example.com', 'RealPassword-2026!', role='learner', full_name='Keep Me')
        old_instructor = User.objects.create_user(
            'old@example.com', 'RealPassword-2026!', role='instructor', full_name='Old')
        old_course = Course.objects.create(
            title='Old Course', description='Old', instructor=old_instructor, status='approved')

        self.seed()
        self.assertTrue(Course.objects.filter(pk=old_course.pk).exists())
        counts = self.counts()
        self.seed()
        self.assertEqual(self.counts(), counts)

        self.seed('--replace-courses')
        self.assertFalse(Course.objects.filter(pk=old_course.pk).exists())
        self.assertTrue(User.objects.filter(pk=learner.pk).exists())
        self.assertEqual(Course.objects.count(), 33)
        self.assertEqual(self.counts(), counts)

    def test_seed_requires_both_flags(self):
        with override_settings(DEBUG=True, ENABLE_DEMO_ACCOUNTS=False):
            with self.assertRaises(CommandError):
                self.seed()
        with override_settings(DEBUG=False, ENABLE_DEMO_ACCOUNTS=True):
            with self.assertRaises(CommandError):
                self.seed()

    def counts(self):
        return {
            'instructors': User.objects.filter(email__in=[s['email'] for s in INSTRUCTORS]).count(),
            'mentors': MentorProfile.objects.filter(
                user__email__in=[s['email'] for s in INSTRUCTORS]).count(),
            'judges': User.objects.filter(email=JUDGE['email']).count(),
            'courses': Course.objects.filter(title__in=[c['title'] for c in COURSES]).count(),
            'lessons': Lesson.objects.filter(
                unit__course__title__in=[c['title'] for c in COURSES]).count(),
            'ratings': Rating.objects.filter(
                course__title__in=[c['title'] for c in COURSES]).count(),
            'events': Contest.objects.filter(title__in=[e['title'] for e in EVENTS]).count(),
            'attempts': ContestAttempt.objects.filter(
                contest__title__in=[e['title'] for e in EVENTS]).count(),
            'submissions': HackathonSubmission.objects.filter(
                contest__title__in=[e['title'] for e in EVENTS]).count(),
            'learner_enrolments': Enrollment.objects.filter(
                learner__email__in=[x['email'] for x in LEARNERS],
                course__title__in=[c['title'] for c in COURSES]).count(),
            'certificates': Certificate.objects.filter(
                learner__email__in=[x['email'] for x in LEARNERS],
                course__title__in=[c['title'] for c in COURSES]).count(),
            'focus30': FocusSession.objects.filter(
                learner__email__in=[x['email'] for x in LEARNERS],
                target_minutes=30, status='completed').count(),
            'mentor_sessions': MentorSession.objects.filter(topic__startswith='Seed mentor session:').count(),
            'mentor_session_ratings': SessionRating.objects.filter(session__topic__startswith='Seed mentor session:').count(),
            'focus60': FocusSession.objects.filter(
                learner__email__in=[x['email'] for x in LEARNERS],
                target_minutes=60, status='completed').count(),
        }
