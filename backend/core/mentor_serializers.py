from django.db.models import Avg, F
from rest_framework import serializers

from .mentor_models import MentorOffer, MentorProfile, MentorSession, SessionRating, SessionRequest, Wallet, WalletTransaction


class MentorProfileSerializer(serializers.ModelSerializer):
    mentor_name = serializers.CharField(source='user.full_name', read_only=True)
    mentor_email = serializers.CharField(source='user.email', read_only=True)
    mentor_picture = serializers.CharField(source='user.profile_pic', read_only=True)
    mentor_title = serializers.CharField(source='user.title', read_only=True)
    mentor_bio = serializers.CharField(source='user.bio', read_only=True)
    mentor_expertise = serializers.CharField(source='user.expertise', read_only=True)
    # Mentor Hiring rating is independent of course/instructor ratings:
    # only SessionRating rows from learners who took a completed session
    # with this mentor count here.
    mentor_average_rating = serializers.SerializerMethodField()
    mentor_rating_count = serializers.SerializerMethodField()
    mentor_ratings = serializers.SerializerMethodField()

    class Meta:
        model = MentorProfile
        fields = ('id', 'user', 'mentor_name', 'mentor_email', 'mentor_picture', 'mentor_title', 'mentor_bio', 'mentor_expertise', 'qualifications', 'topics', 'hourly_rate', 'is_available', 'mentor_average_rating', 'mentor_rating_count', 'mentor_ratings', 'created_at', 'updated_at')
        read_only_fields = ('id', 'user', 'mentor_name', 'mentor_email', 'mentor_picture', 'mentor_title', 'mentor_bio', 'mentor_expertise', 'mentor_average_rating', 'mentor_rating_count', 'mentor_ratings', 'created_at', 'updated_at')

    def _ratings(self, obj):
        return _session_ratings_for(obj.user_id)

    def get_mentor_average_rating(self, obj):
        value = self._ratings(obj).aggregate(avg=Avg('rating'))['avg']
        return round(float(value), 1) if value is not None else None

    def get_mentor_rating_count(self, obj):
        return self._ratings(obj).count()

    def get_mentor_ratings(self, obj):
        return [{
            'id': row.id,
            'student_name': row.student.full_name,
            'rating': row.rating,
            'comment': row.comment,
            'topic': row.session.topic,
            'created_at': row.created_at,
        } for row in self._ratings(obj)[:10]]


class WalletSerializer(serializers.ModelSerializer):
    class Meta:
        model = Wallet
        fields = ('id', 'balance', 'created_at', 'updated_at')
        read_only_fields = fields


class WalletTransactionSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = WalletTransaction
        fields = ('id', 'kind', 'kind_label', 'status', 'status_label', 'amount', 'fee_amount', 'deduction_amount', 'credited_amount', 'session', 'note', 'created_at')
        read_only_fields = fields


class SessionRequestSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.full_name', read_only=True)
    offers = serializers.SerializerMethodField()

    class Meta:
        model = SessionRequest
        fields = ('id', 'student', 'student_name', 'topic', 'problem', 'tried', 'preferred_duration_hours', 'preferred_times', 'status', 'offers', 'created_at', 'updated_at')
        read_only_fields = ('id', 'student', 'student_name', 'status', 'offers', 'created_at', 'updated_at')

    def get_offers(self, obj):
        return MentorOfferSerializer(obj.offers.all(), many=True).data


class MentorOfferSerializer(serializers.ModelSerializer):
    mentor_name = serializers.CharField(source='mentor.full_name', read_only=True)

    class Meta:
        model = MentorOffer
        fields = ('id', 'session_request', 'mentor', 'mentor_name', 'mentor_profile', 'hourly_rate', 'pricing_type', 'agreed_amount', 'proposed_time', 'message', 'status', 'created_at')
        read_only_fields = ('id', 'mentor', 'mentor_name', 'mentor_profile', 'status', 'created_at')
        extra_kwargs = {'hourly_rate': {'required': False}, 'agreed_amount': {'required': False}}


class SessionRatingSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.full_name', read_only=True)
    mentor_name = serializers.CharField(source='mentor.full_name', read_only=True)

    class Meta:
        model = SessionRating
        fields = ('id', 'session', 'student', 'student_name', 'mentor', 'mentor_name', 'rating', 'comment', 'created_at')
        read_only_fields = ('id', 'student', 'student_name', 'mentor', 'mentor_name', 'created_at')
        extra_kwargs = {'comment': {'max_length': 5000}, 'rating': {'min_value': 1, 'max_value': 5}}


class MentorSessionSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.full_name', read_only=True)
    mentor_name = serializers.CharField(source='mentor.full_name', read_only=True)
    rating = serializers.SerializerMethodField()
    elapsed_minutes = serializers.SerializerMethodField()

    class Meta:
        model = MentorSession
        fields = ('id', 'student', 'student_name', 'mentor', 'mentor_name', 'mentor_profile', 'source', 'session_request', 'offer', 'topic', 'duration_hours', 'hourly_rate', 'pricing_type', 'agreed_amount', 'total_fee', 'scheduled_at', 'started_at', 'ended_at', 'elapsed_minutes', 'meet_link', 'status', 'payment_status', 'paid_at', 'rating', 'created_at', 'updated_at')
        read_only_fields = ('id', 'student', 'student_name', 'mentor_name', 'mentor_profile', 'source', 'session_request', 'offer', 'hourly_rate', 'pricing_type', 'agreed_amount', 'total_fee', 'started_at', 'ended_at', 'elapsed_minutes', 'status', 'payment_status', 'paid_at', 'rating', 'created_at', 'updated_at')

    def get_elapsed_minutes(self, obj):
        if not obj.started_at:
            return None
        from django.utils import timezone
        end = obj.ended_at or timezone.now()
        return max(0, int((end - obj.started_at).total_seconds() // 60))

    def get_rating(self, obj):
        rating = getattr(obj, 'rating', None)
        if rating is None:
            return None
        return SessionRatingSerializer(rating).data


def _session_ratings_for(mentor_user_id):
    return SessionRating.objects.filter(
        mentor_id=mentor_user_id, session__status='completed',
        student_id=F('session__student_id'), session__mentor_id=mentor_user_id,
    ).select_related('student', 'session').order_by('-created_at', '-id')
