import ipaddress
import json
import logging
import re
import time
import urllib.error
import urllib.request
import uuid
from collections.abc import Mapping
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import IntegrityError, connection, transaction
from django.db.models import Avg, Count, Exists, F, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .asset_models import UploadedAsset
from .mentor_models import MentorProfile, MentorSession, SessionRating, Wallet, WalletTransaction
from .mentor_views import locked_wallet
from .mentor_serializers import MentorProfileSerializer, MentorSessionSerializer
from .models import *
from .proctor_models import (FLAG_THRESHOLD, ProctoredExamSession,
                             monitored_chance_limit, monitored_chances_used,
                             risk_summary)
from .publishing import published_courses, course_is_published
from .permissions import Verified, EditorOnly, StaffOnly, IsJudge
from .serializers import *
from .video import youtube_embed_url


logger = logging.getLogger(__name__)


def staff(user):
    return is_staff_user(user)


def approved(user):
    return bool(user and user.is_authenticated and user.is_active and user.role == 'instructor')


def judge(user):
    return is_judge_user(user)


def require_editor(user, course):
    if not owns_course(user, course):
        raise PermissionDenied('Only the course instructor or an administrator can change this content.')


def review_after_edit(user, course):
    # Only a published course goes back for review when edited. Drafts stay
    # drafts and rejected courses stay rejected until the instructor
    # explicitly submits them with POST submit-review.
    if not staff(user) and course.status == 'approved':
        Course.objects.filter(pk=course.pk).update(status='pending', approved_by=None, approved_at=None)


def attach_thumbnail_asset(course, user):
    """Link a pre-uploaded thumbnail asset to its course.

    An instructor can upload a thumbnail on the Create course page before
    the course exists, so the asset is created unattached. Once the course
    is created/updated with that asset's URL as its thumbnail, attach it
    here, otherwise learners can never see the image: AssetContentView
    only serves a thumbnail publicly when it belongs to a published course.
    A URL that is not one of this user's uploaded thumbnails is ignored.
    """
    if not course.thumbnail:
        return
    match = re.search(r'/api/uploads/([0-9a-f-]{36})/content/', course.thumbnail)
    if not match:
        return
    UploadedAsset.objects.filter(
        pk=match.group(1), owner=user, purpose='thumbnail'
    ).filter(Q(course__isnull=True) | Q(course=course)).update(course=course)


def record_learning_activity(user):
    today = timezone.localdate()
    DailyActivity.objects.get_or_create(user=user, day=today)
    days = set(DailyActivity.objects.filter(user=user, day__gte=today-timedelta(days=3650)).values_list('day', flat=True))
    streak, day = 0, today
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    User.objects.filter(pk=user.pk).update(current_streak=streak)
    user.current_streak = streak


def refresh_stale_streak_display(user):
    # A streak from before yesterday is no longer current, even before the
    # next learning activity. This only adjusts the displayed value.
    last = DailyActivity.objects.filter(user=user).order_by('-day').values_list('day', flat=True).first()
    if last and last < timezone.localdate() - timedelta(days=1):
        user.current_streak = 0
    return user


def client_ip(request):
    raw = request.META.get('HTTP_X_REAL_IP') if settings.TRUST_PROXY else None
    raw = raw or request.META.get('REMOTE_ADDR', '127.0.0.1')
    try:
        return str(ipaddress.ip_address(raw))
    except ValueError:
        return '127.0.0.1'


def rate_attempt(email, ip, now):
    attempt, _ = LoginAttempt.objects.select_for_update().get_or_create(email=email, ip=ip)
    if (attempt.locked_until and attempt.locked_until <= now) or (not attempt.locked_until and now - attempt.updated_at >= timedelta(minutes=15)):
        attempt.failures = 0
        attempt.locked_until = None
        attempt.save(update_fields=['failures', 'locked_until', 'updated_at'])
    return attempt


def throttle_action(request, action_name, maximum=10):
    now = timezone.now()
    with transaction.atomic():
        attempt = rate_attempt(f'{action_name}@rate.invalid', client_ip(request), now)
        if attempt.locked_until and attempt.locked_until > now:
            return True
        attempt.failures += 1
        if attempt.failures >= maximum:
            attempt.locked_until = now + timedelta(minutes=15)
        attempt.save(update_fields=['failures', 'locked_until', 'updated_at'])
    return False


def require_object_body(request):
    if not isinstance(request.data, Mapping):
        raise ValidationError({'detail': 'Request body must be a JSON object.'})


def user_action_throttled(user, action_name, cooldown=timedelta(seconds=60)):
    """Return whether this account has requested the action during its cooldown.

    LoginAttempt is deliberately keyed separately from login attempts so this
    does not change authentication lockout behaviour.  The row lock also makes
    concurrent resend requests for one account serialize safely.
    """
    now = timezone.now()
    key = f'{action_name}-{user.pk}@rate.invalid'
    with transaction.atomic():
        attempt, created = LoginAttempt.objects.select_for_update().get_or_create(email=key, ip='0.0.0.0')
        if not created and attempt.updated_at and now - attempt.updated_at < cooldown:
            return True
        attempt.failures = 1
        attempt.locked_until = None
        attempt.save(update_fields=['failures', 'locked_until', 'updated_at'])
    return False


def send_account_email(user, kind, token):
    path = f'/verify/{token.token}' if kind == 'verify' else f'/reset/{token.token}'
    title = 'Verify your Venus Learning account' if kind == 'verify' else 'Reset your Venus Learning password'
    send_mail(title, f'{title}: {settings.FRONTEND_URL.rstrip("/")}{path}', settings.DEFAULT_FROM_EMAIL, [user.email])


class CsrfView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        response = Response({'csrfToken': get_token(request)})
        response['Cache-Control'] = 'no-store'
        return response


@method_decorator(csrf_protect, name='dispatch')
class AuthView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, action):
        require_object_body(request)
        if action == 'register':
            if throttle_action(request, 'register', 10):
                return Response({'detail': 'Too many registration attempts. Try again later.'}, status=429)
            serializer = RegisterSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            try:
                with transaction.atomic():
                    user = serializer.save()
            except IntegrityError:
                raise ValidationError('Registration could not be completed for this address.')
            # Email verification is disabled: accounts are usable immediately,
            # no verification token is created and no verification email is sent.
            return Response({'detail': 'Registered. You can sign in now.'}, status=201)
        if action != 'login':
            return Response(status=405)
        email = str(request.data.get('email', '')).strip().lower()
        password = request.data.get('password', '')
        if len(email) > 254 or not isinstance(password, str) or len(password) > 128:
            return Response({'detail': 'Invalid credentials.'}, status=400)
        now = timezone.now()
        with transaction.atomic():
            # Account lockouts survive IP changes; independent source-IP limits stop password spraying.
            account = rate_attempt(email, '0.0.0.0', now)
            source = rate_attempt('login-source@rate.invalid', client_ip(request), now)
            if any(item.locked_until and item.locked_until > now for item in (account, source)):
                return Response({'detail': 'Too many attempts. Try again later.'}, status=429)
            user = authenticate(request, email=email, password=password)
            valid = bool(user and user.is_active)
            if not valid:
                for item, threshold in ((account, 5), (source, 30)):
                    item.failures += 1
                    if item.failures >= threshold:
                        item.locked_until = now + timedelta(minutes=15)
                    item.save(update_fields=['failures', 'locked_until', 'updated_at'])
                return Response({'detail': 'Invalid credentials or account is not available.'}, status=400)
            account.failures = 0
            account.locked_until = None
            account.save(update_fields=['failures', 'locked_until', 'updated_at'])
        login(request, user)
        return Response(UserSerializer(refresh_stale_streak_display(user)).data)


class LogoutView(APIView):
    permission_classes = [Verified]

    def post(self, request):
        logout(request)
        return Response({'detail': 'Logged out.'})


class MeView(APIView):
    permission_classes = [Verified]

    def get(self, request):
        return Response(UserSerializer(refresh_stale_streak_display(request.user)).data)

    def patch(self, request):
        require_object_body(request)
        forbidden = {'email', 'role', 'is_staff', 'is_superuser', 'is_verified', 'instructor_approved', 'is_active', 'points', 'current_streak', 'password'}
        if forbidden.intersection(request.data):
            raise ValidationError('Only name, title, biography, expertise, and profile image can be edited here.')
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ProfileSummaryView(APIView):
    """Role-aware data for the signed-in user's profile view.

    Learners get enrollments with progress, certificates and upcoming
    mentor sessions; instructors get their courses, student totals,
    average rating and mentor profile; admins get site counts.
    """
    permission_classes = [Verified]

    def get(self, request):
        user = request.user
        data = {'user': UserSerializer(user).data}
        now = timezone.now()
        if staff(user):
            data.update({'users': User.objects.count(), 'courses': Course.objects.count(), 'pending_courses': Course.objects.filter(status='pending').count(), 'issues': SupportTicket.objects.filter(status='open').count()})
            return Response(data)
        if judge(user):
            data.update({
                'pending_courses': Course.objects.filter(status='pending').count(),
                'courses_reviewed': CourseReview.objects.filter(reviewer=user, decision__in=('approved', 'rejected', 'changes_requested')).count(),
                'hackathons_awaiting_judging': Contest.objects.filter(event_type='hackathon', ends_at__lte=now, result_published=False, judge_result_submitted_at__isnull=True).count(),
                'hackathon_results_submitted': Contest.objects.filter(judge_result_submitted_by=user).count(),
            })
            return Response(data)
        if approved(user):
            courses = Course.objects.filter(instructor=user)
            mentor = MentorProfile.objects.filter(user=user).first()
            data.update({
                'courses': CourseSerializer(courses, many=True).data,
                'students': Enrollment.objects.filter(course__instructor=user).values('learner').distinct().count(),
                'average_rating': Rating.objects.filter(course__instructor=user).aggregate(avg=Avg('rating'))['avg'],
                'reviews': Rating.objects.filter(course__instructor=user).count(),
                'mentor_profile': MentorProfileSerializer(mentor).data if mentor else None,
                'sessions_completed': MentorSession.objects.filter(mentor=user, status='completed').count(),
                'upcoming_sessions': MentorSessionSerializer(MentorSession.objects.filter(mentor=user, status__in=('pending', 'confirmed'), scheduled_at__gte=now).order_by('scheduled_at'), many=True).data,
            })
            return Response(data)
        data.update({
            'enrollments': EnrollmentSerializer(Enrollment.objects.filter(learner=user).select_related('course'), many=True).data,
            'certificates': CertificateSerializer(Certificate.objects.filter(learner=user).select_related('course'), many=True).data,
            'focus_badges': focus_badges_for(user),
            'upcoming_sessions': MentorSessionSerializer(MentorSession.objects.filter(student=user, status__in=('pending', 'confirmed'), scheduled_at__gte=now).order_by('scheduled_at'), many=True).data,
        })
        return Response(data)


class InstructorProfileView(APIView):
    """Public profile for one instructor: who they are, what they
    teach, how learners rated them, and their mentor offer."""
    permission_classes = [Verified]

    def get(self, request, user_id):
        instructor = get_object_or_404(User, id=user_id, role='instructor')
        courses = Course.objects.filter(instructor=instructor, status='approved')
        mentor = MentorProfile.objects.filter(user=instructor).first()
        # Mentor-session ratings (SessionRating), separate from course
        # ratings above: real feedback from learners after completed
        # sessions, visible to any learner viewing this profile.
        mentor_ratings = SessionRating.objects.filter(mentor=instructor, session__status='completed', student_id=F('session__student_id'), session__mentor=instructor).select_related('student', 'session').order_by('-created_at', '-id')
        mentor_rating_agg = mentor_ratings.aggregate(avg=Avg('rating'), count=Count('id'))
        # Sessions this learner completed with this mentor and has not
        # rated yet. The POST /mentor-hiring/ratings/ endpoint enforces
        # the same rule again (completed + own session + one rating).
        rateable = []
        if getattr(request.user, 'role', None) == 'learner':
            rateable = MentorSession.objects.filter(
                mentor=instructor, student=request.user, status='completed', rating__isnull=True
            ).order_by('scheduled_at')
        return Response({
            'user': PublicInstructorSerializer(instructor).data,
            'courses': CourseSerializer(courses, many=True).data,
            'students': Enrollment.objects.filter(course__instructor=instructor).values('learner').distinct().count(),
            'average_rating': Rating.objects.filter(course__instructor=instructor).aggregate(avg=Avg('rating'))['avg'],
            'reviews': Rating.objects.filter(course__instructor=instructor).count(),
            'mentor_profile': MentorProfileSerializer(mentor).data if mentor else None,
            'sessions_completed': MentorSession.objects.filter(mentor=instructor, status='completed').count(),
            'mentor_average_rating': round(float(mentor_rating_agg['avg']), 1) if mentor_rating_agg['avg'] is not None else None,
            'mentor_reviews': mentor_rating_agg['count'],
            'mentor_ratings': [{
                'id': item.id,
                'student_name': item.student.full_name,
                'rating': item.rating,
                'comment': item.comment,
                'created_at': item.created_at.isoformat(),
                'topic': item.session.topic if item.session else '',
            } for item in mentor_ratings],
            'rateable_sessions': [{
                'id': session.id,
                'topic': session.topic,
                'scheduled_at': session.scheduled_at.isoformat(),
            } for session in rateable],
        })


class ChangePasswordView(APIView):
    permission_classes = [Verified]

    def post(self, request):
        require_object_body(request)
        if not request.user.check_password(str(request.data.get('current_password', ''))):
            raise ValidationError({'current_password': 'Current password is incorrect.'})
        value = request.data.get('new_password', '')
        if not isinstance(value, str) or len(value) > 128:
            raise ValidationError({'new_password': 'Invalid password.'})
        try:
            validate_password(value, request.user)
        except DjangoValidationError as error:
            raise ValidationError({'new_password': error.messages})
        request.user.set_password(value)
        request.user.save(update_fields=['password'])
        logout(request)
        return Response({'detail': 'Password changed. Sign in again on your devices.'})


class VerifyView(APIView):
    # Email verification is disabled: accounts are usable immediately.
    # Kept so old verification links fail cleanly instead of 404ing.
    permission_classes = [AllowAny]

    def get(self, request, token):
        return Response({'detail': 'Email verification is disabled. You can sign in directly.'})


class ResendVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField()


@method_decorator(csrf_protect, name='dispatch')
class ResendVerificationView(APIView):
    # Email verification is disabled: no verification email is ever sent.
    # Kept so old links/forms fail cleanly instead of 404ing.
    permission_classes = [AllowAny]
    generic_detail = 'Email verification is disabled. You can sign in directly.'

    def post(self, request):
        return Response({'detail': self.generic_detail})


@method_decorator(csrf_protect, name='dispatch')
class PasswordResetView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, token=None):
        require_object_body(request)
        if throttle_action(request, 'password-reset', 10):
            return Response({'detail': 'Too many reset attempts. Try again later.'}, status=429)
        if token is None:
            email = str(request.data.get('email', '')).strip().lower()
            user = User.objects.filter(email=email, is_active=True).first() if len(email) <= 254 else None
            if user:
                try:
                    with transaction.atomic():
                        EmailToken.objects.filter(user=user, kind='reset', used_at__isnull=True).update(used_at=timezone.now())
                        record = EmailToken.objects.create(user=user, kind='reset', expires_at=timezone.now()+timedelta(hours=1))
                        send_account_email(user, 'reset', record)
                except Exception:
                    # Preserve generic responses; operators monitor mail delivery failures.
                    pass
            return Response({'detail': 'If the account is available, a reset link was sent.'})
        with transaction.atomic():
            record = EmailToken.objects.select_for_update().filter(token=token, kind='reset', used_at__isnull=True, expires_at__gt=timezone.now(), user__is_active=True).select_related('user').first()
            if not record:
                return Response({'detail': 'Invalid, expired, or already used reset link.'}, status=400)
            password = request.data.get('password', '')
            if not isinstance(password, str) or len(password) > 128:
                raise ValidationError({'password': 'Invalid password.'})
            try:
                validate_password(password, record.user)
            except DjangoValidationError as error:
                raise ValidationError({'password': error.messages})
            record.user.set_password(password)
            record.user.save(update_fields=['password'])
            EmailToken.objects.filter(user=record.user, kind='reset', used_at__isnull=True).update(used_at=timezone.now())
        return Response({'detail': 'Password updated. Sign in with your new password.'})


class CategoryViewSet(viewsets.ModelViewSet):
    """Admin-managed course categories.

    Anyone can list them (the instructor create flow fills its category
    dropdown from here, and the public catalog filters by category name);
    only staff/admin can create, rename or delete one. Deleting a category
    never touches a course: Course.category is a plain name field, so a
    course keeps its old category text if its category is removed.
    """
    serializer_class = CategorySerializer
    queryset = Category.objects.order_by('name')

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [AllowAny()]
        return [StaffOnly()]


class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'curriculum', 'reviews'):
            return [AllowAny()]
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = Course.objects.select_related('instructor').order_by('-created_at', '-id')
        if staff(user) or judge(user):
            pass
        elif approved(user) and (self.request.query_params.get('mine') == '1' or self.action not in ('list',)):
            queryset = queryset.filter(published_courses() | Q(instructor=user))
            if self.request.query_params.get('mine') == '1':
                queryset = queryset.filter(instructor=user)
        else:
            queryset = queryset.filter(published_courses())
        search = self.request.query_params.get('search', '').strip()[:200]
        if search:
            queryset = queryset.filter(Q(title__icontains=search) | Q(description__icontains=search) | Q(instructor__full_name__icontains=search))
        category = self.request.query_params.get('category', '').strip()[:100]
        if category:
            queryset = queryset.filter(category=category)
        return queryset

    def get_serializer_class(self):
        return CourseDetailSerializer if self.action == 'retrieve' else CourseSerializer

    def perform_create(self, serializer):
        if not (approved(self.request.user) or staff(self.request.user)):
            raise PermissionDenied('Instructors only.')
        serializer.save(instructor=self.request.user, status='draft')
        attach_thumbnail_asset(serializer.instance, self.request.user)

    def perform_update(self, serializer):
        require_editor(self.request.user, serializer.instance)
        # Editing an approved course sends it back for review; a draft stays a
        # draft and a rejected course stays rejected until resubmitted.
        current = serializer.instance.status
        if not staff(self.request.user) and current == 'approved':
            serializer.save(status='pending', approved_by=None, approved_at=None)
        else:
            serializer.save(status=serializer.instance.status)
        attach_thumbnail_asset(serializer.instance, self.request.user)

    def perform_destroy(self, course):
        require_editor(self.request.user, course)
        course.delete()

    @action(detail=True, methods=['get'])
    def curriculum(self, request, pk=None):
        course = self.get_object()
        return Response({'course': CourseSerializer(course, context=self.get_serializer_context()).data, 'units': CurriculumUnitSerializer(course.units.all(), many=True).data})

    @action(detail=True, methods=['get'])
    def students(self, request, pk=None):
        course = self.get_object()
        require_editor(request.user, course)
        rows = []
        for enrollment in course.enrollments.select_related('learner'):
            rows.append({**UserSerializer(enrollment.learner).data, 'enrolled_at': enrollment.enrolled_at, 'progress_percent': EnrollmentSerializer(enrollment).data['progress_percent']})
        return Response(rows)

    @action(detail=True, methods=['get'])
    def reviews(self, request, pk=None):
        course = self.get_object()
        return Response(RatingSerializer(course.ratings.select_related('learner').order_by('-created_at'), many=True).data)

    @action(detail=True, methods=['get', 'post'])
    def enroll(self, request, pk=None):
        course = self.get_object()
        if not course_is_published(course) or request.user.role != 'learner':
            raise PermissionDenied('Learners can enroll in approved courses only.')
        if not course.enrollment_open:
            raise PermissionDenied('Enrollment for this course is closed.')
        enrollment = Enrollment.objects.filter(learner=request.user, course=course).first()
        if request.method == 'GET':
            return Response(EnrollmentSerializer(enrollment).data if enrollment else {})
        if enrollment:
            return Response(EnrollmentSerializer(enrollment).data)
        if not course.is_free:
            # Paid course: pay the course price from the learner's Finance
            # balance, exactly like a mentor session is paid from the
            # balance (mentor_views.pay). The full price is credited to the
            # course instructor; the 10% platform deduction is taken only
            # when the instructor withdraws, as in finance_services. The
            # deduction and the enrolment happen in one transaction, so a
            # failed payment never creates an enrolment and a failed
            # enrolment never takes the money.
            price = course.price
            with transaction.atomic():
                learner_wallet = locked_wallet(request.user)
                if learner_wallet.balance < price:
                    raise ValidationError(
                        f'Your Finance balance (Tk {learner_wallet.balance}) is lower than this course price (Tk {price}). Top up your balance first, then try again.')
                instructor_wallet = locked_wallet(course.instructor)
                learner_wallet.balance -= price
                learner_wallet.save(update_fields=['balance', 'updated_at'])
                instructor_wallet.balance += price
                instructor_wallet.save(update_fields=['balance', 'updated_at'])
                WalletTransaction.objects.create(
                    wallet=learner_wallet, user=request.user, kind='course_purchase', status='paid',
                    amount=-price, fee_amount=price, credited_amount=price,
                    note=f'Course purchase: "{course.title}" (Tk {price}).')
                WalletTransaction.objects.create(
                    wallet=instructor_wallet, user=course.instructor, kind='mentor_credit', status='credited',
                    amount=price, fee_amount=price, credited_amount=price,
                    note=f'Course earning for "{course.title}" — full price credited.')
                enrollment = Enrollment.objects.create(learner=request.user, course=course)
            return Response(EnrollmentSerializer(enrollment).data, status=201)
        enrollment, created = Enrollment.objects.get_or_create(learner=request.user, course=course)
        return Response(EnrollmentSerializer(enrollment).data, status=201 if created else 200)

    @action(detail=True, methods=['post'], url_path='submit-review')
    def submit_review(self, request, pk=None):
        """Wizard step H (PDF §4/§13): instructor submits a draft for judge review."""
        course = self.get_object()
        require_editor(request.user, course)
        require_object_body(request)
        if not course.units.exists():
            raise ValidationError('Add at least one section before submitting for review.')
        if not Lesson.objects.filter(unit__course=course).exists():
            raise ValidationError('Add at least one lesson before submitting for review.')
        # Submitting is what moves a draft into the judge queue.
        course.status = 'pending'; course.approved_by = None; course.approved_at = None
        course.save(update_fields=['status', 'approved_by', 'approved_at', 'updated_at'])
        review = CourseReview.objects.create(course=course, reviewer=None, decision='submitted', notes=str(request.data.get('notes', ''))[:5000])
        return Response(CourseReviewSerializer(review, context={'request': request}).data, status=201)

    @action(detail=True, methods=['get'], url_path='review-history')
    def review_history(self, request, pk=None):
        course = self.get_object()
        if not (judge(request.user) or staff(request.user) or (approved(request.user) and course.instructor_id == request.user.id)):
            raise PermissionDenied('Only the course instructor, a judge, or an administrator can view the review history.')
        return Response(CourseReviewSerializer(course.course_reviews.all(), many=True, context={'request': request}).data)

    def _judge_decision(self, request, decision):
        if not judge(request.user):
            raise PermissionDenied('Only a judge can approve, reject, or request changes to a course.')
        course = self.get_object()
        require_object_body(request)
        if course.status != 'pending':
            raise ValidationError('Only a pending course can be judged.')
        notes = str(request.data.get('notes', '')).strip()
        if decision in ('rejected', 'changes_requested') and not notes:
            raise ValidationError({'notes': 'Give the instructor feedback for this decision.'})
        course.status = {'approved': 'approved', 'rejected': 'rejected', 'changes_requested': 'draft'}[decision]
        if decision == 'approved':
            # Judge approval publishes the course directly; no admin step.
            course.approved_by = request.user
            course.approved_at = timezone.now()
        else:
            course.approved_by = None
            course.approved_at = None
        course.save(update_fields=['status', 'approved_by', 'approved_at', 'updated_at'])
        review = CourseReview.objects.create(course=course, reviewer=request.user, decision=decision, notes=notes[:5000])
        return Response({'course': CourseSerializer(course, context=self.get_serializer_context()).data, 'review': CourseReviewSerializer(review, context={'request': request}).data})

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        """Judge review: approve and publish, with an audit record."""
        return self._judge_decision(request, 'approved')

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        """Judge review: reject the course, with instructor feedback."""
        return self._judge_decision(request, 'rejected')

    @action(detail=True, methods=['post'], url_path='request-changes')
    def request_changes(self, request, pk=None):
        """Judge review: send the course back for revision, with fixes listed."""
        return self._judge_decision(request, 'changes_requested')

    def _certificate_checklist(self, course, learner, enrollment):
        """Shared gate logic for certificate() and certificate-status."""
        lesson_ids = list(Lesson.objects.filter(unit__course=course, is_required=True).values_list('id', flat=True))
        if not lesson_ids:
            lesson_ids = list(Lesson.objects.filter(unit__course=course).values_list('id', flat=True))
        completed = enrollment.progress.filter(lesson_id__in=lesson_ids, progress=100).count()
        lessons = {'done': completed, 'total': len(lesson_ids)}
        # Final exam gates the certificate: when a course has a final exam,
        # passing it (at its own pass mark) is what unlocks the certificate;
        # regular unit/lesson quizzes no longer block it. Without a final
        # exam, the previous rule stands — pass every course quiz.
        final_exam = course.quizzes.filter(is_final=True).first()
        if final_exam is not None:
            final_passed = QuizAttempt.objects.filter(learner=learner, quiz=final_exam, passed=True, result_accepted=True).exists()
            final = {'exists': True, 'title': final_exam.title, 'passed': final_passed}
            quizzes = {'done': None, 'total': None, 'required': False}
        else:
            passed = sum(1 for quiz in course.quizzes.all() if QuizAttempt.objects.filter(learner=learner, quiz=quiz, passed=True, result_accepted=True).exists())
            quizzes = {'done': passed, 'total': course.quizzes.count(), 'required': True}
            final = {'exists': False, 'title': None, 'passed': None}
        required_assignments = list(course.assignments.filter(is_required=True))
        graded = sum(1 for assignment in required_assignments if AssignmentSubmission.objects.filter(learner=learner, assignment=assignment, status='graded').exists())
        assignments = {'done': graded, 'total': len(required_assignments)}
        lessons_ok = bool(lesson_ids) and completed == len(lesson_ids)
        quizzes_ok = final['passed'] if final['exists'] else quizzes['done'] == quizzes['total']
        assignments_ok = graded == len(required_assignments)
        reasons = []
        if not lessons_ok:
            reasons.append('Complete every required lesson, including coding challenges, first.' if lesson_ids else 'This course has no lessons yet.')
        if final['exists'] and not final['passed']:
            reasons.append('Pass the final exam first.')
        elif not final['exists'] and quizzes['done'] != quizzes['total']:
            reasons.append('Pass all course quizzes first.')
        if graded != len(required_assignments):
            reasons.append('Complete all required assignments first.')
        return {'lessons': lessons, 'quizzes': quizzes, 'final': final, 'assignments': assignments, 'eligible': lessons_ok and quizzes_ok and assignments_ok, 'reasons': reasons}

    @action(detail=True, methods=['post'])
    def certificate(self, request, pk=None):
        course = self.get_object()
        enrollment = Enrollment.objects.filter(learner=request.user, course=course).first()
        if not enrollment or request.user.role != 'learner':
            raise PermissionDenied('Enroll in this course first.')
        checklist = self._certificate_checklist(course, request.user, enrollment)
        if not checklist['lessons']['total'] or checklist['lessons']['done'] != checklist['lessons']['total']:
            raise ValidationError('Complete every required lesson, including coding challenges, first.')
        if checklist['final']['exists']:
            if not checklist['final']['passed']:
                raise ValidationError('Pass the final exam first.')
        elif checklist['quizzes']['done'] != checklist['quizzes']['total']:
            raise ValidationError('Pass all course quizzes first.')
        if checklist['assignments']['done'] != checklist['assignments']['total']:
            raise ValidationError('Complete all required assignments first.')
        certificate, created = Certificate.objects.get_or_create(learner=request.user, course=course)
        if enrollment.completed_at is None:
            enrollment.completed_at = timezone.now()
            enrollment.save(update_fields=['completed_at'])
        return Response(CertificateSerializer(certificate).data, status=201 if created else 200)

    @action(detail=True, methods=['get'], url_path='certificate-status')
    def certificate_status(self, request, pk=None):
        """What is still missing before a certificate can be issued."""
        course = self.get_object()
        enrollment = Enrollment.objects.filter(learner=request.user, course=course).first()
        if not enrollment or request.user.role != 'learner':
            raise PermissionDenied('Enroll in this course first.')
        return Response(self._certificate_checklist(course, request.user, enrollment))


class UnitViewSet(viewsets.ModelViewSet):
    serializer_class = UnitSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = Unit.objects.select_related('course').order_by('position', 'id')
        if staff(user):
            return queryset
        if approved(user):
            return queryset.filter(course__instructor=user)
        return queryset.filter(published_courses('course__'), course__enrollments__learner=user).distinct()

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_update(self, serializer):
        require_editor(self.request.user, serializer.instance.course)
        course = serializer.validated_data.get('course', serializer.instance.course)
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_destroy(self, unit):
        course = unit.course
        require_editor(self.request.user, course)
        unit.delete()
        review_after_edit(self.request.user, course)


class LessonViewSet(viewsets.ModelViewSet):
    serializer_class = LessonSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = Lesson.objects.select_related('unit__course').order_by('unit__position', 'position', 'id')
        course = self.request.query_params.get('course')
        if course:
            if not course.isdigit():
                raise ValidationError({'course': 'Course ID must be numeric.'})
            queryset = queryset.filter(unit__course_id=course)
        if staff(user):
            return queryset
        if approved(user):
            return queryset.filter(unit__course__instructor=user)
        return queryset.filter(
            Q(published_courses('unit__course__'), unit__course__enrollments__learner=user) |
            Q(published_courses('unit__course__'), is_preview=True)
        ).distinct()

    def perform_create(self, serializer):
        course = serializer.validated_data['unit'].course
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_update(self, serializer):
        require_editor(self.request.user, serializer.instance.unit.course)
        course = serializer.validated_data.get('unit', serializer.instance.unit).course
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_destroy(self, lesson):
        course = lesson.unit.course
        require_editor(self.request.user, course)
        lesson.delete()
        review_after_edit(self.request.user, course)

    @action(detail=True, methods=['get'])
    def playback(self, request, pk=None):
        """Enrollment authorization flow (PDF §6): return the embed identifier
        only after the backend confirms enrollment / ownership / preview access."""
        lesson = self.get_object()
        course = lesson.unit.course
        is_owner = owns_course(request.user, course)
        enrolled = bool(request.user.is_authenticated and request.user.role == 'learner' and Enrollment.objects.filter(learner=request.user, course=course).exists())
        preview = bool(lesson.is_preview and course_is_published(course))
        if not (is_owner or enrolled or preview):
            raise PermissionDenied('Enrollment is required to play this lesson.')
        row = None
        if enrolled:
            row = LessonProgress.objects.filter(enrollment__learner=request.user, lesson=lesson).first()
        return Response({
            'lesson': lesson.id,
            'provider': lesson.provider,
            'provider_video_id': lesson.provider_video_id,
            'embed_url': youtube_embed_url(lesson.provider_video_id) if lesson.provider == 'youtube' else '',
            'video_url': lesson.video_url if (is_owner or enrolled) else '',
            'duration_seconds': lesson.duration_seconds,
            'resume_position_seconds': row.resume_position_seconds if row else 0,
            'watch_percentage': row.watch_percentage if row else 0,
            'completion_threshold': course.completion_threshold,
        })

    @action(detail=True, methods=['patch'])
    def progress(self, request, pk=None):
        require_object_body(request)
        lesson = self.get_object()
        enrollment = Enrollment.objects.filter(learner=request.user, course=lesson.unit.course).first()
        if not enrollment or request.user.role != 'learner':
            raise PermissionDenied('Enrollment is required.')
        course = lesson.unit.course
        watched = request.data.get('watched_seconds')
        duration = request.data.get('duration_seconds')
        resume = request.data.get('resume_position_seconds')
        if lesson.lesson_type == 'coding':
            raise ValidationError('Coding progress is awarded only after a successful execution.')
        with transaction.atomic():
            progress, _ = LessonProgress.objects.select_for_update().get_or_create(enrollment=enrollment, lesson=lesson)
            was_completed = progress.progress >= 100 or progress.completed_at is not None
            if watched is not None or duration is not None or resume is not None:
                # PDF §7: watched time is accumulated while playing, capped at
                # the video duration, and never double-counted by replaying.
                int_field = serializers.IntegerField(min_value=0, max_value=10000000)
                new_duration = int_field.run_validation(duration) if duration is not None else (progress.duration_seconds or lesson.duration_seconds)
                if new_duration:
                    progress.duration_seconds = new_duration
                if watched is not None:
                    new_watched = int_field.run_validation(watched)
                    if new_duration:
                        new_watched = min(new_watched, new_duration)
                    progress.watched_seconds = max(progress.watched_seconds, new_watched)
                    progress.watch_percentage = min(100, round(progress.watched_seconds * 100 / new_duration)) if new_duration else progress.watch_percentage
                if resume is not None:
                    new_resume = int_field.run_validation(resume)
                    if new_duration:
                        new_resume = min(new_resume, new_duration)
                    progress.resume_position_seconds = new_resume
                progress.progress = max(progress.progress, progress.watch_percentage)
                if progress.watch_percentage >= course.completion_threshold:
                    progress.progress = 100
                progress.completed_at = timezone.now() if progress.progress == 100 else None
                progress.save(update_fields=['progress', 'completed_at', 'watched_seconds', 'duration_seconds', 'watch_percentage', 'resume_position_seconds', 'updated_at'])
                if progress.progress == 100 and not was_completed:
                    record_learning_activity(request.user)
                return Response({'progress': progress.progress, 'watch_percentage': progress.watch_percentage, 'watched_seconds': progress.watched_seconds, 'resume_position_seconds': progress.resume_position_seconds})
            field = serializers.IntegerField(min_value=0, max_value=100)
            value = field.run_validation(request.data.get('progress'))
            progress.progress = max(progress.progress, value)
            progress.completed_at = timezone.now() if progress.progress == 100 else None
            progress.save(update_fields=['progress', 'completed_at'])
            if progress.progress == 100 and not was_completed:
                record_learning_activity(request.user)
        return Response({'progress': progress.progress})

    @action(detail=True, methods=['post'])
    def run(self, request, pk=None):
        require_object_body(request)
        lesson = self.get_object()
        enrollment = Enrollment.objects.filter(learner=request.user, course=lesson.unit.course).first()
        if request.user.role != 'learner' or not enrollment:
            raise PermissionDenied('Enrollment is required.')
        if lesson.lesson_type != 'coding':
            raise ValidationError('This is not a coding lesson.')
        if throttle_action(request, f'lesson-run-{request.user.id}', 30):
            return Response({'detail': 'Too many code submissions. Try later.'}, status=429)
        code, language = validate_program(request.data, lesson.coding_language)
        try:
            result = execute_program(code, language, '', lesson.coding_expected_output)
        except RunnerRateLimited:
            return Response({'detail': 'Daily Judge0 limit reached. Try again tomorrow.'}, status=429)
        except RunnerUnauthorized:
            return Response({'detail': 'The code runner rejected the API key. Ask an administrator to check the Judge0 setup.'}, status=503)
        except RunnerUnavailable:
            return Response({'detail': 'The isolated code runner is unavailable or did not complete.'}, status=503)
        if result['passed']:
            with transaction.atomic():
                progress, _ = LessonProgress.objects.select_for_update().get_or_create(enrollment=enrollment, lesson=lesson)
                was_completed = progress.progress >= 100 or progress.completed_at is not None
                progress.progress = 100
                progress.completed_at = timezone.now()
                progress.save(update_fields=['progress', 'completed_at', 'updated_at'])
                if not was_completed:
                    record_learning_activity(request.user)
        return Response(result)


class EnrollmentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = EnrollmentSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        return Enrollment.objects.filter(learner=self.request.user).select_related('course__instructor').order_by('-enrolled_at', '-id')


class CertificateViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CertificateSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        return Certificate.objects.filter(learner=self.request.user).select_related('course__instructor', 'learner').order_by('-issued_at', '-id')


class VerifyCertificateView(APIView):
    """Public certificate verification: anyone with a certificate number can
    check it is real. No authentication; only the certificate's public
    details are returned — no emails, ids or other learner data."""
    permission_classes = [AllowAny]

    def get(self, request):
        number = (request.query_params.get('no') or '').strip()
        try:
            certificate_no = uuid.UUID(number)
        except (ValueError, AttributeError, TypeError):
            return Response({'valid': False, 'detail': 'No certificate matches this number.'}, status=404)
        certificate = Certificate.objects.filter(certificate_no=certificate_no).select_related('course__instructor', 'learner').first()
        if certificate is None:
            return Response({'valid': False, 'detail': 'No certificate matches this number.'}, status=404)
        return Response({
            'valid': True,
            'learner_name': certificate.learner.full_name,
            'course_title': certificate.course.title,
            'instructor_name': certificate.course.instructor.full_name,
            'issued_at': certificate.issued_at,
            'certificate_no': str(certificate.certificate_no),
        })


def focus_badges_for(user):
    """Completed Deep Focus sessions per length, 30 then 60; only
    lengths with at least one completed session. Badges are a
    website-only record — they never appear on a certificate."""
    badges = []
    for target in (30, 60):
        count = FocusSession.objects.filter(learner=user, status='completed', target_minutes=target).count()
        if count:
            badges.append({'target_minutes': target, 'count': count})
    return badges


class FocusSessionViewSet(viewsets.GenericViewSet, mixins.ListModelMixin, mixins.RetrieveModelMixin):
    """Deep Focus sessions: a learner watches course videos without
    switching tabs for 30 or 60 minutes. Completing the benchmark
    earns a badge (counted per length); switching tabs, minimizing or
    closing ends the session with no badge. The server trusts the
    frontend-reported focused_seconds (monotonic and capped) — this
    is a self-discipline feature, not proctoring."""
    serializer_class = FocusSessionSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        return FocusSession.objects.filter(learner=self.request.user)

    def get_object(self):
        # A learner must never see or touch another learner's session.
        session = get_object_or_404(FocusSession, pk=self.kwargs['pk'])
        if session.learner_id != self.request.user.id:
            raise PermissionDenied('This focus session belongs to another learner.')
        return session

    @action(detail=False, methods=['post'])
    def start(self, request):
        if request.user.role != 'learner':
            raise PermissionDenied('Only learners can start a focus session.')
        require_object_body(request)
        target = request.data.get('target_minutes')
        if target not in (30, 60):
            raise ValidationError({'target_minutes': 'Choose 30 or 60 minutes.'})
        # An earlier session can stay 'active' if the tab was closed or the
        # server restarted before it ended. End it as interrupted instead of
        # blocking the learner with a 400 - a stuck session must never lock
        # the feature.
        FocusSession.objects.filter(learner=request.user, status='active').update(status='interrupted', ended_at=timezone.now())
        session = FocusSession.objects.create(learner=request.user, target_minutes=target)
        return Response(FocusSessionSerializer(session).data, status=201)

    @action(detail=True, methods=['post'])
    def heartbeat(self, request, pk=None):
        session = self.get_object()
        if session.status != 'active':
            raise ValidationError({'detail': 'This focus session has already ended.'})
        require_object_body(request)
        try:
            value = int(request.data.get('focused_seconds', 0))
        except (TypeError, ValueError):
            raise ValidationError({'focused_seconds': 'focused_seconds must be a number of seconds.'})
        target_seconds = session.target_minutes * 60
        session.focused_seconds = max(session.focused_seconds, min(value, target_seconds))
        if session.focused_seconds >= target_seconds:
            session.status = 'completed'
            session.ended_at = timezone.now()
        session.save(update_fields=['focused_seconds', 'status', 'ended_at'])
        data = FocusSessionSerializer(session).data
        if session.status == 'completed':
            data['badge'] = {'target_minutes': session.target_minutes, 'count': FocusSession.objects.filter(learner=request.user, status='completed', target_minutes=session.target_minutes).count()}
        return Response(data)

    @action(detail=True, methods=['post'])
    def end(self, request, pk=None):
        session = self.get_object()
        if session.status != 'active':
            raise ValidationError({'detail': 'This focus session has already ended.'})
        require_object_body(request)
        reason = request.data.get('reason')
        if reason == 'interrupted':
            session.status = 'interrupted'
            session.ended_at = timezone.now()
            session.save(update_fields=['status', 'ended_at'])
            return Response(FocusSessionSerializer(session).data)
        if reason == 'completed':
            if session.focused_seconds < session.target_minutes * 60:
                raise ValidationError({'detail': 'The focus benchmark has not been reached yet.'})
            session.status = 'completed'
            session.ended_at = timezone.now()
            session.save(update_fields=['status', 'ended_at'])
            data = FocusSessionSerializer(session).data
            data['badge'] = {'target_minutes': session.target_minutes, 'count': FocusSession.objects.filter(learner=request.user, status='completed', target_minutes=session.target_minutes).count()}
            return Response(data)
        raise ValidationError({'reason': 'reason must be interrupted or completed.'})

    @action(detail=False, methods=['get'])
    def badges(self, request):
        return Response(focus_badges_for(request.user))


class CourseResourceViewSet(viewsets.ModelViewSet):
    """Learning resources (PDF §8). Download links are issued only after
    the backend checks enrollment / ownership — hiding a button is not access control."""
    serializer_class = CourseResourceSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = CourseResource.objects.select_related('course', 'lesson', 'asset').order_by('created_at', 'id')
        course = self.request.query_params.get('course')
        if course:
            if not course.isdigit():
                raise ValidationError({'course': 'Course ID must be numeric.'})
            queryset = queryset.filter(course_id=course)
        lesson = self.request.query_params.get('lesson')
        if lesson:
            if not lesson.isdigit():
                raise ValidationError({'lesson': 'Lesson ID must be numeric.'})
            queryset = queryset.filter(lesson_id=lesson)
        if staff(user):
            return queryset
        if approved(user):
            return queryset.filter(course__instructor=user)
        return queryset.filter(
            Q(course__instructor=user) |
            Q(course__instructor__role='admin') |
            Q(course__enrollments__learner=user, course__status='approved') |
            Q(lesson__is_preview=True, course__status='approved')
        ).distinct()

    def _course(self, resource_or_data):
        if isinstance(resource_or_data, CourseResource):
            return resource_or_data.course
        return resource_or_data.get('course')

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        require_editor(self.request.user, course)
        asset = serializer.validated_data.get('asset')
        if asset and asset.owner_id != self.request.user.id and not staff(self.request.user):
            raise PermissionDenied('That uploaded file belongs to someone else.')
        if asset and asset.course_id and asset.course_id != course.id:
            raise ValidationError({'asset': 'That uploaded file belongs to a different course.'})
        resource = serializer.save()
        if asset:
            resource.original_name = asset.original_name or resource.original_name
            resource.mime_type = asset.content_type or resource.mime_type
            try:
                resource.size_bytes = asset.file.size
            except Exception:
                pass
            resource.save(update_fields=['original_name', 'mime_type', 'size_bytes'])
        review_after_edit(self.request.user, course)

    def perform_update(self, serializer):
        require_editor(self.request.user, serializer.instance.course)
        course = serializer.validated_data.get('course', serializer.instance.course)
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_destroy(self, resource):
        course = resource.course
        require_editor(self.request.user, course)
        if resource.lesson_id and course_is_published(course) and self.request.query_params.get('confirm') != '1':
            raise ValidationError('This resource is attached to a published lesson. Confirm the deletion (?confirm=1) so learners are not left with a broken lesson.')
        resource.delete()
        review_after_edit(self.request.user, course)

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        resource = self.get_object()
        if not resource.downloadable and not owns_course(request.user, resource.course):
            raise PermissionDenied('This resource is view-only.')
        if resource.asset_id:
            return Response({'download_url': f'/api/uploads/{resource.asset_id}/content/'})
        if resource.external_url:
            return Response({'download_url': resource.external_url})
        raise ValidationError('This resource has no file attached.')


class AssignmentViewSet(viewsets.ModelViewSet):
    """Homework assignments (PDF §10)."""
    serializer_class = AssignmentSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = Assignment.objects.select_related('course', 'lesson').order_by('created_at', 'id')
        course = self.request.query_params.get('course')
        if course:
            if not course.isdigit():
                raise ValidationError({'course': 'Course ID must be numeric.'})
            queryset = queryset.filter(course_id=course)
        if staff(user):
            return queryset
        if approved(user):
            return queryset.filter(course__instructor=user)
        return queryset.filter(published_courses('course__'), course__enrollments__learner=user).distinct()

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_update(self, serializer):
        require_editor(self.request.user, serializer.instance.course)
        course = serializer.validated_data.get('course', serializer.instance.course)
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_destroy(self, assignment):
        course = assignment.course
        require_editor(self.request.user, course)
        assignment.delete()
        review_after_edit(self.request.user, course)


class AssignmentSubmissionViewSet(viewsets.ModelViewSet):
    """Assignment submissions and grading (PDF §10). History is kept — a
    resubmission is a new attempt, it never silently overwrites the old one."""
    serializer_class = AssignmentSubmissionSerializer
    permission_classes = [Verified]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        queryset = AssignmentSubmission.objects.select_related('assignment__course', 'learner').order_by('-submitted_at', '-id')
        assignment = self.request.query_params.get('assignment')
        if assignment:
            if not assignment.isdigit():
                raise ValidationError({'assignment': 'Assignment ID must be numeric.'})
            queryset = queryset.filter(assignment_id=assignment)
        if staff(user):
            return queryset
        if approved(user):
            return queryset.filter(assignment__course__instructor=user)
        return queryset.filter(learner=user)

    def perform_create(self, serializer):
        require_object_body(self.request)
        assignment = serializer.validated_data['assignment']
        course = assignment.course
        if self.request.user.role != 'learner' or not course_is_published(course) or not Enrollment.objects.filter(learner=self.request.user, course=course).exists():
            raise PermissionDenied('Enrollment is required to submit homework.')
        asset = serializer.validated_data.get('asset')
        text = str(serializer.validated_data.get('text_response', '')).strip()
        if assignment.accepted_types == 'file' and not asset:
            raise ValidationError({'asset': 'This assignment requires a file upload.'})
        if assignment.accepted_types == 'text' and not text:
            raise ValidationError({'text_response': 'This assignment requires a text response.'})
        if assignment.accepted_types == 'both' and not asset and not text:
            raise ValidationError('Upload a file or enter a text response.')
        if asset and asset.owner_id != self.request.user.id:
            raise PermissionDenied('That uploaded file belongs to someone else.')
        attempt_no = AssignmentSubmission.objects.filter(assignment=assignment, learner=self.request.user).count() + 1
        status = 'late' if assignment.due_at and timezone.now() > assignment.due_at else 'submitted'
        serializer.save(learner=self.request.user, attempt_no=attempt_no, status=status)
        record_learning_activity(self.request.user)

    @action(detail=True, methods=['post'])
    def grade(self, request, pk=None):
        submission = self.get_object()
        require_editor(request.user, submission.assignment.course)
        require_object_body(request)
        score = request.data.get('score')
        status = str(request.data.get('status', 'graded'))
        if status not in ('graded', 'needs_resubmission'):
            raise ValidationError({'status': 'Choose graded or needs_resubmission.'})
        if status == 'graded':
            if score is None:
                raise ValidationError({'score': 'A grade needs a score.'})
            field = serializers.IntegerField(min_value=0, max_value=submission.assignment.max_points)
            score = field.run_validation(score)
        submission.score = score if status == 'graded' else None
        submission.feedback = str(request.data.get('feedback', ''))[:10000]
        submission.status = status
        submission.graded_by = request.user
        submission.graded_at = timezone.now()
        submission.save(update_fields=['score', 'feedback', 'status', 'graded_by', 'graded_at'])
        return Response(AssignmentSubmissionSerializer(submission).data)


class RatingViewSet(viewsets.ModelViewSet):
    serializer_class = RatingSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        user = self.request.user
        queryset = Rating.objects.all() if staff(user) else Rating.objects.filter(course__instructor=user) if approved(user) else Rating.objects.filter(learner=user)
        course = self.request.query_params.get('course')
        if course:
            if not course.isdigit():
                raise ValidationError('Invalid course ID.')
            queryset = queryset.filter(course_id=course)
        return queryset.order_by('-created_at', '-id')

    def validate_enrollment(self, course):
        if self.request.user.role != 'learner' or not course_is_published(course) or not Enrollment.objects.filter(learner=self.request.user, course=course).exists():
            raise PermissionDenied('Enroll in an approved course before reviewing it.')

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        self.validate_enrollment(course)
        if Rating.objects.filter(learner=self.request.user, course=course).exists():
            raise ValidationError('You already reviewed this course. Edit your existing rating.')
        serializer.save(learner=self.request.user)

    def perform_update(self, serializer):
        if serializer.instance.learner_id != self.request.user.id:
            raise PermissionDenied()
        self.validate_enrollment(serializer.validated_data.get('course', serializer.instance.course))
        serializer.save()

    def perform_destroy(self, rating):
        if rating.learner_id != self.request.user.id and not staff(self.request.user):
            raise PermissionDenied()
        rating.delete()


class QuizViewSet(viewsets.ModelViewSet):
    serializer_class = QuizSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = Quiz.objects.select_related('course').prefetch_related('questions').order_by('id')
        if not staff(user):
            queryset = queryset.filter(course__instructor=user) if approved(user) else queryset.filter(published_courses('course__'), course__enrollments__learner=user).distinct()
        course = self.request.query_params.get('course')
        if course:
            if not course.isdigit():
                raise ValidationError('Invalid course ID.')
            queryset = queryset.filter(course_id=course)
        return queryset

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        require_editor(self.request.user, course)
        serializer.save(owner=self.request.user)
        review_after_edit(self.request.user, course)

    def perform_update(self, serializer):
        require_editor(self.request.user, serializer.instance.course)
        course = serializer.validated_data.get('course', serializer.instance.course)
        require_editor(self.request.user, course)
        serializer.save()
        review_after_edit(self.request.user, course)

    def perform_destroy(self, quiz):
        course = quiz.course
        require_editor(self.request.user, course)
        quiz.delete()
        review_after_edit(self.request.user, course)

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        quiz = self.get_object()
        if request.user.role != 'learner' or not course_is_published(quiz.course) or not Enrollment.objects.filter(learner=request.user, course=quiz.course).exists():
            raise PermissionDenied('Enrollment is required.')
        active_proctor = None
        if quiz.requires_monitoring:
            # Monitored exams are taken only through /exams/<id>/proctored,
            # which opens an active proctoring session before answering.
            active_proctor = ProctoredExamSession.objects.filter(
                learner=request.user, quiz=quiz, status='active'
            ).order_by('-started_at', '-id').first()
            if not active_proctor:
                raise PermissionDenied(
                    'The final exam must be taken with camera monitoring.'
                    if quiz.is_final else
                    'This exam must be taken with camera monitoring.'
                )
        require_object_body(request)
        questions = list(quiz.questions.all())
        if not questions:
            raise ValidationError('This quiz has no questions.')
        answers = validated_answers(request.data.get('answers'), questions)
        score = sum(answers.get(str(question.id)) == question.correct_answer for question in questions)
        percentage = score * 100 / len(questions)
        with transaction.atomic():
            # Serialize submissions for this learner so chance counting and
            # the automatic acceptance decision cannot race.
            User.objects.select_for_update().get(pk=request.user.pk)
            if active_proctor is not None:
                active_proctor = ProctoredExamSession.objects.select_for_update().get(pk=active_proctor.pk)
                if active_proctor.status != 'active':
                    raise PermissionDenied('This monitored session is no longer active.')
                if quiz.attempts_allowed is not None and QuizAttempt.objects.filter(learner=request.user, quiz=quiz).count() >= quiz.attempts_allowed:
                    return Response({'detail': 'No attempts remain for this quiz.'}, status=409)
                chances_used = monitored_chances_used(request.user.id, quiz_id=quiz.id)
                chance_limit = monitored_chance_limit(quiz)
                if chances_used >= chance_limit:
                    return Response({'detail': 'No monitored chances remain for this exam.'}, status=409)
                active_proctor.recompute_risk_score()
                risk_score = active_proctor.risk_score
                result_accepted = risk_score < FLAG_THRESHOLD
                chance_number = chances_used + 1
            else:
                if quiz.attempts_allowed is not None and QuizAttempt.objects.filter(learner=request.user, quiz=quiz).count() >= quiz.attempts_allowed:
                    return Response({'detail': 'No attempts remain for this quiz.'}, status=409)
                risk_score = None
                result_accepted = True
                chance_number = None
            attempt = QuizAttempt.objects.create(
                learner=request.user, quiz=quiz, score=score, total=len(questions),
                percentage=percentage,
                passed=result_accepted and percentage >= quiz.pass_percentage,
                answers=answers, result_accepted=result_accepted,
                risk_score=risk_score, chance_number=chance_number)
            if active_proctor is not None:
                # Freeze monitoring at submission: later events cannot change
                # an already-decided result.
                active_proctor.quiz_attempt = attempt
                active_proctor.ended_at = timezone.now()
                active_proctor.status = 'completed' if result_accepted else 'flagged'
                active_proctor.save(update_fields=['quiz_attempt', 'ended_at', 'status', 'risk_score'])
        if result_accepted:
            record_learning_activity(request.user)
        payload = AttemptSerializer(attempt).data
        if quiz.show_answers == 'immediate':
            payload['answer_review'] = [
                {
                    'question_id': question.id,
                    'selected': answers.get(str(question.id), ''),
                    'correct_answer': question.correct_answer,
                    'is_correct': answers.get(str(question.id)) == question.correct_answer,
                }
                for question in questions
            ]
        return Response(payload)


def validated_answers(value, questions):
    if not isinstance(value, dict):
        raise ValidationError({'answers': 'Answers must be an object keyed by question ID.'})
    allowed = {str(question['id'] if isinstance(question, dict) else question.id) for question in questions}
    if set(value) - allowed:
        raise ValidationError({'answers': 'Unknown question ID.'})
    if any(not isinstance(answer, str) or answer not in tuple('abcd') for answer in value.values()):
        raise ValidationError({'answers': 'Answer values must be a, b, c, or d.'})
    return value


class QuizAttemptViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AttemptSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        user = self.request.user
        queryset = QuizAttempt.objects.all().select_related('quiz', 'learner').order_by('-created_at', '-id')
        if staff(user):
            pass
        elif approved(user):
            queryset = queryset.filter(quiz__course__instructor=user)
        else:
            queryset = queryset.filter(learner=user)
        quiz = self.request.query_params.get('quiz')
        if quiz:
            if not quiz.isdigit():
                raise ValidationError('Invalid quiz ID.')
            queryset = queryset.filter(quiz_id=quiz)
        course = self.request.query_params.get('course')
        if course:
            if not course.isdigit():
                raise ValidationError('Invalid course ID.')
            queryset = queryset.filter(quiz__course_id=course)
        return queryset


class RunnerUnavailable(Exception):
    pass


class RunnerRateLimited(RunnerUnavailable):
    """Judge0 / RapidAPI answered 429: the daily quota is used up."""
    pass


class RunnerUnauthorized(RunnerUnavailable):
    """Judge0 / RapidAPI rejected the API key (401/403)."""
    pass


LANGUAGES = {'python': 71, 'javascript': 63, 'java': 62, 'cpp': 54, 'c++': 54, 'c': 50, 'go': 60, 'rust': 73}
ALLOWED_LANGUAGE_IDS = {50, 54, 60, 62, 63, 71, 73, 74, 78}


def validate_program(data, default_language=None):
    code = data.get('code', '')
    if not isinstance(code, str) or not code.strip() or len(code) > 100000:
        raise ValidationError({'code': 'Provide nonempty source code up to 100,000 characters.'})
    raw = data.get('language_id', data.get('language', default_language))
    raw = LANGUAGES.get(str(raw).lower(), raw)
    try:
        language = int(raw)
    except (TypeError, ValueError):
        raise ValidationError({'language_id': 'Unsupported execution language.'})
    if language not in ALLOWED_LANGUAGE_IDS:
        raise ValidationError({'language_id': 'Unsupported execution language.'})
    return code, language


def normalized_output(value):
    return str(value or '').replace('\r\n', '\n').rstrip()


def execute_program(code, language, stdin, expected):
    base = settings.JUDGE0_URL or settings.CODING_RUNNER_URL
    if not base:
        raise RunnerUnavailable()
    is_rapidapi = bool(getattr(settings, 'JUDGE0_API_HOST', ''))
    # RapidAPI runs cgroup v1 RSS limits (128 MB); self-hosted Judge0 on
    # cgroups v2 uses RLIMIT_AS virtual address space (configured in judge0.conf)
    # where V8/JVM/Go reserve >512 MB virtual memory.
    memory_limit = 128000 if is_rapidapi else 6291456
    payload = {'source_code': code, 'language_id': language, 'stdin': stdin, 'expected_output': expected, 'cpu_time_limit': 2, 'wall_time_limit': 5, 'memory_limit': memory_limit, 'max_file_size': 4096, 'enable_network': False}
    headers = {'Content-Type': 'application/json', 'Accept': 'application/json'}
    if is_rapidapi:
        # RapidAPI mode (e.g. https://judge0-ce.p.rapidapi.com): the key goes in
        # X-RapidAPI-Key and the host in X-RapidAPI-Host. A self-hosted Judge0
        # instead takes the key in X-Auth-Token (see below).
        if settings.JUDGE0_API_KEY:
            headers['X-RapidAPI-Key'] = settings.JUDGE0_API_KEY
        headers['X-RapidAPI-Host'] = settings.JUDGE0_API_HOST
    elif settings.JUDGE0_API_KEY:
        headers[settings.JUDGE0_AUTH_HEADER] = settings.JUDGE0_API_KEY
    request = urllib.request.Request(base.rstrip('/') + '/submissions?base64_encoded=false&wait=true', data=json.dumps(payload).encode(), headers=headers)
    try:
        response = urllib.request.urlopen(request, timeout=15)
        raw = response.read(1048577)
        if len(raw) > 1048576:
            raise RunnerUnavailable()
        result = json.loads(raw)
        state = result.get('status')
        if not isinstance(state, dict) or state.get('id') in (1, 2) or not isinstance(state.get('id'), int):
            raise RunnerUnavailable()
        stdout = result.get('stdout') or ''
        if not isinstance(stdout, str):
            raise RunnerUnavailable()
        passed = state.get('id') == 3 and normalized_output(stdout) == normalized_output(expected)
        return {'passed': passed, 'status': str(state.get('description', 'Execution completed'))[:200], 'output': stdout[:20000], 'stderr': str(result.get('stderr') or result.get('compile_output') or '')[:20000]}
    except urllib.error.HTTPError as err:
        # HTTPError is a URLError subclass, so it needs its own clause first.
        if err.code == 429:
            raise RunnerRateLimited()
        if err.code in (401, 403):
            raise RunnerUnauthorized()
        raise RunnerUnavailable()
    except (ValueError, TypeError, AttributeError, OSError, urllib.error.URLError):
        raise RunnerUnavailable()


class ProblemViewSet(viewsets.ModelViewSet):
    serializer_class = ProblemSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [EditorOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        user = self.request.user
        queryset = Problem.objects.all().order_by('id')
        course_id = self.request.query_params.get('course')
        if course_id:
            queryset = queryset.filter(course_id=course_id)
        return queryset.filter(owner=user) if approved(user) else queryset

    def perform_create(self, serializer):
        if not (staff(self.request.user) or approved(self.request.user)):
            raise PermissionDenied()
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        if not staff(self.request.user) and not (approved(self.request.user) and serializer.instance.owner_id == self.request.user.id):
            raise PermissionDenied()
        serializer.save()

    def perform_destroy(self, problem):
        if not staff(self.request.user) and not (approved(self.request.user) and problem.owner_id == self.request.user.id):
            raise PermissionDenied()
        problem.delete()

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        problem = self.get_object()
        if request.user.role != 'learner':
            raise PermissionDenied('Learner submissions only.')
        require_object_body(request)
        if not settings.JUDGE0_URL and not settings.CODING_RUNNER_URL:
            return Response({'detail': 'The isolated code runner is not configured.'}, status=503)
        if throttle_action(request, f'problem-run-{request.user.id}', 30):
            return Response({'detail': 'Too many code submissions. Try later.'}, status=429)
        code, language = validate_program(request.data)
        if not problem.test_cases:
            raise ValidationError('This problem has no grading test cases. Contact the instructor.')
        submission = Submission.objects.create(problem=problem, learner=request.user, code=code, language=str(language))
        passed_count, started = 0, time.monotonic()
        try:
            for test in problem.test_cases:
                if time.monotonic() - started > 25:
                    raise RunnerUnavailable()
                result = execute_program(code, language, test.get('input', ''), test.get('output', test.get('expected_output', '')))
                if not result['passed']:
                    break
                passed_count += 1
        except RunnerRateLimited:
            submission.status = 'runner_error'
            submission.result = 'Daily Judge0 limit reached. Try again tomorrow.'
            submission.save(update_fields=['status', 'result'])
            return Response({'detail': submission.result, 'id': submission.id}, status=429)
        except RunnerUnauthorized:
            submission.status = 'runner_error'
            submission.result = 'The code runner rejected the API key. Ask an administrator to check the Judge0 setup.'
            submission.save(update_fields=['status', 'result'])
            return Response({'detail': submission.result, 'id': submission.id}, status=503)
        except (RunnerUnavailable, KeyError, TypeError):
            submission.status = 'runner_error'
            submission.result = 'The execution service did not complete grading.'
            submission.save(update_fields=['status', 'result'])
            return Response({'detail': submission.result, 'id': submission.id}, status=503)
        accepted = passed_count == len(problem.test_cases)
        submission.status = 'accepted' if accepted else 'failed'
        submission.result = json.dumps({'passed_tests': passed_count, 'total_tests': len(problem.test_cases)})
        submission.save(update_fields=['status', 'result'])
        if accepted:
            with transaction.atomic():
                user = User.objects.select_for_update().get(pk=request.user.pk)
                _, first_completion = ProblemCompletion.objects.get_or_create(learner=user, problem=problem)
                if first_completion:
                    User.objects.filter(pk=user.pk).update(points=F('points') + 10)
            record_learning_activity(request.user)
        return Response(SubmissionSerializer(submission).data)


class SubmissionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SubmissionSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        return Submission.objects.filter(learner=self.request.user).select_related('problem').order_by('-created_at', '-id')


class ContestViewSet(viewsets.ModelViewSet):
    serializer_class = ContestSerializer
    permission_classes = [Verified]

    def get_permissions(self):
        return [StaffOnly()] if self.action in ('create', 'update', 'partial_update', 'destroy') else [Verified()]

    def get_queryset(self):
        # Ended contests must remain addressable for history and rankings.
        return Contest.objects.all().order_by('-starts_at', '-id')

    def perform_create(self, serializer):
        if not staff(self.request.user):
            raise PermissionDenied('Administrators manage contests.')
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        if not staff(self.request.user):
            raise PermissionDenied()
        result_fields = {'result_published', 'result_announcement', 'result_url'}
        changed_fields = {field for field, value in serializer.validated_data.items() if getattr(serializer.instance, field) != value}
        if changed_fields - result_fields and (ContestAttempt.objects.filter(contest=serializer.instance).exists() or HackathonSubmission.objects.filter(contest=serializer.instance).exists()):
            raise ValidationError('A contest or hackathon with submissions cannot be changed except for result publication. Create a new one instead.')
        instance = serializer.instance
        publishing = serializer.validated_data.get('result_published', instance.result_published)
        if instance.event_type == 'hackathon' and publishing and not instance.judge_result_submitted_at:
            raise ValidationError('A judge must submit the judged hackathon result to admin before admin can publish it.')
        save_kwargs = {}
        if publishing and not instance.result_published:
            save_kwargs = {'result_published_by': self.request.user, 'result_published_at': timezone.now()}
            announcement = serializer.validated_data.get('result_announcement', instance.result_announcement)
            if instance.event_type == 'hackathon' and not announcement:
                save_kwargs['result_announcement'] = instance.judge_result_announcement
        elif not publishing and instance.result_published:
            save_kwargs = {'result_published_by': None, 'result_published_at': None}
        serializer.save(**save_kwargs)

    def perform_destroy(self, contest):
        if not staff(self.request.user):
            raise PermissionDenied()
        contest.delete()

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        contest = self.get_object()
        if contest.event_type != 'contest':
            raise ValidationError('Hackathons use project submissions, not contest answers.')
        if request.user.role != 'learner':
            raise PermissionDenied('Learner participation only.')
        require_object_body(request)
        now = timezone.now()
        if not contest.starts_at <= now < contest.ends_at:
            raise ValidationError('The contest is not active.')
        if not contest.questions:
            raise ValidationError('The contest has no questions.')
        answers = validated_answers(request.data.get('answers'), contest.questions)
        active_proctor = ProctoredExamSession.objects.filter(
            learner=request.user, contest=contest, status='active'
        ).order_by('-started_at', '-id').first()
        if not active_proctor:
            raise PermissionDenied('The contest must be taken with camera monitoring.')
        score = sum(answers.get(str(question['id'])) == question['correct_answer'] for question in contest.questions)
        with transaction.atomic():
            User.objects.select_for_update().get(pk=request.user.pk)
            Contest.objects.select_for_update().get(pk=contest.pk)
            active_proctor = ProctoredExamSession.objects.select_for_update().get(pk=active_proctor.pk)
            if active_proctor.status != 'active':
                raise PermissionDenied('This monitored session is no longer active.')
            if ContestAttempt.objects.filter(
                    contest=contest, learner=request.user, result_accepted=True).exists():
                return Response({'detail': 'This contest has already been submitted.'}, status=409)
            chances_used = monitored_chances_used(request.user.id, contest_id=contest.id)
            if chances_used >= monitored_chance_limit():
                return Response({'detail': 'No monitored chances remain for this contest.'}, status=409)
            active_proctor.recompute_risk_score()
            risk_score = active_proctor.risk_score
            result_accepted = risk_score < FLAG_THRESHOLD
            attempt = ContestAttempt.objects.create(
                contest=contest, learner=request.user, score=score,
                total=len(contest.questions),
                percentage=score*100/len(contest.questions), answers=answers,
                result_accepted=result_accepted, risk_score=risk_score,
                chance_number=chances_used + 1)
            active_proctor.contest_attempt = attempt
            active_proctor.ended_at = timezone.now()
            active_proctor.status = 'completed' if result_accepted else 'flagged'
            active_proctor.save(update_fields=['contest_attempt', 'ended_at', 'status', 'risk_score'])
            if result_accepted:
                User.objects.filter(pk=request.user.pk).update(points=F('points') + score)
        if result_accepted:
            record_learning_activity(request.user)
        return Response(ContestAttemptSerializer(attempt).data)

    @action(detail=True, methods=['get', 'post'], url_path='hackathon-submissions')
    def hackathon_submissions(self, request, pk=None):
        contest = self.get_object()
        if contest.event_type != 'hackathon':
            raise ValidationError('Project submissions are only available for hackathons.')
        if request.method == 'GET':
            if staff(request.user) or judge(request.user):
                rows = HackathonSubmission.objects.filter(contest=contest).select_related('contest', 'learner')
            elif request.user.role == 'learner':
                rows = HackathonSubmission.objects.filter(contest=contest, learner=request.user).select_related('contest', 'learner')
            else:
                raise PermissionDenied('Only administrators, judges, and the submitting learner can view hackathon submissions.')
            return Response(HackathonSubmissionSerializer(rows, many=True).data)
        if request.user.role != 'learner':
            raise PermissionDenied('Learner participation only.')
        require_object_body(request)
        now = timezone.now()
        if not contest.starts_at <= now < contest.ends_at:
            raise ValidationError('The hackathon is not active.')
        existing = HackathonSubmission.objects.filter(contest=contest, learner=request.user).first()
        serializer = HackathonSubmissionSerializer(existing, data=request.data, partial=bool(existing))
        serializer.is_valid(raise_exception=True)
        submission = serializer.save(contest=contest, learner=request.user, status='submitted')
        record_learning_activity(request.user)
        return Response(HackathonSubmissionSerializer(submission).data, status=200 if existing else 201)

    @action(detail=True, methods=['post'], url_path='judge-submission')
    def judge_submission(self, request, pk=None):
        contest = self.get_object()
        if contest.event_type != 'hackathon':
            raise ValidationError('Only hackathon submissions can be judged here.')
        if not judge(request.user):
            raise PermissionDenied('Only a judge can judge hackathon submissions.')
        require_object_body(request)
        if contest.result_published:
            raise ValidationError('The result is already published and judging is locked.')
        if timezone.now() < contest.ends_at:
            raise ValidationError('Hackathon judging opens after submissions close.')
        submission_id = request.data.get('submission')
        if type(submission_id) is not int:
            raise ValidationError({'submission': 'Choose a hackathon submission to judge.'})
        submission = get_object_or_404(HackathonSubmission, id=submission_id, contest=contest)
        score = request.data.get('score')
        rank = request.data.get('rank')
        feedback = str(request.data.get('feedback', '')).strip()
        if type(score) is not int or not 0 <= score <= 100:
            raise ValidationError({'score': 'Score must be a whole number from 0 to 100.'})
        if type(rank) is not int or rank < 1:
            raise ValidationError({'rank': 'Rank must be a positive whole number.'})
        if len(feedback) > 5000:
            raise ValidationError({'feedback': 'Feedback is too long.'})
        if HackathonSubmission.objects.filter(contest=contest, judge_rank=rank).exclude(id=submission.id).exists():
            raise ValidationError({'rank': 'Another submission already has this rank.'})
        submission.judge_score = score
        submission.judge_feedback = feedback
        submission.judge_rank = rank
        submission.judged_by = request.user
        submission.judged_at = timezone.now()
        submission.save(update_fields=['judge_score', 'judge_feedback', 'judge_rank', 'judged_by', 'judged_at', 'updated_at'])
        if contest.judge_result_submitted_at:
            # Any later judging change must be sent to admin again.
            contest.judge_result_submitted_by = None
            contest.judge_result_submitted_at = None
            contest.save(update_fields=['judge_result_submitted_by', 'judge_result_submitted_at'])
        return Response(HackathonSubmissionSerializer(submission, context=self.get_serializer_context()).data)

    @action(detail=True, methods=['post'], url_path='submit-judged-result')
    def submit_judged_result(self, request, pk=None):
        contest = self.get_object()
        if contest.event_type != 'hackathon':
            raise ValidationError('Only hackathons use judge-submitted results.')
        if not judge(request.user):
            raise PermissionDenied('Only a judge can submit the judged hackathon result to admin.')
        require_object_body(request)
        if contest.result_published:
            raise ValidationError('The result is already published.')
        if timezone.now() < contest.ends_at:
            raise ValidationError('Hackathon judging opens after submissions close.')
        rows = list(HackathonSubmission.objects.filter(contest=contest).select_related('learner').order_by('judge_rank', '-judge_score', 'id'))
        if not rows:
            raise ValidationError('There are no hackathon submissions to judge.')
        if any(row.judge_score is None or row.judge_rank is None for row in rows):
            raise ValidationError('Score and rank every hackathon submission before sending the result to admin.')
        ranks = [row.judge_rank for row in rows]
        if len(set(ranks)) != len(ranks):
            raise ValidationError('Every hackathon submission needs a unique rank.')
        announcement = str(request.data.get('announcement', '')).strip()
        if len(announcement) > 10000:
            raise ValidationError({'announcement': 'Result announcement is too long.'})
        if not announcement:
            announcement = '\n'.join(
                f"{row.judge_rank}. {row.learner.full_name} — {row.project_title} ({row.judge_score}/100)"
                for row in rows
            )
        contest.judge_result_announcement = announcement
        contest.judge_result_submitted_by = request.user
        contest.judge_result_submitted_at = timezone.now()
        contest.result_published = False
        contest.save(update_fields=['judge_result_announcement', 'judge_result_submitted_by', 'judge_result_submitted_at', 'result_published'])
        return Response(ContestSerializer(contest, context=self.get_serializer_context()).data)

    @action(detail=True, methods=['get'], url_path='judged-result')
    def judged_result(self, request, pk=None):
        contest = self.get_object()
        if contest.event_type != 'hackathon':
            raise ValidationError('Only hackathons use judge-submitted results.')
        if not (staff(request.user) or judge(request.user)):
            raise PermissionDenied('Only administrators and judges can view the judged result before publication.')
        rows = HackathonSubmission.objects.filter(contest=contest).select_related('contest', 'learner').order_by('judge_rank', '-judge_score', 'id')
        return Response({
            'contest': ContestSerializer(contest, context=self.get_serializer_context()).data,
            'submissions': HackathonSubmissionSerializer(rows, many=True, context=self.get_serializer_context()).data,
            'submitted_to_admin': bool(contest.judge_result_submitted_at),
            'published': contest.result_published,
        })

    @action(detail=True, methods=['get'])
    def leaderboard(self, request, pk=None):
        contest = self.get_object()
        if contest.event_type != 'contest':
            raise ValidationError('Hackathons do not use the automatic contest leaderboard.')
        rows = ContestAttempt.objects.filter(contest=contest, learner__is_active=True, result_accepted=True).select_related('learner').order_by('-score', 'created_at', 'id')
        prizes = {prize['position']: prize['prize_label'] for prize in contest.prizes}
        return Response([{'rank': rank, 'learner': attempt.learner.full_name, 'score': attempt.score, 'percentage': attempt.percentage, 'prize_label': prizes.get(rank, '') if timezone.now() >= contest.ends_at else ''} for rank, attempt in enumerate(rows, 1)])


class ContestAttemptViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ContestAttemptSerializer
    permission_classes = [Verified]

    def get_queryset(self):
        return ContestAttempt.objects.filter(learner=self.request.user).select_related('contest').order_by('-created_at', '-id')


class IssueViewSet(viewsets.ModelViewSet):
    permission_classes = [Verified]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_serializer_class(self):
        return StaffTicketSerializer if staff(self.request.user) and self.action in ('update', 'partial_update') else TicketSerializer

    def get_queryset(self):
        queryset = SupportTicket.objects.all() if staff(self.request.user) else SupportTicket.objects.filter(user=self.request.user)
        return queryset.select_related('user').order_by('-created_at', '-id')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        if not staff(self.request.user):
            raise PermissionDenied('Only administrators can respond to a report.')
        serializer.save()


class StaffUserViewSet(viewsets.ModelViewSet):
    serializer_class = StaffUserSerializer
    permission_classes = [StaffOnly]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_serializer_class(self):
        return JudgeAccountSerializer if self.action == 'create' else StaffUserSerializer

    def get_queryset(self):
        return User.objects.all().order_by('-created_at', '-id') if staff(self.request.user) else User.objects.none()

    def perform_create(self, serializer):
        if not staff(self.request.user):
            raise PermissionDenied('Only an administrator can create a judge account.')
        serializer.save()

    def perform_update(self, serializer):
        if not staff(self.request.user):
            raise PermissionDenied()
        forbidden = {'role', 'is_staff', 'is_superuser', 'password', 'is_verified', 'email', 'points'}
        if forbidden.intersection(self.request.data):
            raise ValidationError('This endpoint cannot change credentials or privileges.')
        if serializer.instance.pk == self.request.user.pk and serializer.validated_data.get('is_active') is False:
            raise ValidationError('You cannot block your own administrative account.')
        serializer.save()


class StaffCourseViewSet(CourseViewSet):
    """Admin oversight only: judges approve/reject/request changes."""
    def get_permissions(self):
        return [StaffOnly()]

    def get_queryset(self):
        return Course.objects.select_related('instructor').order_by('-created_at', '-id') if staff(self.request.user) else Course.objects.none()

    def get_serializer_class(self):
        return CourseDetailSerializer if self.action == 'retrieve' else StaffCourseSerializer

    def perform_update(self, serializer):
        if not staff(self.request.user):
            raise PermissionDenied()
        if 'status' in self.request.data and self.request.data.get('status') != serializer.instance.status:
            raise PermissionDenied('Only a judge can change a course review status.')
        if any(field in self.request.data for field in ('approved_by', 'approved_by_name', 'approved_by_tag', 'approved_at')):
            raise PermissionDenied('The approved-by judge tag is recorded by judge approval only.')
        serializer.save()


class JudgeCourseViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CourseSerializer
    permission_classes = [IsJudge]

    def get_queryset(self):
        return Course.objects.select_related('instructor').order_by('-created_at', '-id')

    def get_serializer_class(self):
        return CourseDetailSerializer if self.action == 'retrieve' else CourseSerializer


class StaffIssueViewSet(IssueViewSet):
    permission_classes = [StaffOnly]

    def get_queryset(self):
        return SupportTicket.objects.select_related('user').order_by('-created_at', '-id') if staff(self.request.user) else SupportTicket.objects.none()


class DashboardView(APIView):
    permission_classes = [Verified]

    def get(self, request):
        user = request.user
        if staff(user):
            return Response({'users': User.objects.count(), 'courses': Course.objects.count(), 'pending_courses': Course.objects.filter(status='pending').count(), 'issues': SupportTicket.objects.filter(status='open').count()})
        if judge(user):
            return Response({'pending_courses': Course.objects.filter(status='pending').count(), 'courses_reviewed': CourseReview.objects.filter(reviewer=user, decision__in=('approved', 'rejected', 'changes_requested')).count(), 'hackathons_awaiting_judging': Contest.objects.filter(event_type='hackathon', ends_at__lte=timezone.now(), result_published=False, judge_result_submitted_at__isnull=True).count(), 'hackathon_results_submitted': Contest.objects.filter(judge_result_submitted_by=user).count()})
        if approved(user):
            courses = Course.objects.filter(instructor=user)
            enrollments = Enrollment.objects.filter(course__instructor=user)
            ratings = Rating.objects.filter(course__instructor=user)
            enrollment_count = enrollments.count()
            completed_count = enrollments.filter(completed_at__isnull=False).count()
            progressed = enrollments.filter(completed_at__isnull=True).annotate(
                has_progress=Exists(LessonProgress.objects.filter(
                    enrollment=OuterRef('pk'),
                ).filter(Q(progress__gt=0) | Q(completed_at__isnull=False)))
            )
            in_progress_count = progressed.filter(has_progress=True).count()

            now = timezone.localtime(timezone.now())
            trend = []
            for offset in range(5, -1, -1):
                month_index = now.year * 12 + now.month - 1 - offset
                year, month = divmod(month_index, 12)
                month += 1
                trend.append({
                    'month': f'{year:04d}-{month:02d}',
                    'enrollments': enrollments.filter(
                        enrolled_at__year=year, enrolled_at__month=month,
                    ).count(),
                })

            enrollment_by_course = {
                row['course_id']: row for row in enrollments.values('course_id').annotate(
                    total=Count('id'),
                    completed=Count('id', filter=Q(completed_at__isnull=False)),
                )
            }
            rating_by_course = {
                row['course_id']: row for row in ratings.values('course_id').annotate(
                    average=Avg('rating'), total=Count('id'),
                )
            }
            course_performance = []
            for course in courses:
                enrollment = enrollment_by_course.get(course.id, {})
                rating = rating_by_course.get(course.id, {})
                total = enrollment.get('total', 0)
                completed = enrollment.get('completed', 0)
                course_performance.append({
                    'id': course.id,
                    'title': course.title,
                    'enrollments': total,
                    'completed': completed,
                    'completion_rate': round(completed * 100 / total, 1) if total else 0,
                    'average_rating': round(rating['average'], 2) if rating.get('average') is not None else None,
                    'reviews': rating.get('total', 0),
                })
            course_performance.sort(
                key=lambda item: (-item['enrollments'], item['title'].lower(), item['id'])
            )

            activity = []
            for enrollment in enrollments.select_related('learner', 'course').order_by('-enrolled_at', '-id')[:6]:
                activity.append({
                    'type': 'enrollment',
                    'learner_name': enrollment.learner.full_name,
                    'course_title': enrollment.course.title,
                    'detail': 'enrolled in',
                    'created_at': enrollment.enrolled_at,
                })
            for rating in ratings.select_related('learner', 'course').order_by('-created_at', '-id')[:6]:
                activity.append({
                    'type': 'rating',
                    'learner_name': rating.learner.full_name,
                    'course_title': rating.course.title,
                    'detail': f'rated {rating.rating}/5',
                    'created_at': rating.created_at,
                })
            quiz_attempts = QuizAttempt.objects.filter(
                quiz__course__instructor=user, result_accepted=True,
            ).select_related('learner', 'quiz', 'quiz__course').order_by('-created_at', '-id')[:6]
            for attempt in quiz_attempts:
                activity.append({
                    'type': 'quiz',
                    'learner_name': attempt.learner.full_name,
                    'course_title': attempt.quiz.course.title,
                    'detail': f'submitted “{attempt.quiz.title}” ({attempt.percentage}%)',
                    'created_at': attempt.created_at,
                })
            activity.sort(key=lambda item: item['created_at'], reverse=True)

            wallet = Wallet.objects.filter(user=user).first()
            average_rating = ratings.aggregate(value=Avg('rating'))['value']
            return Response({
                'courses': courses.count(),
                'students': enrollments.values('learner').distinct().count(),
                'lessons': Lesson.objects.filter(unit__course__instructor=user).count(),
                'reviews': ratings.count(),
                'enrollments': enrollment_count,
                'completed_enrollments': completed_count,
                'completion_rate': round(completed_count * 100 / enrollment_count, 1) if enrollment_count else 0,
                'average_rating': round(average_rating, 2) if average_rating is not None else None,
                'wallet_balance': str(wallet.balance) if wallet else '0.00',
                'enrollment_trend': trend,
                'learner_progress': {
                    'completed': completed_count,
                    'in_progress': in_progress_count,
                    'not_started': enrollment_count - completed_count - in_progress_count,
                },
                'course_performance': course_performance[:6],
                'recent_activity': activity[:6],
            })
        return Response({'enrollments': Enrollment.objects.filter(learner=user).count(), 'certificates': Certificate.objects.filter(learner=user).count(), 'points': user.points, 'streak': user.current_streak})


class StaffDashboardView(DashboardView):
    permission_classes = [StaffOnly]

    def get(self, request):
        return Response({'users': User.objects.count(), 'courses': Course.objects.count(), 'pending_courses': Course.objects.filter(status='pending').count(), 'issues': SupportTicket.objects.filter(status='open').count()})


class LeaderboardView(APIView):
    permission_classes = [Verified]

    def get(self, request):
        return Response([{'id': user.id, 'full_name': user.full_name, 'points': user.points, 'streak': user.current_streak} for user in User.objects.filter(is_active=True, role='learner').order_by('-points', '-current_streak', 'id')[:100]])


class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
                cursor.fetchone()
        except Exception:
            return Response({'status': 'unavailable'}, status=503)
        return Response({'status': 'ok', 'database': 'ok'})
