"""Tests for automatic AI exam/contest monitoring.

Covers consent, deterministic risk scoring/reasons, no instructor/judge
monitoring queue or manual review, automatic rejection at risk 60+,
retry within three chances, exhaustion after three rejected chances,
contest leaderboard/points exclusion, and certificate gating.
"""

from django.test import TestCase
from rest_framework.test import APIClient

from datetime import timedelta

from django.utils import timezone

from .models import Contest, ContestAttempt, Course, Enrollment, Question, Quiz, QuizAttempt, Unit, Lesson, LessonProgress, User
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

    def test_instructor_and_judge_have_no_monitoring_queue_or_review(self):
        session_id = self.start().data['id']
        for email in ('proc-inst@test.local', 'proc-judge@test.local'):
            client = self.login(email)
            listed = client.get('/api/proctoring/')
            self.assertEqual(listed.status_code, 200)
            self.assertEqual(listed.data['results'], [])
            self.assertEqual(client.get(f'/api/proctoring/{session_id}/').status_code, 404)
            self.assertEqual(client.post(
                f'/api/proctoring/{session_id}/review/',
                {'review_note': 'Manual review must not exist.'}, format='json').status_code, 404)

    def test_high_risk_session_is_flagged_and_not_accepted_on_end(self):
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
        self.assertFalse(r.data['result_accepted'])
        self.assertEqual(r.data['chances_used'], 1)
        self.assertEqual(r.data['chances_remaining'], 2)
        self.assertEqual({row['event_type']: row['points'] for row in r.data['reasons']},
                         {'MULTIPLE_FACES': 20, 'NO_FACE': 15, 'CAMERA_BLOCKED': 15, 'TAB_SWITCH': 10})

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

        self.assertTrue(submitted.data['result_accepted'])
        self.assertEqual(submitted.data['risk_score'], 0)
        self.assertEqual(submitted.data['chance_number'], 1)
        self.assertEqual(submitted.data['monitoring']['chances_remaining'], 2)
        # Submission froze the session; browser follow-up end is idempotent.
        self.assertEqual(
            learner.post(f'/api/proctoring/{session.id}/end/', {}, format='json').status_code,
            200,
        )
        # No instructor/judge queue and no manual review endpoint for anyone.
        for email in ('proc-inst@test.local', 'proc-judge@test.local', 'proc-admin@test.local'):
            self.assertEqual(self.login(email).post(
                f'/api/proctoring/{session.id}/review/',
                {'review_note': 'No manual review.'}, format='json').status_code, 404)
        admin = self.login('proc-admin@test.local')
        detail = admin.get(f'/api/proctoring/{session.id}/')
        self.assertEqual(detail.status_code, 200, detail.data)
        self.assertEqual(detail.data['contest_attempt'], submitted.data['id'])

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

    def _monitored_final(self):
        self.quiz.is_final = True
        self.quiz.monitor_exam = True
        self.quiz.attempts_allowed = 3
        self.quiz.pass_percentage = 50
        self.quiz.save()
        unit = Unit.objects.create(course=self.course, title='Unit 1', position=1)
        lesson = Lesson.objects.create(
            unit=unit, title='Lesson', content='Content', position=1, is_required=True)
        enrollment = Enrollment.objects.get(learner=self.learner, course=self.course)
        LessonProgress.objects.create(enrollment=enrollment, lesson=lesson, progress=100)
        return self.quiz.questions.get()

    def _submit_quiz_with_risk(self, client, question, high_risk=True):
        started = client.post('/api/proctoring/', {
            'quiz': self.quiz.id, 'consent_given': True}, format='json')
        self.assertEqual(started.status_code, 201, started.data)
        if high_risk:
            events = client.post(f"/api/proctoring/{started.data['id']}/events/", {
                'events': [{'event_type': 'MULTIPLE_FACES'}] * 3}, format='json')
            self.assertEqual(events.data['risk_score'], 60)
        return client.post(f'/api/quizzes/{self.quiz.id}/submit/', {
            'answers': {str(question.id): 'b'}}, format='json')

    def test_quiz_risk_60_rejected_then_retry_below_60_accepted_and_certificate_unlocked(self):
        question = self._monitored_final()
        learner = self.login('proc-learner@test.local')
        rejected = self._submit_quiz_with_risk(learner, question, high_risk=True)
        self.assertEqual(rejected.status_code, 200, rejected.data)
        self.assertFalse(rejected.data['result_accepted'])
        self.assertFalse(rejected.data['passed'])
        self.assertEqual(rejected.data['risk_score'], 60)
        self.assertEqual(rejected.data['monitoring']['chances_used'], 1)
        self.assertEqual(rejected.data['monitoring']['chances_remaining'], 2)
        self.assertEqual(rejected.data['monitoring']['reasons'][0]['points'], 60)
        status = learner.get(f'/api/courses/{self.course.id}/certificate-status/')
        self.assertFalse(status.data['final']['passed'])
        self.assertFalse(status.data['eligible'])

        accepted = self._submit_quiz_with_risk(learner, question, high_risk=False)
        self.assertEqual(accepted.status_code, 200, accepted.data)
        self.assertTrue(accepted.data['result_accepted'])
        self.assertTrue(accepted.data['passed'])
        self.assertEqual(accepted.data['chance_number'], 2)
        status = learner.get(f'/api/courses/{self.course.id}/certificate-status/')
        self.assertTrue(status.data['final']['passed'])
        self.assertTrue(status.data['eligible'])

    def test_quiz_three_rejected_chances_exhaust_further_attempts(self):
        question = self._monitored_final()
        learner = self.login('proc-learner@test.local')
        for chance in (1, 2, 3):
            rejected = self._submit_quiz_with_risk(learner, question, high_risk=True)
            self.assertEqual(rejected.status_code, 200, rejected.data)
            self.assertEqual(rejected.data['chance_number'], chance)
            self.assertEqual(rejected.data['monitoring']['chances_remaining'], 3 - chance)
        self.assertEqual(QuizAttempt.objects.filter(learner=self.learner, quiz=self.quiz, result_accepted=False).count(), 3)
        blocked = learner.post('/api/proctoring/', {
            'quiz': self.quiz.id, 'consent_given': True}, format='json')
        self.assertEqual(blocked.status_code, 400)

    def _submit_contest_with_risk(self, client, high_risk=True):
        started = client.post('/api/proctoring/', {
            'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(started.status_code, 201, started.data)
        if high_risk:
            client.post(f"/api/proctoring/{started.data['id']}/events/", {
                'events': [{'event_type': 'MULTIPLE_FACES'}] * 3}, format='json')
        return client.post(f'/api/contests/{self.contest.id}/submit/', {
            'answers': {'q1': 'b'}}, format='json')

    def test_contest_rejected_excluded_from_leaderboard_and_points_then_retry_accepted(self):
        learner = self.login('proc-learner@test.local')
        points_before = User.objects.get(pk=self.learner.pk).points
        rejected = self._submit_contest_with_risk(learner, high_risk=True)
        self.assertEqual(rejected.status_code, 200, rejected.data)
        self.assertFalse(rejected.data['result_accepted'])
        self.assertEqual(User.objects.get(pk=self.learner.pk).points, points_before)
        leaderboard = learner.get(f'/api/contests/{self.contest.id}/leaderboard/')
        self.assertEqual(leaderboard.status_code, 200, leaderboard.data)
        rows = leaderboard.data.get('results', leaderboard.data) if isinstance(leaderboard.data, dict) else leaderboard.data
        self.assertNotIn(self.learner.full_name, [row.get('learner') for row in rows])

        accepted = self._submit_contest_with_risk(learner, high_risk=False)
        self.assertEqual(accepted.status_code, 200, accepted.data)
        self.assertTrue(accepted.data['result_accepted'])
        self.assertEqual(accepted.data['chance_number'], 2)
        self.assertEqual(User.objects.get(pk=self.learner.pk).points, points_before + 1)
        leaderboard = learner.get(f'/api/contests/{self.contest.id}/leaderboard/')
        rows = leaderboard.data.get('results', leaderboard.data) if isinstance(leaderboard.data, dict) else leaderboard.data
        self.assertIn(self.learner.full_name, [row.get('learner') for row in rows])

    def test_contest_three_rejected_chances_exhaust_further_attempts(self):
        learner = self.login('proc-learner@test.local')
        for chance in (1, 2, 3):
            rejected = self._submit_contest_with_risk(learner, high_risk=True)
            self.assertEqual(rejected.status_code, 200, rejected.data)
            self.assertEqual(rejected.data['chance_number'], chance)
        blocked = learner.post('/api/proctoring/', {
            'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(blocked.status_code, 400)
        self.assertFalse(ContestAttempt.objects.filter(contest=self.contest, learner=self.learner, result_accepted=True).exists())
