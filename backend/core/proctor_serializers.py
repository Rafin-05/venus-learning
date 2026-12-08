from rest_framework import serializers

from .proctor_models import ProctoredExamSession, ProctorEvent


class ProctorEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProctorEvent
        fields = ("id", "session", "event_type", "severity", "detail", "created_at")
        read_only_fields = fields


class ProctoredExamSessionSerializer(serializers.ModelSerializer):
    learner_name = serializers.CharField(source="learner.full_name", read_only=True)
    quiz_title = serializers.SerializerMethodField()
    course_title = serializers.SerializerMethodField()
    contest_title = serializers.SerializerMethodField()
    risk_band = serializers.CharField(source="band", read_only=True)
    event_count = serializers.SerializerMethodField()
    # Method fields (not a nested related field): the viewset prefetches
    # events, and a prefetched related manager would serve a stale cached
    # list right after new events are ingested. Fresh querysets here keep
    # the response correct after POST /events/.
    events = serializers.SerializerMethodField()

    class Meta:
        model = ProctoredExamSession
        fields = (
            "id", "learner", "learner_name", "quiz", "quiz_title", "course",
            "course_title", "contest", "contest_title", "quiz_attempt",
            "contest_attempt", "status", "consent_given",
            "consent_at", "started_at", "ended_at", "risk_score", "risk_band",
            "event_count", "events", "review_note", "reviewed_by", "reviewed_at",
        )
        read_only_fields = fields

    def get_quiz_title(self, instance):
        return instance.quiz.title if instance.quiz_id else None

    def get_course_title(self, instance):
        return instance.course.title if instance.course_id else None

    def get_contest_title(self, instance):
        return instance.contest.title if instance.contest_id else None

    def get_event_count(self, instance):
        return ProctorEvent.objects.filter(session=instance).count()

    def get_events(self, instance):
        events = ProctorEvent.objects.filter(session=instance).order_by("-created_at", "-id")
        return ProctorEventSerializer(events, many=True).data


class ProctoredExamSessionStartSerializer(serializers.ModelSerializer):
    """Start a session for exactly one quiz or contest.

    Consent is mandatory: without consent_given=true the API refuses to
    start monitoring (400).
    """

    class Meta:
        model = ProctoredExamSession
        fields = ("quiz", "contest", "consent_given")

    def validate_consent_given(self, value):
        if not value:
            raise serializers.ValidationError(
                "Camera consent is required before exam monitoring can start."
            )
        return value

    def validate(self, attrs):
        if bool(attrs.get("quiz")) == bool(attrs.get("contest")):
            raise serializers.ValidationError(
                "Provide exactly one of quiz or contest."
            )
        return attrs
