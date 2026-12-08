"""Buying a paid course with the Finance balance, and the Learner
withdrawal support-ticket category.

A paid course costs its price from the learner's balance; the full price
is credited to the instructor (the 10% platform deduction is taken only
at instructor withdrawal, as for mentor sessions). Learners never get a
direct withdrawal — they ask the admin with a Learner withdrawal ticket.
"""
from decimal import Decimal

from .mentor_models import Wallet, WalletTransaction
from .models import Enrollment, SupportTicket
from .test_acceptance import AcceptanceBase


class BalancePurchaseTests(AcceptanceBase):
    def setUp(self):
        super().setUp()
        self.paid = self.course_for(self.instructor, 'Paid course', 'approved')
        self.paid.is_free = False
        self.paid.price = Decimal('500.00')
        self.paid.save(update_fields=['is_free', 'price'])

    def credit_learner(self, amount='800.00'):
        Wallet.objects.update_or_create(user=self.learner, defaults={'balance': Decimal(amount)})

    def balance(self, user):
        wallet = Wallet.objects.filter(user=user).first()
        return wallet.balance if wallet else Decimal('0.00')

    def test_paid_course_enrols_from_balance_and_credits_instructor(self):
        self.credit_learner('800.00')
        r = self.post(f'/api/courses/{self.paid.id}/enroll/', {}, user=self.learner)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(Enrollment.objects.filter(learner=self.learner, course=self.paid).exists())
        self.assertEqual(self.balance(self.learner), Decimal('300.00'))
        self.assertEqual(self.balance(self.instructor), Decimal('500.00'))
        purchase = WalletTransaction.objects.get(user=self.learner, kind='course_purchase')
        self.assertEqual(purchase.amount, Decimal('-500.00'))
        self.assertEqual(purchase.status, 'paid')
        earning = WalletTransaction.objects.get(user=self.instructor, kind='mentor_credit')
        self.assertEqual(earning.amount, Decimal('500.00'))

    def test_insufficient_balance_refuses_and_takes_nothing(self):
        self.credit_learner('200.00')
        r = self.post(f'/api/courses/{self.paid.id}/enroll/', {}, user=self.learner)
        self.assertEqual(r.status_code, 400, r.data)
        self.assertFalse(Enrollment.objects.filter(learner=self.learner, course=self.paid).exists())
        self.assertEqual(self.balance(self.learner), Decimal('200.00'))
        self.assertEqual(self.balance(self.instructor), Decimal('0.00'))
        self.assertFalse(WalletTransaction.objects.exists())

    def test_paid_enrol_is_idempotent_and_never_charges_twice(self):
        self.credit_learner('800.00')
        self.assertEqual(self.post(f'/api/courses/{self.paid.id}/enroll/', {}, user=self.learner).status_code, 201)
        r = self.post(f'/api/courses/{self.paid.id}/enroll/', {}, user=self.learner)
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(self.balance(self.learner), Decimal('300.00'))
        self.assertEqual(WalletTransaction.objects.filter(kind='course_purchase').count(), 1)

    def test_free_course_still_enrols_without_touching_balance(self):
        # AcceptanceBase already enrols the learner in self.course, so use
        # a second free approved course for a fresh enrolment.
        free = self.course_for(self.instructor, 'Free course', 'approved')
        self.credit_learner('100.00')
        r = self.post(f'/api/courses/{free.id}/enroll/', {}, user=self.learner)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(self.balance(self.learner), Decimal('100.00'))
        self.assertFalse(WalletTransaction.objects.exists())

    def test_learner_withdrawal_ticket_category(self):
        r = self.post('/api/issues/', {
            'subject': 'Learner withdrawal request', 'category': 'learner_withdrawal',
            'message': 'Please withdraw Tk 300.00 to my bKash number 01712345678.',
        }, user=self.learner)
        self.assertEqual(r.status_code, 201, r.data)
        ticket = SupportTicket.objects.get(pk=r.data['id'])
        self.assertEqual(ticket.category, 'learner_withdrawal')
        self.assertIn('01712345678', ticket.message)

    def test_learner_still_cannot_withdraw_directly(self):
        self.credit_learner('800.00')
        r = self.post('/api/finance/withdrawals/', {'method': 'bkash', 'account_number': '01712345678', 'amount': '100.00'}, user=self.learner)
        self.assertIn(r.status_code, (400, 403))
        self.assertEqual(self.balance(self.learner), Decimal('800.00'))
