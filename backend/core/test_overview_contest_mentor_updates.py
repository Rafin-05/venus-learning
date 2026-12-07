import io
import tempfile
from datetime import timedelta
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APITestCase

from .asset_models import UploadedAsset
from .mentor_models import MentorProfile
from .models import (
    Assignment, Contest, Course, DailyActivity, Enrollment, Lesson, Question,
    Quiz, Unit, User,
)


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class OverviewContestMentorUpdateTests(APITestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix='venus-update-tests-')
        self.addCleanup(directory.cleanup)
        media = override_settings(MEDIA_ROOT=directory.name)
        media.enable(); self.addCleanup(media.disable)

        self.learner = User.objects.create_user(
            'learner-updates@example.test', 'SafePass123!', full_name='Learner',
            is_verified=True,
        )
        self.instructor = User.objects.create_user(
            'mentor-updates@example.test', 'SafePass123!', full_name='Mentor One',
            role='instructor', is_verified=True, instructor_approved=True,
            title='Senior Lecturer', bio='Teaches programming.',
            expertise='Algorithms', profile_pic='https://example.test/mentor.png',
        )
        self.other_instructor = User.objects.create_user(
            'other-mentor@example.test', 'SafePass123!', full_name='Other Mentor',
            role='instructor', is_verified=True, instructor_approved=True,
        )
        self.admin = User.objects.create_user(
            'admin-updates@example.test', 'SafePass123!', full_name='Admin',
            role='admin', is_verified=True, is_staff=True, instructor_approved=True,
        )
        self.course = Course.objects.create(
            title='Algorithms', description='Course', instructor=self.instructor,
            status='approved',
        )
        self.unit = Unit.objects.create(course=self.course, title='Unit', position=1)
        self.lesson = Lesson.objects.create(
            unit=self.unit, title='Video', lesson_type='video',
            video_url='https://video.test/a', position=1,
        )
        self.enrollment = Enrollment.objects.create(learner=self.learner, course=self.course)
        self.assignment = Assignment.objects.create(
            course=self.course, title='Homework', instructions='Do it',
            accepted_types='text',
        )
        self.quiz = Quiz.objects.create(
            course=self.course, owner=self.instructor, title='Quiz', pass_percentage=50,
        )
        self.question = Question.objects.create(
            quiz=self.quiz, question='One?', option_a='yes', option_b='no',
            correct_answer='a',
        )

    def image(self):
        output = io.BytesIO()
        Image.new('RGB', (16, 9), 'purple').save(output, format='PNG')
        return SimpleUploadedFile('poster.png', output.getvalue(), content_type='image/png')

    def contest_payload(self, **overrides):
        payload = {
            'title': 'Algorithms Contest',
            'description': 'Solve the contest questions.',
            'poster_url': 'https://example.test/contest-poster.png',
            'participation_details': 'Learners may submit once during the contest window.',
            'starts_at': (timezone.now() - timedelta(hours=1)).isoformat(),
            'ends_at': (timezone.now() + timedelta(hours=1)).isoformat(),
            'prize': 'Tk 10,000 prize pool',
            'prizes': [{'position': 1, 'prize_label': 'First prize'}],
            'questions': [{
                'id': 'q1', 'question': '2 + 2?', 'option_a': '3',
                'option_b': '4', 'correct_answer': 'b',
            }],
        }
        payload.update(overrides)
        return payload

    def test_login_and_incomplete_progress_do_not_create_streak_but_completion_does(self):
        response = self.client.post('/api/auth/login/', {
            'email': self.learner.email, 'password': 'SafePass123!',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['current_streak'], 0)
        self.assertFalse(DailyActivity.objects.filter(user=self.learner).exists())

        self.client.force_authenticate(self.learner)
        response = self.client.patch(
            f'/api/lessons/{self.lesson.id}/progress/', {'progress': 50}, format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(DailyActivity.objects.filter(user=self.learner).exists())
        self.learner.refresh_from_db()
        self.assertEqual(self.learner.current_streak, 0)

        response = self.client.patch(
            f'/api/lessons/{self.lesson.id}/progress/', {'progress': 100}, format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(DailyActivity.objects.filter(
            user=self.learner, day=timezone.localdate(),
        ).exists())
        self.learner.refresh_from_db()
        self.assertEqual(self.learner.current_streak, 1)

    def test_assignment_and_quiz_submissions_record_learning_activity(self):
        self.client.force_authenticate(self.learner)
        response = self.client.post('/api/assignment-submissions/', {
            'assignment': self.assignment.id, 'text_response': 'My answer',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertTrue(DailyActivity.objects.filter(user=self.learner).exists())

        DailyActivity.objects.filter(user=self.learner).delete()
        User.objects.filter(pk=self.learner.pk).update(current_streak=0)
        response = self.client.post(
            f'/api/quizzes/{self.quiz.id}/submit/',
            {'answers': {str(self.question.id): 'a'}}, format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(DailyActivity.objects.filter(user=self.learner).exists())
        self.learner.refresh_from_db()
        self.assertEqual(self.learner.current_streak, 1)

    def test_admin_contest_poster_and_details_serialize_and_mutation_stays_admin_only(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post('/api/contests/', self.contest_payload(), format='json')
        self.assertEqual(response.status_code, 201)
        contest_id = response.data['id']
        self.assertEqual(response.data['poster_url'], 'https://example.test/contest-poster.png')
        self.assertEqual(
            response.data['participation_details'],
            'Learners may submit once during the contest window.',
        )
        self.assertEqual(response.data['prize'], 'Tk 10,000 prize pool')

        self.client.force_authenticate(self.learner)
        response = self.client.get(f'/api/contests/{contest_id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['poster_url'], 'https://example.test/contest-poster.png')
        self.assertIn('submit once', response.data['participation_details'])
        self.assertIn(
            self.client.post('/api/contests/', self.contest_payload(), format='json').status_code,
            (401, 403),
        )
        self.assertIn(
            self.client.patch(f'/api/contests/{contest_id}/', {'title': 'No'}, format='json').status_code,
            (401, 403),
        )
        self.assertIn(self.client.delete(f'/api/contests/{contest_id}/').status_code, (401, 403))

        self.client.force_authenticate(self.instructor)
        self.assertIn(
            self.client.post('/api/contests/', self.contest_payload(), format='json').status_code,
            (401, 403),
        )

        self.client.force_authenticate(self.admin)
        response = self.client.post(
            '/api/contests/',
            self.contest_payload(poster_url='javascript:alert(1)'),
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_contest_poster_upload_is_staff_only_and_publicly_displayable(self):
        for user in (self.learner, self.instructor):
            self.client.force_authenticate(user)
            response = self.client.post('/api/uploads/', {
                'purpose': 'contest_poster', 'file': self.image(),
            })
            self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.admin)
        response = self.client.post('/api/uploads/', {
            'purpose': 'contest_poster', 'file': self.image(),
        })
        self.assertEqual(response.status_code, 201)
        asset = UploadedAsset.objects.get(pk=response.data['id'])
        self.assertEqual(asset.purpose, 'contest_poster')
        self.assertTrue(asset.approved)

        self.client.force_authenticate(None)
        result = self.client.get(response.data['url'])
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result['Content-Type'], 'image/png')
        b''.join(result.streaming_content)

    def test_mentor_picture_and_profile_fields_are_exposed_and_owner_can_edit(self):
        profile = MentorProfile.objects.create(
            user=self.instructor,
            qualifications='MSc Computer Science',
            topics='Backtracking, Dynamic Programming',
            hourly_rate=Decimal('1500.00'),
        )
        self.client.force_authenticate(self.learner)
        response = self.client.get('/api/mentor-hiring/mentors/')
        self.assertEqual(response.status_code, 200)
        rows = response.data.get('results', response.data) if isinstance(response.data, dict) else response.data
        row = next(item for item in rows if item['id'] == profile.id)
        self.assertEqual(row['mentor_picture'], 'https://example.test/mentor.png')
        self.assertEqual(row['mentor_title'], 'Senior Lecturer')
        self.assertEqual(row['mentor_bio'], 'Teaches programming.')
        self.assertEqual(row['mentor_expertise'], 'Algorithms')
        self.assertEqual(row['topics'], 'Backtracking, Dynamic Programming')
        self.assertEqual(row['qualifications'], 'MSc Computer Science')

        self.client.force_authenticate(self.other_instructor)
        response = self.client.patch(f'/api/mentor-hiring/mentors/{profile.id}/', {
            'topics': 'Changed by someone else',
        }, format='json')
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(self.instructor)
        response = self.client.patch(f'/api/mentor-hiring/mentors/{profile.id}/', {
            'topics': 'Graph algorithms',
            'qualifications': 'PhD Computer Science',
            'hourly_rate': '1800.00',
            'is_available': True,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['topics'], 'Graph algorithms')
        self.assertEqual(response.data['qualifications'], 'PhD Computer Science')
        self.assertEqual(response.data['mentor_picture'], 'https://example.test/mentor.png')
