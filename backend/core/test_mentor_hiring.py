from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .mentor_models import MentorProfile, MentorSession, SessionRating, SessionRequest, Wallet, WalletTransaction
from .models import Course, Rating, User


class MentorHiringTests(TestCase):
    def setUp(self):
        self.learner = User.objects.create_user('mentor-learner@test.local', 'SafePass123!', full_name='Learner', is_verified=True)
        self.mentor = User.objects.create_user('mentor-inst@test.local', 'SafePass123!', full_name='Mentor', role='instructor', is_verified=True, instructor_approved=True)
        self.profile = MentorProfile.objects.create(user=self.mentor, qualifications='BSc Computer Science', topics='Backtracking, Dynamic Programming', hourly_rate=Decimal('1500.00'))
        self.admin = User.objects.create_user('mentor-admin@test.local', 'SafePass123!', full_name='Admin', role='admin', is_staff=True, is_verified=True)
        self.when = (timezone.now() + timedelta(days=1)).isoformat()

    def login(self, email):
        client = APIClient()
        self.assertEqual(client.post('/api/auth/login/', {'email': email, 'password': 'SafePass123!'}, format='json').status_code, 200)
        return client

    def fund_learner(self, amount='3000.00'):
        learner = self.login('mentor-learner@test.local')
        r = learner.post('/api/finance/top-ups/', {'method': 'bkash', 'account_number': '01712345678', 'transaction_id': uuid4().hex[:12], 'amount': amount}, format='json')
        self.assertEqual(r.status_code, 201)
        admin = self.login('mentor-admin@test.local')
        r = admin.post(f"/api/finance/top-ups/{r.data['id']}/approve/", {}, format='json')
        self.assertEqual(r.status_code, 200)

    def completed_session(self, fee=Decimal('3000.00')):
        return MentorSession.objects.create(student=self.learner, mentor=self.mentor, mentor_profile=self.profile, topic='Backtracking', duration_hours=2, hourly_rate=Decimal('1500.00'), total_fee=fee, scheduled_at=timezone.now() - timedelta(hours=3), status='completed')

    def test_browse_booking_computes_total_from_rate_and_hours(self):
        client = self.login('mentor-learner@test.local')
        r = client.post('/api/mentor-hiring/bookings/', {'mentor': self.mentor.id, 'topic': 'Backtracking', 'duration_hours': 2, 'scheduled_at': self.when}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Decimal(r.data['total_fee']), Decimal('3000.00'))
        self.assertEqual(Decimal(r.data['hourly_rate']), Decimal('1500.00'))
        self.assertEqual(r.data['status'], 'pending')
        self.assertEqual(r.data['payment_status'], 'unpaid')

    def test_payment_credits_full_fee_to_mentor(self):
        session = self.completed_session()
        client = self.login('mentor-learner@test.local')
        self.fund_learner()
        r = client.post(f'/api/mentor-hiring/bookings/{session.id}/pay/', {}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Decimal(r.data['platform_deduction']), Decimal('0.00'))
        self.assertEqual(Decimal(r.data['credited_to_mentor']), Decimal('3000.00'))
        self.assertEqual(Wallet.objects.get(user=self.learner).balance, Decimal('0.00'))
        self.assertEqual(Wallet.objects.get(user=self.mentor).balance, Decimal('3000.00'))
        self.assertFalse(WalletTransaction.objects.filter(session=session, kind='platform_deduction').exists())
        payment = WalletTransaction.objects.get(session=session, kind='session_payment')
        self.assertEqual(payment.status, 'paid')
        self.assertEqual(payment.fee_amount, Decimal('3000.00'))
        self.assertEqual(payment.deduction_amount, Decimal('0.00'))
        credit = WalletTransaction.objects.get(session=session, kind='mentor_credit')
        self.assertEqual(credit.status, 'credited')
        self.assertEqual(credit.credited_amount, Decimal('3000.00'))
        session.refresh_from_db()
        self.assertEqual(session.payment_status, 'paid')

    def test_end_reports_full_fee_without_deduction(self):
        session = MentorSession.objects.create(student=self.learner, mentor=self.mentor, mentor_profile=self.profile, topic='Backtracking', duration_hours=2, hourly_rate=Decimal('1500.00'), total_fee=Decimal('3000.00'), scheduled_at=timezone.now() - timedelta(hours=1), started_at=timezone.now() - timedelta(minutes=30), status='live')
        client = self.login('mentor-inst@test.local')
        r = client.post(f'/api/mentor-hiring/bookings/{session.id}/end/', {}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Decimal(r.data['total_fee']), Decimal('3000.00'))
        self.assertEqual(Decimal(r.data['platform_deduction']), Decimal('0.00'))
        self.assertEqual(Decimal(r.data['credited_to_mentor']), Decimal('3000.00'))
        session.refresh_from_db()
        self.assertEqual(session.status, 'completed')

    def test_payment_with_insufficient_balance_is_rejected(self):
        session = self.completed_session()
        client = self.login('mentor-learner@test.local')
        self.fund_learner('100.00')
        r = client.post(f'/api/mentor-hiring/bookings/{session.id}/pay/', {}, format='json')
        self.assertEqual(r.status_code, 400)
        session.refresh_from_db()
        self.assertEqual(session.payment_status, 'unpaid')
        self.assertEqual(Wallet.objects.get(user=self.learner).balance, Decimal('100.00'))
        self.assertFalse(WalletTransaction.objects.filter(session=session).exists())

    def test_offer_accept_creates_booking(self):
        learner_client = self.login('mentor-learner@test.local')
        r = learner_client.post('/api/mentor-hiring/requests/', {'topic': 'Backtracking', 'problem': 'I do not understand backtracking.', 'tried': 'I read the chapter and tried two problems.', 'preferred_duration_hours': 2, 'preferred_times': ['Saturday 10:00']}, format='json')
        self.assertEqual(r.status_code, 201)
        request_id = r.data['id']
        mentor_client = self.login('mentor-inst@test.local')
        r = mentor_client.post('/api/mentor-hiring/offers/', {'session_request': request_id, 'proposed_time': self.when, 'message': 'I can teach this.'}, format='json')
        self.assertEqual(r.status_code, 201)
        offer_id = r.data['id']
        self.assertEqual(Decimal(r.data['hourly_rate']), Decimal('1500.00'))
        r = learner_client.post(f'/api/mentor-hiring/offers/{offer_id}/accept/', {}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Decimal(r.data['total_fee']), Decimal('3000.00'))
        self.assertEqual(r.data['status'], 'confirmed')
        self.assertEqual(r.data['source'], 'request')
        self.assertEqual(SessionRequest.objects.get(id=request_id).status, 'booked')

    def test_rating_only_after_completion(self):
        session = MentorSession.objects.create(student=self.learner, mentor=self.mentor, mentor_profile=self.profile, topic='Backtracking', duration_hours=1, hourly_rate=Decimal('1500.00'), total_fee=Decimal('1500.00'), scheduled_at=timezone.now() + timedelta(days=1), status='confirmed')
        client = self.login('mentor-learner@test.local')
        r = client.post('/api/mentor-hiring/ratings/', {'session': session.id, 'rating': 5, 'comment': 'Great session.'}, format='json')
        self.assertEqual(r.status_code, 400)
        session.status = 'completed'
        session.save(update_fields=['status'])
        r = client.post('/api/mentor-hiring/ratings/', {'session': session.id, 'rating': 5, 'comment': 'Great session.'}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['rating'], 5)
        self.assertEqual(r.data['mentor'], self.mentor.id)

    def test_mentor_rating_uses_only_completed_participant_session_ratings(self):
        course = Course.objects.create(title='Course', description='Desc', instructor=self.mentor, status='approved')
        Rating.objects.create(course=course, learner=self.learner, rating=1, review='Course rating must not affect mentor rating.')
        completed = self.completed_session()
        learner = self.login('mentor-learner@test.local')
        created = learner.post('/api/mentor-hiring/ratings/', {
            'session': completed.id, 'rating': 5, 'comment': 'Excellent mentor session.'}, format='json')
        self.assertEqual(created.status_code, 201, created.data)

        other = User.objects.create_user('mentor-other@test.local', 'SafePass123!', full_name='Other', is_verified=True)
        # Invalid historical rows must be excluded from the aggregate.
        another_completed = self.completed_session()
        SessionRating.objects.create(session=another_completed, student=other, mentor=self.mentor, rating=1, comment='Not participant')
        incomplete = MentorSession.objects.create(
            student=self.learner, mentor=self.mentor, mentor_profile=self.profile,
            topic='Incomplete', duration_hours=1, hourly_rate=Decimal('1500.00'),
            total_fee=Decimal('1500.00'), scheduled_at=timezone.now() + timedelta(days=1),
            status='confirmed')
        SessionRating.objects.create(session=incomplete, student=self.learner, mentor=self.mentor, rating=1, comment='Not completed')

        rows = learner.get('/api/mentor-hiring/mentors/')
        self.assertEqual(rows.status_code, 200, rows.data)
        profile = next(row for row in rows.data['results'] if row['id'] == self.profile.id)
        self.assertEqual(profile['mentor_average_rating'], 5.0)
        self.assertEqual(profile['mentor_rating_count'], 1)
        self.assertEqual(profile['mentor_ratings'][0]['comment'], 'Excellent mentor session.')

        # Only the participating learner can create/update/delete.
        other_client = self.login('mentor-other@test.local')
        self.assertEqual(other_client.post('/api/mentor-hiring/ratings/', {
            'session': completed.id, 'rating': 1}, format='json').status_code, 400)
        rating_id = created.data['id']
        self.assertEqual(other_client.patch(f'/api/mentor-hiring/ratings/{rating_id}/', {
            'rating': 1}, format='json').status_code, 404)
        self.assertEqual(other_client.delete(f'/api/mentor-hiring/ratings/{rating_id}/').status_code, 404)
        moved = learner.patch(f'/api/mentor-hiring/ratings/{rating_id}/', {
            'session': incomplete.id, 'rating': 4}, format='json')
        self.assertEqual(moved.status_code, 400)
        updated = learner.patch(f'/api/mentor-hiring/ratings/{rating_id}/', {
            'rating': 4, 'comment': 'Updated feedback.'}, format='json')
        self.assertEqual(updated.status_code, 200, updated.data)
        self.assertEqual(updated.data['session'], completed.id)
        self.assertEqual(updated.data['rating'], 4)
