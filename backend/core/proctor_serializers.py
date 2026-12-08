from rest_framework import serializers

from .proctor_models import (FLAG_THRESHOLD, ProctoredExamSession, ProctorEvent,
                             monitored_chance_limit, monitored_chances_used,
                             risk_reasons)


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
    result_accepted = serializers.SerializerMethodField()
    reasons = serializers.SerializerMethodField()
    chances_used = serializers.SerializerMethodField()
    chances_remaining = serializers.SerializerMethodField()
    max_chances = serializers.SerializerMethodField()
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
            "event_count", "events", "result_accepted", "reasons",
            "chances_used", "chances_remaining", "max_chances",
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

    def get_result_accepted(self, instance):
        if instance.status == "active":
            return None
        return instance.risk_score < FLAG_THRESHOLD

    def get_reasons(self, instance):
        return risk_reasons(instance)

    def _chance_limit(self, instance):
        return monitored_chance_limit(instance.quiz if instance.quiz_id else None)

    def get_chances_used(self, instance):
        return monitored_chances_used(
            instance.learner_id,
            quiz_id=instance.quiz_id or None,
            contest_id=instance.contest_id or None,
        )

    def get_chances_remaining(self, instance):
        return max(0, self._chance_limit(instance) - self.get_chances_used(instance))

    def get_max_chances(self, instance):
        return self._chance_limit(instance)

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
