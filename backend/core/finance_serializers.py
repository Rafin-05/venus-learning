import re
from decimal import Decimal

from rest_framework import serializers

from .finance_models import PAYMENT_METHODS, WITHDRAWAL_METHODS, TopUpRequest, WithdrawalRequest

MOBILE_WALLET_NUMBER = re.compile(r'^01[3-9]\d{8}$')


def clean_account_number(value):
    digits = re.sub(r'[\s-]', '', value or '')
    if not MOBILE_WALLET_NUMBER.match(digits):
        raise serializers.ValidationError('Enter the 11-digit mobile wallet number, for example 01712345678.')
    return digits


def clean_card_last_four(value):
    # Card top-ups are verified manually by an admin, exactly like the
    # mobile-wallet ones. Only the last 4 digits are ever sent or stored —
    # never a full card number, expiry or CVV.
    digits = re.sub(r'[\s-]', '', value or '')
    if not re.fullmatch(r'\d{4}', digits):
        raise serializers.ValidationError('Enter only the last 4 digits of the card, for example 4242. Never enter the full card number or CVV.')
    return digits


class TopUpRequestSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    method_label = serializers.CharField(source='get_method_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    method = serializers.ChoiceField(choices=PAYMENT_METHODS)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('1.00'))

    class Meta:
        model = TopUpRequest
        fields = ('id', 'user_email', 'method', 'method_label', 'account_number', 'transaction_id', 'amount', 'status', 'status_label', 'review_note', 'created_at')
        read_only_fields = ('id', 'status', 'status_label', 'review_note', 'created_at')

    def validate_account_number(self, value):
        if (self.initial_data or {}).get('method') == 'card':
            return clean_card_last_four(value)
        return clean_account_number(value)

    def validate_transaction_id(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) < 4:
            raise serializers.ValidationError('Enter the transaction or reference ID from your receipt.')
        return cleaned

    def validate(self, attrs):
        if TopUpRequest.objects.filter(method=attrs['method'], transaction_id=attrs['transaction_id']).exists():
            raise serializers.ValidationError({'transaction_id': 'This transaction ID has already been submitted for this payment service.'})
        return attrs


class WithdrawalRequestSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    method_label = serializers.CharField(source='get_method_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    method = serializers.ChoiceField(choices=WITHDRAWAL_METHODS)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('1.00'))

    class Meta:
        model = WithdrawalRequest
        fields = ('id', 'user_email', 'method', 'method_label', 'account_number', 'amount', 'deduction_amount', 'payout_amount', 'status', 'status_label', 'review_note', 'created_at')
        read_only_fields = ('id', 'deduction_amount', 'payout_amount', 'status', 'status_label', 'review_note', 'created_at')

    def validate_account_number(self, value):
        return clean_account_number(value)
