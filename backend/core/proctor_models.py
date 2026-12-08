"""Exam monitoring (AI proctoring v1) for Venus Learning.

When a learner takes an exam, the browser watches (camera + tab focus)
and reports short alert *events* to the server. The server stores only
those events and a deterministic 0-100 risk score.

What this v1 deliberately does NOT do:
- No video is recorded, uploaded, or stored anywhere. There is no video
  upload endpoint and no video field on either model.
- No server-side video analysis (no YOLOv8 / MediaPipe on the server).
  Face presence is checked in the learner's browser only, on a
  best-effort basis, and the browser sends only "face seen / not seen".
- Looking away is detected the same way, in the browser only: MediaPipe
  FaceLandmarker estimates gaze direction from facial landmarks
  on-device, and only a sustained look away (more than 5 seconds, e.g.
  at a book or phone beside the screen) is reported as a LOOKING_AWAY
  event (weight 5, low severity). Landmarks, images and video never
  leave the browser.
- The system decides automatically (no instructor/judge review queue):
  0-29 Low, 30-59 Medium, 60-100 High. A submitted result at 60+ is not
  accepted; the learner sees the score and reasons and may retry while
  chances remain, up to three monitored chances in total.
"""

from django.conf import settings
from django.db import models

# Event types the API accepts. LOOKING_AWAY is emitted by the browser
# client when the learner looks away from the exam screen continuously
# for more than 5 seconds (MediaPipe gaze tracking, on-device).
# AUDIO_SUSPICION is not in the list at all (v1 does not listen to audio).
EVENT_TYPES = (
    ("NO_FACE", "No face visible in the camera"),
    ("MULTIPLE_FACES", "More than one face visible"),
    ("LOOKING_AWAY", "Learner looking away from the exam screen for more than 5 seconds"),
    ("TAB_SWITCH", "Exam tab hidden or window lost focus"),
    ("FULLSCREEN_EXIT", "Left fullscreen during the exam"),
    ("CAMERA_BLOCKED", "Camera unavailable or permission denied"),
    ("COPY_ATTEMPT", "Copy, cut, or paste attempted during the exam"),
)

# Deterministic weights used for the risk score. The score is the sum of
# the weights of every event in the session, capped at 100. Documented
# here so learners see exactly how it is computed in the pre-exam popup.
EVENT_WEIGHTS = {
    "NO_FACE": 15,
    "MULTIPLE_FACES": 20,
    "LOOKING_AWAY": 5,
    "TAB_SWITCH": 10,
    "FULLSCREEN_EXIT": 10,
    "CAMERA_BLOCKED": 15,
    "COPY_ATTEMPT": 10,
}

EVENT_SEVERITY = {
    "NO_FACE": "high",
    "MULTIPLE_FACES": "high",
    "LOOKING_AWAY": "low",
    "TAB_SWITCH": "medium",
    "FULLSCREEN_EXIT": "medium",
    "CAMERA_BLOCKED": "high",
    "COPY_ATTEMPT": "medium",
}

LOW_MAX = 29
MEDIUM_MAX = 59
FLAG_THRESHOLD = 60
MAX_MONITORED_CHANCES = 3
EVENT_LABELS = dict(EVENT_TYPES)


def risk_band(score):
    """Low 0-29, Medium 30-59, High 60-100."""
    if score >= FLAG_THRESHOLD:
        return "high"
    if score > LOW_MAX:
        return "medium"
    return "low"


class ProctoredExamSession(models.Model):
    STATUS_CHOICES = (
        ("active", "Active"),
        ("completed", "Completed"),
        ("flagged", "Result not accepted (risk 60+)"),
        ("reviewed", "Reviewed"),
    )

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="proctored_exam_sessions"
    )
    # Exactly one monitored target is set: a course quiz (with its course)
    # or an MCQ contest. Contest sessions therefore have no quiz/course.
    quiz = models.ForeignKey(
        "core.Quiz", on_delete=models.CASCADE, null=True, blank=True,
        related_name="proctored_sessions",
    )
    course = models.ForeignKey(
        "core.Course", on_delete=models.CASCADE, null=True, blank=True,
        related_name="proctored_sessions",
    )
    contest = models.ForeignKey(
        "core.Contest", on_delete=models.CASCADE, null=True, blank=True,
        related_name="proctored_sessions",
    )
    # Linked after the learner submits; kept nullable because the
    # monitoring session starts before the attempt is submitted.
    quiz_attempt = models.ForeignKey(
        "core.QuizAttempt",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proctored_sessions",
    )
    contest_attempt = models.ForeignKey(
        "core.ContestAttempt",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proctored_sessions",
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    consent_given = models.BooleanField(default=False)
    consent_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    # Deterministic weighted sum of event weights, capped at 100. At 60+
    # the linked submitted result is automatically not accepted.
    risk_score = models.PositiveSmallIntegerField(default=0)
    review_note = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_proctored_sessions",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-started_at", "-id")
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(quiz__isnull=False, course__isnull=False, contest__isnull=True)
                    | models.Q(quiz__isnull=True, course__isnull=True, contest__isnull=False)
                ),
                name="proctor_session_one_target",
            )
        ]

    def __str__(self):
        target = self.quiz or self.contest
        return f"Proctored exam for {self.learner} on {target} ({self.status})"

    def recompute_risk_score(self):
        """Recompute the score from stored events. Returns the new score."""
        # Fresh queryset (not the possibly prefetched related manager),
        # so events created just before this call are always counted.
        total = sum(
            EVENT_WEIGHTS.get(event_type, 0)
            for event_type in ProctorEvent.objects.filter(session=self).values_list(
                "event_type", flat=True
            )
        )
        self.risk_score = min(100, total)
        return self.risk_score

    @property
    def band(self):
        return risk_band(self.risk_score)


class ProctorEvent(models.Model):
    SEVERITY_CHOICES = (("low", "Low"), ("medium", "Medium"), ("high", "High"))

    session = models.ForeignKey(
        ProctoredExamSession, on_delete=models.CASCADE, related_name="events"
    )
    event_type = models.CharField(max_length=20, choices=EVENT_TYPES)
    severity = models.CharField(max_length=10, choices=SEVERITY_CHOICES)
    # Small machine-readable context only, e.g. {"faces": 0} or
    # {"reason": "tab-hidden"}. Never contains images or video.
    detail = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")

    def __str__(self):
        return f"{self.event_type} in session {self.session_id} ({self.severity})"


def monitored_chances_used(learner_id, *, quiz_id=None, contest_id=None):
    """Monitored chances already consumed for one quiz/contest.

    A submitted monitored attempt consumes a chance. So does an ended
    flagged session with no linked attempt, otherwise a learner could
    abandon a session after reaching 60+ and restart without limit.
    Low/medium abandoned sessions with no submission do not consume one.
    """
    from django.apps import apps

    if bool(quiz_id) == bool(contest_id):
        raise ValueError('Provide exactly one of quiz_id or contest_id.')
    if quiz_id:
        attempt_model = apps.get_model('core', 'QuizAttempt')
        attempts = attempt_model.objects.filter(
            learner_id=learner_id, quiz_id=quiz_id, risk_score__isnull=False)
        unlinked_flagged = ProctoredExamSession.objects.filter(
            learner_id=learner_id, quiz_id=quiz_id, status='flagged',
            quiz_attempt__isnull=True)
    else:
        attempt_model = apps.get_model('core', 'ContestAttempt')
        attempts = attempt_model.objects.filter(
            learner_id=learner_id, contest_id=contest_id, risk_score__isnull=False)
        unlinked_flagged = ProctoredExamSession.objects.filter(
            learner_id=learner_id, contest_id=contest_id, status='flagged',
            contest_attempt__isnull=True)
    return attempts.count() + unlinked_flagged.count()


def monitored_chance_limit(quiz=None):
    """Three monitored chances, or the quiz's lower configured limit."""
    if quiz is not None and quiz.attempts_allowed:
        return min(MAX_MONITORED_CHANCES, quiz.attempts_allowed)
    return MAX_MONITORED_CHANCES


def risk_reasons(session):
    """Aggregated learner-facing reasons behind a session's risk score."""
    counts = {}
    for event_type in ProctorEvent.objects.filter(session=session).values_list(
            'event_type', flat=True):
        counts[event_type] = counts.get(event_type, 0) + 1
    return [
        {
            'event_type': event_type,
            'label': EVENT_LABELS.get(event_type, event_type),
            'count': count,
            'points_each': EVENT_WEIGHTS.get(event_type, 0),
            'points': count * EVENT_WEIGHTS.get(event_type, 0),
        }
        for event_type, count in sorted(
            counts.items(), key=lambda item: (-item[1] * EVENT_WEIGHTS.get(item[0], 0), item[0]))
    ]


def risk_summary(session, *, chances_used=None, chance_limit=None):
    if chance_limit is None:
        chance_limit = monitored_chance_limit(session.quiz if session.quiz_id else None)
    if chances_used is None:
        chances_used = monitored_chances_used(
            session.learner_id,
            quiz_id=session.quiz_id or None,
            contest_id=session.contest_id or None,
        )
    return {
        'session': session.id,
        'risk_score': session.risk_score,
        'risk_band': risk_band(session.risk_score),
        'threshold': FLAG_THRESHOLD,
        'result_accepted': session.risk_score < FLAG_THRESHOLD,
        'reasons': risk_reasons(session),
        'chances_used': chances_used,
        'chances_remaining': max(0, chance_limit - chances_used),
        'max_chances': chance_limit,
    }
