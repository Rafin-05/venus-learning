"""API for exam monitoring (AI proctoring v1).

Endpoints (all under /api/proctoring/, session-authenticated):
- POST   /                      start a session (learner, enrolled, consent required)
- GET    /                      list sessions (own for learners; all for staff/admin)
- GET    /<id>/                 session detail with its event timeline
- POST   /<id>/events/          batch-ingest alert events (own active session only)
- POST   /<id>/end/             end a session (own session only)

There is no instructor/judge monitoring queue or manual review endpoint:
the system accepts a submitted result below risk 60 and rejects it at
60+, with at most three monitored chances.

No video is accepted or stored by any endpoint here.
"""

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from .mentor_views import staff
from .models import ContestAttempt, Enrollment, QuizAttempt
from .permissions import Verified
from .proctor_models import (
    EVENT_SEVERITY,
    EVENT_TYPES,
    FLAG_THRESHOLD,
    ProctoredExamSession,
    ProctorEvent,
    monitored_chance_limit,
    monitored_chances_used,
)
from .proctor_serializers import (
    ProctoredExamSessionSerializer,
    ProctoredExamSessionStartSerializer,
)

VALID_EVENT_TYPES = {event_type for event_type, _ in EVENT_TYPES}
MAX_EVENTS_PER_REQUEST = 50


class ProctoredExamViewSet(viewsets.ModelViewSet):
    permission_classes = [Verified]
    serializer_class = ProctoredExamSessionSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = ProctoredExamSession.objects.select_related(
            "learner", "quiz", "course", "contest", "quiz_attempt", "contest_attempt"
        ).prefetch_related("events").order_by("-started_at", "-id")
        if staff(user):
            return queryset
        # Instructor/judge portals have no monitoring queue. They only see
        # sessions where they are the learner (normally none).
        return queryset.filter(learner=user)

    def get_serializer_class(self):
        if self.action == "create":
            return ProctoredExamSessionStartSerializer
        return ProctoredExamSessionSerializer

    def perform_create(self, serializer):
        user = self.request.user
        if user.role != "learner":
            raise PermissionDenied("Only learners start a proctored exam session.")
        quiz = serializer.validated_data.get("quiz")
        contest = serializer.validated_data.get("contest")
        now = timezone.now()
        if quiz is not None:
            if not Enrollment.objects.filter(learner=user, course=quiz.course).exists():
                raise PermissionDenied("Enrollment is required.")
            if quiz.attempts_allowed is not None and QuizAttempt.objects.filter(
                    learner=user, quiz=quiz).count() >= quiz.attempts_allowed:
                raise ValidationError("No attempts remain for this exam.")
            chances_used = monitored_chances_used(user.id, quiz_id=quiz.id)
            if chances_used >= monitored_chance_limit(quiz):
                raise ValidationError(
                    "No monitored chances remain for this exam. "
                    f"You have used {chances_used} of {monitored_chance_limit(quiz)} chances."
                )
            stale_sessions = ProctoredExamSession.objects.filter(
                learner=user, quiz=quiz, status="active"
            )
            save_kwargs = {"course": quiz.course}
        else:
            if contest.event_type != "contest":
                raise ValidationError("Only MCQ contests use monitored participation.")
            if not contest.starts_at <= now < contest.ends_at:
                raise ValidationError("The contest is not active.")
            if ContestAttempt.objects.filter(
                    contest=contest, learner=user, result_accepted=True).exists():
                raise ValidationError("This contest has already been submitted.")
            chances_used = monitored_chances_used(user.id, contest_id=contest.id)
            if chances_used >= monitored_chance_limit():
                raise ValidationError(
                    "No monitored chances remain for this contest. "
                    f"You have used {chances_used} of {monitored_chance_limit()} chances."
                )
            stale_sessions = ProctoredExamSession.objects.filter(
                learner=user, contest=contest, status="active"
            )
            save_kwargs = {}
        # If an earlier browser tab was closed or refreshed before ending,
        # close that orphaned session rather than locking the learner out.
        for stale in stale_sessions:
            stale.recompute_risk_score()
            stale.ended_at = now
            stale.status = "flagged" if stale.risk_score >= FLAG_THRESHOLD else "completed"
            stale.save(update_fields=["ended_at", "status", "risk_score"])
        serializer.save(learner=user, consent_at=now, **save_kwargs)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        session = ProctoredExamSession.objects.get(pk=serializer.instance.pk)
        return Response(ProctoredExamSessionSerializer(session).data, status=201)

    def update(self, request, *args, **kwargs):
        raise PermissionDenied("Proctored sessions cannot be edited.")

    def partial_update(self, request, *args, **kwargs):
        raise PermissionDenied("Proctored sessions cannot be edited.")

    def destroy(self, request, *args, **kwargs):
        raise PermissionDenied("Proctored sessions cannot be deleted.")

    @action(detail=True, methods=["post"])
    def events(self, request, pk=None):
        session = self.get_object()
        if session.learner_id != request.user.id:
            raise PermissionDenied("You can only report events for your own session.")
        if session.status != "active":
            raise ValidationError("This session is no longer active.")
        items = request.data.get("events")
        if not isinstance(items, list) or not items or len(items) > MAX_EVENTS_PER_REQUEST:
            raise ValidationError("Provide a list of 1 to 50 events.")
        created = []
        for item in items:
            if not isinstance(item, dict) or item.get("event_type") not in VALID_EVENT_TYPES:
                raise ValidationError("Unknown event type.")
            detail = item.get("detail") or {}
            if not isinstance(detail, dict):
                raise ValidationError("Event detail must be an object.")
            created.append(
                ProctorEvent(
                    session=session,
                    event_type=item["event_type"],
                    severity=EVENT_SEVERITY[item["event_type"]],
                    detail=detail,
                )
            )
        ProctorEvent.objects.bulk_create(created)
        session.recompute_risk_score()
        session.save(update_fields=["risk_score"])
        return Response(ProctoredExamSessionSerializer(session).data, status=201)

    @action(detail=True, methods=["post"])
    def end(self, request, pk=None):
        session = self.get_object()
        if session.learner_id != request.user.id:
            raise PermissionDenied("You can only end your own session.")
        if session.status != "active":
            # Submission freezes/ends the session server-side; the browser's
            # follow-up end call is therefore idempotent.
            return Response(ProctoredExamSessionSerializer(session).data)
        session.recompute_risk_score()
        session.ended_at = timezone.now()
        # Automatic decision only: 60+ is not accepted. There is no manual
        # instructor/judge review step.
        session.status = "flagged" if session.risk_score >= FLAG_THRESHOLD else "completed"
        session.save(update_fields=["ended_at", "status", "risk_score"])
        return Response(ProctoredExamSessionSerializer(session).data)


def proctor_session_or_404(session_id, user):
    """Helper for reuse by other views: same scoping as the viewset."""
    if staff(user):
        return get_object_or_404(ProctoredExamSession, pk=session_id)
    return get_object_or_404(ProctoredExamSession, pk=session_id, learner=user)
