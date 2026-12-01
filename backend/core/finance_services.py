from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .finance_models import TopUpRequest, WithdrawalRequest
from .mentor_models import WalletTransaction
from .mentor_views import locked_wallet

# The 10% platform deduction is taken only here, when a mentor withdraws.
# Session payments credit the full fee to the mentor (mentor_views.pay).
WITHDRAWAL_DEDUCTION_RATE = Decimal('0.10')
CENT = Decimal('0.01')


def split_withdrawal(amount):
    """Split a requested withdrawal into (deduction, payout)."""
    deduction = (amount * WITHDRAWAL_DEDUCTION_RATE).quantize(CENT)
    return deduction, amount - deduction


def _reviewer_fields(reviewer, note):
    return {'reviewed_by': reviewer, 'reviewed_at': timezone.now(), 'review_note': note or ''}


def approve_top_up(top_up_id, reviewer=None, note=''):
    with transaction.atomic():
        top_up = TopUpRequest.objects.select_for_update().get(pk=top_up_id)
        if top_up.status != 'pending':
            raise ValidationError('This top-up request has already been reviewed.')
        wallet = locked_wallet(top_up.user)
        wallet.balance += top_up.amount
        wallet.save(update_fields=['balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=wallet, user=top_up.user, kind='top_up', status='completed', amount=top_up.amount,
            note=f'{top_up.get_method_display()} top-up {top_up.transaction_id} verified.',
        )
        top_up.status = 'approved'
        for field, value in _reviewer_fields(reviewer, note).items():
            setattr(top_up, field, value)
        top_up.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'review_note'])
    return top_up


def reject_top_up(top_up_id, reviewer=None, note=''):
    with transaction.atomic():
        top_up = TopUpRequest.objects.select_for_update().get(pk=top_up_id)
        if top_up.status != 'pending':
            raise ValidationError('This top-up request has already been reviewed.')
        top_up.status = 'rejected'
        for field, value in _reviewer_fields(reviewer, note).items():
            setattr(top_up, field, value)
        top_up.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'review_note'])
    return top_up


def approve_withdrawal(withdrawal_id, reviewer=None, note=''):
    with transaction.atomic():
        withdrawal = WithdrawalRequest.objects.select_for_update().get(pk=withdrawal_id)
        if withdrawal.status != 'pending':
            raise ValidationError('This withdrawal request has already been reviewed.')
        wallet = locked_wallet(withdrawal.user)
        if wallet.balance < withdrawal.amount:
            raise ValidationError('The available balance is lower than this withdrawal request.')
        deduction, payout = split_withdrawal(withdrawal.amount)
        wallet.balance -= withdrawal.amount
        wallet.save(update_fields=['balance', 'updated_at'])
        WalletTransaction.objects.create(
            wallet=wallet, user=withdrawal.user, kind='withdrawal', status='paid', amount=-withdrawal.amount,
            deduction_amount=deduction, credited_amount=payout,
            note=f'{withdrawal.get_method_display()} payout to {withdrawal.account_number}: requested {withdrawal.amount}, 10% platform deduction {deduction}, you receive {payout}.',
        )
        WalletTransaction.objects.create(
            wallet=None, user=None, kind='platform_deduction', status='deduction', amount=deduction,
            deduction_amount=deduction, credited_amount=payout,
            note=f'Platform deduction (10%) on withdrawal by {withdrawal.user}.',
        )
        withdrawal.deduction_amount = deduction
        withdrawal.payout_amount = payout
        withdrawal.status = 'paid'
        for field, value in _reviewer_fields(reviewer, note).items():
            setattr(withdrawal, field, value)
        withdrawal.save(update_fields=['status', 'deduction_amount', 'payout_amount', 'reviewed_by', 'reviewed_at', 'review_note'])
    return withdrawal


def reject_withdrawal(withdrawal_id, reviewer=None, note=''):
    with transaction.atomic():
        withdrawal = WithdrawalRequest.objects.select_for_update().get(pk=withdrawal_id)
        if withdrawal.status != 'pending':
            raise ValidationError('This withdrawal request has already been reviewed.')
        withdrawal.status = 'rejected'
        for field, value in _reviewer_fields(reviewer, note).items():
            setattr(withdrawal, field, value)
        withdrawal.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'review_note'])
    return withdrawal
