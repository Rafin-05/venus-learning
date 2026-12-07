from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Contest, Course, HackathonSubmission, Lesson, Unit, User


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class JudgeRoleTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            'judge-admin@example.test', 'SafePass123!', full_name='Admin',
            role='admin', is_staff=True, is_verified=True,
        )
        self.judge = User.objects.create_user(
            'judge@example.test', 'SafePass123!', full_name='Judge',
            role='judge', is_verified=True,
        )
        self.instructor = User.objects.create_user(
            'judge-instructor@example.test', 'SafePass123!', full_name='Instructor',
            role='instructor', is_verified=True, instructor_approved=True,
        )
        self.learner = User.objects.create_user(
            'judge-learner@example.test', 'SafePass123!', full_name='Learner One',
            is_verified=True,
        )
        self.other = User.objects.create_user(
            'judge-other@example.test', 'SafePass123!', full_name='Learner Two',
            is_verified=True,
        )
        self.course = Course.objects.create(
            title='Pending Course', description='Needs judging.',
            instructor=self.instructor, status='pending',
        )
        unit = Unit.objects.create(course=self.course, title='Unit')
        Lesson.objects.create(unit=unit, title='Lesson', content='Content')
        now = timezone.now()
        self.hackathon = Contest.objects.create(
            event_type='hackathon', title='Ended Hackathon', owner=self.admin,
            starts_at=now - timedelta(days=2), ends_at=now - timedelta(hours=1),
            questions=[],
        )
        self.submission = HackathonSubmission.objects.create(
            contest=self.hackathon, learner=self.learner,
            project_title='Alpha', description='Alpha project',
            project_url='https://example.test/alpha',
        )
        self.other_submission = HackathonSubmission.objects.create(
            contest=self.hackathon, learner=self.other,
            project_title='Beta', description='Beta project',
            project_url='https://example.test/beta',
        )

    def test_public_registration_cannot_create_judge_but_admin_can(self):
        response = self.client.post('/api/auth/register/', {
            'email': 'self-judge@example.test', 'password': 'SafePass123!',
            'full_name': 'Self Judge', 'role': 'judge',
        }, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(email='self-judge@example.test').exists())

        self.client.force_authenticate(self.learner)
        response = self.client.post('/api/staff/users/', {
            'email': 'created-judge@example.test', 'password': 'SafePass123!',
            'full_name': 'Created Judge',
        }, format='json')
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.admin)
        response = self.client.post('/api/staff/users/', {
            'email': 'created-judge@example.test', 'password': 'SafePass123!',
            'full_name': 'Created Judge', 'expertise': 'Software projects',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['role'], 'judge')
        created = User.objects.get(email='created-judge@example.test')
        self.assertFalse(created.is_staff)
        self.assertTrue(created.check_password('SafePass123!'))

    def test_judge_approves_and_rejects_courses_admin_cannot(self):
        self.client.force_authenticate(self.admin)
        for action in ('approve', 'reject', 'request-changes'):
            response = self.client.post(
                f'/api/courses/{self.course.id}/{action}/',
                {'notes': 'Admin decision'}, format='json',
            )
            self.assertEqual(response.status_code, 403)
        response = self.client.patch(
            f'/api/staff/courses/{self.course.id}/',
            {'status': 'approved'}, format='json',
        )
        self.assertEqual(response.status_code, 403)
        self.course.refresh_from_db()
        self.assertEqual(self.course.status, 'pending')

        self.client.force_authenticate(self.judge)
        response = self.client.get('/api/judge/courses/')
        self.assertEqual(response.status_code, 200)
        rows = response.data['results'] if isinstance(response.data, dict) else response.data
        self.assertIn(self.course.id, [row['id'] for row in rows])

        response = self.client.post(
            f'/api/courses/{self.course.id}/reject/', {}, format='json',
        )
        self.assertEqual(response.status_code, 400)
        response = self.client.post(
            f'/api/courses/{self.course.id}/reject/',
            {'notes': 'Add clearer outcomes.'}, format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['course']['status'], 'rejected')
        self.assertIsNone(response.data['review']['reviewer'])
        self.assertEqual(response.data['review']['reviewer_name'], '')

        Course.objects.filter(id=self.course.id).update(status='pending')
        response = self.client.post(
            f'/api/courses/{self.course.id}/approve/',
            {'notes': 'Ready.'}, format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['course']['status'], 'approved')
        # Judge approval goes live directly, with no admin approval step.
        self.assertEqual(response.data['course']['approved_by_tag'], '')

        self.client.force_authenticate(self.admin)
        response = self.client.get(f'/api/staff/courses/{self.course.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['approved_by'], self.judge.id)
        self.assertEqual(response.data['approved_by_name'], 'Judge')
        self.assertEqual(response.data['approved_by_tag'], 'Approved by Judge')
        response = self.client.get(f'/api/courses/{self.course.id}/review-history/')
        self.assertEqual(response.data[0]['reviewer_name'], 'Judge')

        for user in (self.learner, self.instructor, self.judge):
            self.client.force_authenticate(user)
            response = self.client.get(f'/api/courses/{self.course.id}/')
            self.assertEqual(response.status_code, 200)
            self.assertIsNone(response.data['approved_by'])
            self.assertEqual(response.data['approved_by_name'], '')
            self.assertEqual(response.data['approved_by_tag'], '')
            self.assertIsNone(response.data['approved_at'])
            self.assertIsNone(response.data['latest_review']['reviewer'])
            self.assertEqual(response.data['latest_review']['reviewer_name'], '')

        self.client.force_authenticate(self.learner)
        response = self.client.get('/api/courses/')
        rows = response.data['results'] if isinstance(response.data, dict) else response.data
        live = next(row for row in rows if row['id'] == self.course.id)
        self.assertEqual(live['approved_by_tag'], '')

        self.client.force_authenticate(self.instructor)
        response = self.client.get(f'/api/courses/{self.course.id}/review-history/')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(all(row['reviewer_name'] == '' for row in response.data))

    def test_hackathon_judge_to_admin_publication_flow(self):
        # Admin cannot publish before a judge sends the result.
        self.client.force_authenticate(self.admin)
        response = self.client.patch(
            f'/api/contests/{self.hackathon.id}/',
            {'result_published': True, 'result_announcement': 'Too soon'},
            format='json',
        )
        self.assertEqual(response.status_code, 400)

        # Non-judges cannot evaluate or send the result.
        for user in (self.admin, self.instructor, self.learner):
            self.client.force_authenticate(user)
            response = self.client.post(
                f'/api/contests/{self.hackathon.id}/judge-submission/',
                {'submission': self.submission.id, 'score': 90, 'rank': 1, 'feedback': 'Strong'},
                format='json',
            )
            self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.judge)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 2)

        response = self.client.post(
            f'/api/contests/{self.hackathon.id}/judge-submission/',
            {'submission': self.submission.id, 'score': 92, 'rank': 1, 'feedback': 'Strong project'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['judge_score'], 92)

        # Every submission must be scored/ranked before handoff to admin.
        response = self.client.post(
            f'/api/contests/{self.hackathon.id}/submit-judged-result/', {}, format='json',
        )
        self.assertEqual(response.status_code, 400)

        response = self.client.post(
            f'/api/contests/{self.hackathon.id}/judge-submission/',
            {'submission': self.other_submission.id, 'score': 85, 'rank': 2, 'feedback': 'Good project'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        response = self.client.post(
            f'/api/contests/{self.hackathon.id}/submit-judged-result/',
            {'announcement': '1. Learner One — Alpha\n2. Learner Two — Beta'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['result_published'])
        self.assertIsNotNone(response.data['judge_result_submitted_at'])

        # Learners cannot see the judged result or scores before admin publishes.
        self.client.force_authenticate(self.learner)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/')
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['result_published'])
        self.assertEqual(response.data['result_announcement'], '')
        self.assertEqual(response.data['judge_result_announcement'], '')
        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(len(response.data), 1)
        self.assertIsNone(response.data[0]['judge_score'])
        self.assertIsNone(response.data[0]['judge_rank'])

        # Admin can inspect the handoff and publish it.
        self.client.force_authenticate(self.admin)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/judged-result/')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['submitted_to_admin'])
        self.assertEqual(response.data['submissions'][0]['judge_rank'], 1)
        response = self.client.patch(
            f'/api/contests/{self.hackathon.id}/',
            {'result_published': True}, format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['result_published'])
        self.assertIn('Learner One', response.data['result_announcement'])

        self.client.force_authenticate(self.learner)
        response = self.client.get(f'/api/contests/{self.hackathon.id}/')
        self.assertTrue(response.data['result_published'])
        self.assertIn('Learner One', response.data['result_announcement'])
        response = self.client.get(f'/api/contests/{self.hackathon.id}/hackathon-submissions/')
        self.assertEqual(response.data[0]['judge_score'], 92)
        self.assertEqual(response.data[0]['judge_rank'], 1)
