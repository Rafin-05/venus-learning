"""Tests for exam monitoring (AI proctoring v1).

Covers: consent is mandatory, enrolled learners can start a session,
event ingest updates the deterministic risk score (including a
LOOKING_AWAY event adding 5), invalid events are
rejected, learners cannot see each other's sessions, instructors can
list and review their own courses' sessions, and a high-risk session
is flagged (not failed) when it ends.

NOTE: verified locally 2026-11-28 against the real codebase with SQLite
(Django 5.2.18 + DRF 3.18.3): all 9 tests pass, and `makemigrations
--check --dry-run` reports no changes (migration 0013 only updates the
LOOKING_AWAY choice label to match the new behaviour; no schema change
beyond that). Still run once in Docker before merge, since production runs
MySQL: docker compose exec api python manage.py test core.test_proctoring
"""

from django.test import TestCase
from rest_framework.test import APIClient

from datetime import timedelta

from django.utils import timezone

from .models import Contest, ContestAttempt, Course, Enrollment, Question, Quiz, User
from .proctor_models import ProctoredExamSession


class ProctoringTests(TestCase):
    def setUp(self):
        self.instructor = User.objects.create_user(
            'proc-inst@test.local', 'SafePass123!', full_name='Tanvir Ahmed',
            role='instructor', is_verified=True, instructor_approved=True)
        self.learner = User.objects.create_user(
            'proc-learner@test.local', 'SafePass123!', full_name='Nusrat Jahan',
            is_verified=True)
        self.other_learner = User.objects.create_user(
            'proc-other@test.local', 'SafePass123!', full_name='Rafi Chowdhury',
            is_verified=True)
        self.admin = User.objects.create_user(
            'proc-admin@test.local', 'SafePass123!', full_name='Admin',
            role='admin', is_staff=True, is_verified=True)
        self.judge = User.objects.create_user(
            'proc-judge@test.local', 'SafePass123!', full_name='Judge',
            role='judge', is_verified=True)
        self.course = Course.objects.create(
            title='Intro to Python', description='Basics', instructor=self.instructor,
            status='approved')
        Enrollment.objects.create(learner=self.learner, course=self.course)
        self.quiz = Quiz.objects.create(
            course=self.course, title='Midterm', owner=self.instructor)
        Question.objects.create(
            quiz=self.quiz, question='What is 2 + 2?', option_a='3', option_b='4',
            option_c='5', option_d='6', correct_answer='b')
        now = timezone.now()
        self.contest = Contest.objects.create(
            owner=self.admin, title='Monitored MCQ Contest',
            starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=1),
            questions=[{'id': 'q1', 'question': '2 + 2?', 'option_a': '3',
                        'option_b': '4', 'correct_answer': 'b'}],
        )
        self.hackathon = Contest.objects.create(
            owner=self.admin, event_type='hackathon', title='Hackathon',
            starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=1),
            questions=[],
        )

    def login(self, email):
        client = APIClient()
        self.assertEqual(
            client.post('/api/auth/login/', {'email': email, 'password': 'SafePass123!'},
                        format='json').status_code, 200)
        return client

    def start(self, email='proc-learner@test.local', consent=True):
        return self.login(email).post('/api/proctoring/', {
            'quiz': self.quiz.id, 'consent_given': consent}, format='json')

    def test_start_requires_consent(self):
        r = self.start(consent=False)
        self.assertEqual(r.status_code, 400)
        self.assertFalse(ProctoredExamSession.objects.exists())

    def test_enrolled_learner_can_start_session(self):
        r = self.start()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['status'], 'active')
        self.assertEqual(r.data['risk_score'], 0)
        self.assertEqual(r.data['risk_band'], 'low')
        self.assertTrue(r.data['consent_given'])

    def test_non_enrolled_learner_cannot_start(self):
        r = self.start(email='proc-other@test.local')
        self.assertEqual(r.status_code, 403)

    def test_events_update_risk_score(self):
        session_id = self.start().data['id']
        client = self.login('proc-learner@test.local')
        r = client.post(f'/api/proctoring/{session_id}/events/', {
            'events': [
                {'event_type': 'TAB_SWITCH', 'detail': {'reason': 'tab-hidden'}},
                {'event_type': 'TAB_SWITCH', 'detail': {'reason': 'tab-hidden'}},
            ]}, format='json')
        self.assertEqual(r.status_code, 201)
        # TAB_SWITCH weighs 10, twice = 20 (still Low).
        self.assertEqual(r.data['risk_score'], 20)
        self.assertEqual(r.data['risk_band'], 'low')
        self.assertEqual(r.data['event_count'], 2)

    def test_looking_away_event_adds_five_to_risk_score(self):
        session_id = self.start().data['id']
        client = self.login('proc-learner@test.local')
        r = client.post(f'/api/proctoring/{session_id}/events/', {
            'events': [{'event_type': 'LOOKING_AWAY', 'detail': {
                'reason': 'gaze-down', 'sustained_ms': 5000}}]}, format='json')
        self.assertEqual(r.status_code, 201)
        # LOOKING_AWAY weighs 5 (still Low).
        self.assertEqual(r.data['risk_score'], 5)
        self.assertEqual(r.data['risk_band'], 'low')
        self.assertEqual(r.data['event_count'], 1)
        self.assertEqual(r.data['events'][0]['event_type'], 'LOOKING_AWAY')
        self.assertEqual(r.data['events'][0]['severity'], 'low')

    def test_invalid_event_type_is_rejected(self):
        session_id = self.start().data['id']
        r = self.login('proc-learner@test.local').post(
            f'/api/proctoring/{session_id}/events/',
            {'events': [{'event_type': 'MADE_UP', 'detail': {}}]}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_learner_cannot_see_another_learners_session(self):
        session_id = self.start().data['id']
        other = self.login('proc-other@test.local')
        self.assertEqual(other.get(f'/api/proctoring/{session_id}/').status_code, 404)
        self.assertEqual(other.post(
            f'/api/proctoring/{session_id}/events/',
            {'events': [{'event_type': 'TAB_SWITCH'}]}, format='json').status_code, 404)

    def test_instructor_can_list_and_review(self):
        session_id = self.start().data['id']
        instructor = self.login('proc-inst@test.local')
        r = instructor.get('/api/proctoring/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual([s['id'] for s in r.data['results']], [session_id])
        self.assertEqual(
            self.login('proc-learner@test.local').post(
                f'/api/proctoring/{session_id}/end/', {}, format='json').status_code, 200)
        r = instructor.post(f'/api/proctoring/{session_id}/review/',
                            {'review_note': 'Checked the timeline.'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['status'], 'reviewed')
        self.assertEqual(r.data['review_note'], 'Checked the timeline.')

    def test_high_risk_session_is_flagged_not_failed_on_end(self):
        session_id = self.start().data['id']
        client = self.login('proc-learner@test.local')
        # MULTIPLE_FACES 20 + NO_FACE 15 + CAMERA_BLOCKED 15 + TAB_SWITCH 10 = 60.
        r = client.post(f'/api/proctoring/{session_id}/events/', {'events': [
            {'event_type': 'MULTIPLE_FACES'},
            {'event_type': 'NO_FACE'},
            {'event_type': 'CAMERA_BLOCKED'},
            {'event_type': 'TAB_SWITCH'},
        ]}, format='json')
        self.assertEqual(r.data['risk_score'], 60)
        self.assertEqual(r.data['risk_band'], 'high')
        r = client.post(f'/api/proctoring/{session_id}/end/', {}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['status'], 'flagged')

    def test_proctoring_start_requires_exactly_one_target(self):
        learner = self.login('proc-learner@test.local')
        for payload in (
            {'consent_given': True},
            {'quiz': self.quiz.id, 'contest': self.contest.id, 'consent_given': True},
        ):
            response = learner.post('/api/proctoring/', payload, format='json')
            self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(ProctoredExamSession.objects.exists())

    def test_contest_proctoring_start_validation(self):
        learner = self.login('proc-learner@test.local')
        response = learner.post('/api/proctoring/', {
            'contest': self.contest.id, 'consent_given': False}, format='json')
        self.assertEqual(response.status_code, 400)

        response = learner.post('/api/proctoring/', {
            'contest': self.hackathon.id, 'consent_given': True}, format='json')
        self.assertEqual(response.status_code, 400)

        now = timezone.now()
        for starts_at, ends_at in (
            (now + timedelta(hours=1), now + timedelta(hours=2)),
            (now - timedelta(hours=2), now - timedelta(hours=1)),
        ):
            inactive = Contest.objects.create(
                owner=self.admin, title='Inactive contest', starts_at=starts_at,
                ends_at=ends_at, questions=self.contest.questions,
            )
            response = learner.post('/api/proctoring/', {
                'contest': inactive.id, 'consent_given': True}, format='json')
            self.assertEqual(response.status_code, 400)

        instructor = self.login('proc-inst@test.local')
        response = instructor.post('/api/proctoring/', {
            'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(response.status_code, 403)
        self.assertFalse(ProctoredExamSession.objects.exists())

    def test_contest_submit_requires_monitoring_and_links_attempt(self):
        learner = self.login('proc-learner@test.local')
        response = learner.post(
            f'/api/contests/{self.contest.id}/submit/',
            {'answers': {'q1': 'b'}}, format='json')
        self.assertEqual(response.status_code, 403)
        self.assertFalse(ContestAttempt.objects.exists())

        started = learner.post('/api/proctoring/', {
            'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(started.status_code, 201, started.data)
        self.assertEqual(started.data['contest'], self.contest.id)
        self.assertEqual(started.data['contest_title'], self.contest.title)
        self.assertIsNone(started.data['quiz'])
        self.assertIsNone(started.data['quiz_title'])
        self.assertIsNone(started.data['course'])
        self.assertIsNone(started.data['course_title'])
        self.assertIsNone(started.data['contest_attempt'])

        submitted = learner.post(
            f'/api/contests/{self.contest.id}/submit/',
            {'answers': {'q1': 'b'}}, format='json')
        self.assertEqual(submitted.status_code, 200, submitted.data)
        session = ProctoredExamSession.objects.get(pk=started.data['id'])
        self.assertEqual(session.contest_attempt_id, submitted.data['id'])

        # A learner with an attempt cannot start another monitored contest.
        response = learner.post('/api/proctoring/', {
            'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(response.status_code, 400)

        # Staff can inspect/review contest sessions; instructors only see
        # sessions for their own course quizzes.
        instructor = self.login('proc-inst@test.local')
        listed = instructor.get('/api/proctoring/')
        self.assertEqual(listed.status_code, 200)
        self.assertNotIn(session.id, [row['id'] for row in listed.data['results']])
        self.assertEqual(
            learner.post(f'/api/proctoring/{session.id}/end/', {}, format='json').status_code,
            200,
        )
        admin = self.login('proc-admin@test.local')
        detail = admin.get(f'/api/proctoring/{session.id}/')
        self.assertEqual(detail.status_code, 200, detail.data)
        self.assertEqual(detail.data['contest_attempt'], submitted.data['id'])
        reviewed = admin.post(
            f'/api/proctoring/{session.id}/review/',
            {'review_note': 'Contest timeline checked.'}, format='json')
        self.assertEqual(reviewed.status_code, 200, reviewed.data)
        self.assertEqual(reviewed.data['status'], 'reviewed')

    def test_instructor_creates_monitored_final_exam_with_options_and_links_attempt(self):
        instructor = self.login('proc-inst@test.local')
        r = instructor.post('/api/quizzes/', {
            'course': self.course.id,
            'title': 'Monitored Final Exam',
            'is_final': True,
            'monitor_exam': True,
            'require_fullscreen': True,
            'pass_percentage': 75,
            'time_limit_minutes': 45,
            'attempts_allowed': 2,
            'shuffle_questions': True,
            'shuffle_options': True,
            'show_answers': 'immediate',
            'questions': [{
                'question': 'What is 3 + 3?',
                'option_a': '5',
                'option_b': '6',
                'option_c': '7',
                'option_d': '8',
                'correct_answer': 'b',
            }],
        }, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        final_id = r.data['id']
        self.assertTrue(r.data['is_final'])
        self.assertTrue(r.data['is_monitored'])
        self.assertTrue(r.data['require_fullscreen'])
        self.assertEqual(r.data['time_limit_minutes'], 45)
        self.assertEqual(r.data['attempts_allowed'], 2)
        self.assertTrue(r.data['shuffle_questions'])
        self.assertTrue(r.data['shuffle_options'])
        self.assertEqual(r.data['show_answers'], 'immediate')

        # Adding a final exam to an approved course sends it to pending review;
        # once approved by a judge, learners see and take the monitored exam.
        self.assertEqual(
            self.login('proc-judge@test.local').post(f'/api/courses/{self.course.id}/approve/', {}, format='json').status_code,
            200,
        )

        learner = self.login('proc-learner@test.local')
        q_id = str(r.data['questions'][0]['id'])
        # Unmonitored submit is blocked.
        self.assertEqual(learner.post(f'/api/quizzes/{final_id}/submit/', {'answers': {q_id: 'b'}}, format='json').status_code, 403)
        # Orphaned active session is cleanly replaced rather than locking the learner out.
        first_session = learner.post('/api/proctoring/', {'quiz': final_id, 'consent_given': True}, format='json')
        self.assertEqual(first_session.status_code, 201)
        second_session = learner.post('/api/proctoring/', {'quiz': final_id, 'consent_given': True}, format='json')
        self.assertEqual(second_session.status_code, 201)
        self.assertEqual(ProctoredExamSession.objects.get(pk=first_session.data['id']).status, 'completed')

        submit = learner.post(f'/api/quizzes/{final_id}/submit/', {'answers': {q_id: 'b'}}, format='json')
        self.assertEqual(submit.status_code, 200, submit.data)
        self.assertTrue(submit.data['passed'])
        self.assertEqual(len(submit.data.get('answer_review', [])), 1)
        self.assertTrue(submit.data['answer_review'][0]['is_correct'])
        active_row = ProctoredExamSession.objects.get(pk=second_session.data['id'])
        self.assertEqual(active_row.quiz_attempt_id, submit.data['id'])
