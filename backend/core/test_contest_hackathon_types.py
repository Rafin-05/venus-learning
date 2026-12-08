from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Contest, HackathonSubmission, User


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class ContestHackathonTypeTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            'admin-hackathon@example.test', 'SafePass123!', full_name='Admin',
            role='admin', is_staff=True, is_verified=True, instructor_approved=True,
        )
        self.learner = User.objects.create_user(
            'learner-hackathon@example.test', 'SafePass123!', full_name='Learner One',
            is_verified=True,
        )
        self.other = User.objects.create_user(
            'other-hackathon@example.test', 'SafePass123!', full_name='Learner Two',
            is_verified=True,
        )
        self.instructor = User.objects.create_user(
            'instructor-hackathon@example.test', 'SafePass123!', full_name='Instructor',
            role='instructor', is_verified=True, instructor_approved=True,
        )
        now = timezone.now()
        self.contest = Contest.objects.create(
            title='MCQ Contest', owner=self.admin,
            starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=1),
            questions=[{'id': 'q1', 'question': '2 + 2?', 'option_a': '3', 'option_b': '4', 'correct_answer': 'b'}],
        )
        self.hackathon = Contest.objects.create(
            event_type='hackathon', title='Build Hackathon', owner=self.admin,
            starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=1),
            questions=[],
        )

    def payload(self, **overrides):
        now = timezone.now()
        data = {
            'title': 'New Event',
            'description': 'Details',
            'poster_url': 'https://example.test/poster.png',
            'participation_details': 'Join online.',
            'starts_at': (now - timedelta(hours=1)).isoformat(),
            'ends_at': (now + timedelta(hours=1)).isoformat(),
            'prize': 'Tk 10,000 prize pool',
            'prizes': [{'position': 1, 'prize_label': 'First prize'}],
            'questions': [{'id': 'q1', 'question': '2 + 2?', 'option_a': '3', 'option_b': '4', 'correct_answer': 'b'}],
        }
        data.update(overrides)
        return data

    def project(self, **overrides):
        data = {
            'project_title': 'Study Buddy',
            'description': 'A project that helps learners revise.',
            'project_url': 'https://example.test/study-buddy',
        }
        data.update(overrides)
        return data

    def test_existing_and_default_contests_are_contest_type_and_type_is_exposed(self):
        self.assertEqual(self.contest.event_type, 'contest')
        self.client.force_authenticate(self.learner)
        response = self.client.get('/api/contests/')
        self.assertEqual(response.status_code, 200)
        rows = response.data['results'] if isinstance(response.data, dict) else response.data
        by_id = {row['id']: row for row in rows}
        self.assertEqual(by_id[self.contest.id]['event_type'], 'contest')
        self.assertEqual(by_id[self.hackathon.id]['event_type'], 'hackathon')

        self.client.force_authenticate(self.admin)
        response = self.client.post('/api/contests/', self.payload(), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['event_type'], 'contest')

    def test_admin_can_create_hackathon_without_questions_and_learner_cannot_create(self):
        self.client.force_authenticate(self.learner)
        response = self.client.post('/api/contests/', self.payload(event_type='hackathon', questions=[]), format='json')
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.admin)
        response = self.client.post(
            '/api/contests/',
            self.payload(event_type='hackathon', questions=self.payload()['questions']),
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['event_type'], 'hackathon')
        self.assertEqual(response.data['questions'], [])
        self.assertEqual(Contest.objects.get(id=response.data['id']).questions, [])

    def test_contest_still_requires_questions(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post('/api/contests/', self.payload(event_type='contest', questions=[]), format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('questions', response.data)

    def test_hackathon_submission_create_update_and_visibility_permissions(self):
        self.client.force_authenticate(self.learner)
        response = self.client.post(f'/api/contests/{self.hackathon.id}/hackathon-submissions/', self.project(), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['status'], 'submitted')
        self.assertEqual(response.data['learner'], self.learner.id)

        response = self.client.post(
            f'/api/contests/{self.hackathon.id}/hackathon-submissions/',
            self.project(project_title='Study Buddy v2'),
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['project_title'], 'Study Buddy v2')
        self.assertEqual(HackathonSubmission.objects.filter(contest=self.hackathon, learner=self.learner).count(), 1)

        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

        self.client.force_authenticate(self.other)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

        self.client.force_authenticate(self.instructor)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 403)
        response = self.client.post(f'/api/contests/{self.hackathon.id}/hackathon-submissions/', self.project(), format='json')
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.admin)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['learner_name'], 'Learner One')

    def test_hackathon_submission_window_and_validation(self):
        now = timezone.now()
        upcoming = Contest.objects.create(
            event_type='hackathon', title='Upcoming Hackathon', owner=self.admin,
            starts_at=now + timedelta(hours=1), ends_at=now + timedelta(hours=2), questions=[],
        )
        ended = Contest.objects.create(
            event_type='hackathon', title='Ended Hackathon', owner=self.admin,
            starts_at=now - timedelta(hours=2), ends_at=now - timedelta(hours=1), questions=[],
        )
        self.client.force_authenticate(self.learner)
        for event in (upcoming, ended):
            response = self.client.post(f'/api/contests/{event.id}/hackathon-submissions/', self.project(), format='json')
            self.assertEqual(response.status_code, 400)

        response = self.client.post(
            f'/api/contests/{self.hackathon.id}/hackathon-submissions/',
            self.project(project_url='javascript:alert(1)'),
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_contest_and_hackathon_flows_are_separated(self):
        self.client.force_authenticate(self.learner)
        response = self.client.post(f'/api/contests/{self.hackathon.id}/submit/', {'answers': {'q1': 'b'}}, format='json')
        self.assertEqual(response.status_code, 400)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/leaderboard/')
        self.assertEqual(response.status_code, 400)
        response = self.client.post(f'/api/contests/{self.contest.id}/hackathon-submissions/', self.project(), format='json')
        self.assertEqual(response.status_code, 400)
        response = self.client.get(f'/api/contests/{self.contest.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 400)

        started = self.client.post('/api/proctoring/', {'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(started.status_code, 201, started.data)
        response = self.client.post(f'/api/contests/{self.contest.id}/submit/', {'answers': {'q1': 'b'}}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['score'], 1)


    def test_admin_publishes_contest_but_hackathon_needs_judge_result_first(self):
        self.client.force_authenticate(self.learner)
        started = self.client.post('/api/proctoring/', {'contest': self.contest.id, 'consent_given': True}, format='json')
        self.assertEqual(started.status_code, 201, started.data)
        response = self.client.post(f'/api/contests/{self.contest.id}/submit/', {'answers': {'q1': 'b'}}, format='json')
        self.assertEqual(response.status_code, 200)
        response = self.client.post(f'/api/contests/{self.hackathon.id}/hackathon-submissions/', self.project(), format='json')
        self.assertEqual(response.status_code, 201)

        self.client.force_authenticate(self.admin)
        response = self.client.patch(f'/api/contests/{self.contest.id}/', {'result_published': True}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['result_published'])
        response = self.client.patch(f'/api/contests/{self.contest.id}/', {'result_published': False}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['result_published'])

        response = self.client.patch(
            f'/api/contests/{self.hackathon.id}/',
            {'result_published': True, 'result_announcement': 'Winners will be contacted by email.'},
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.hackathon.refresh_from_db()
        self.assertFalse(self.hackathon.result_published)

        response = self.client.patch(f'/api/contests/{self.hackathon.id}/', {'title': 'Changed after submissions'}, format='json')
        self.assertEqual(response.status_code, 400)
