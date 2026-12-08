import uuid
from decimal import Decimal
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import models
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager
from django.utils import timezone

class UserManager(BaseUserManager):
    def create_user(self,email,password=None,**extra):
        if not email: raise ValueError('email required')
        user=self.model(email=self.normalize_email(email).lower().strip(),**extra)
        if password: user.set_password(password)
        user.save(using=self._db); return user
    def create_superuser(self,email,password,**extra):
        extra.update(role='admin',is_staff=True,is_superuser=True,is_verified=True,instructor_approved=True)
        return self.create_user(email,password,**extra)

class User(AbstractBaseUser,PermissionsMixin):
    ROLE_CHOICES=(('learner','Learner'),('instructor','Instructor'),('judge','Judge'),('admin','Admin'))
    email=models.EmailField(unique=True); full_name=models.CharField(max_length=150); role=models.CharField(max_length=20,choices=ROLE_CHOICES,default='learner')
    title=models.CharField(max_length=150,blank=True)
    bio=models.TextField(blank=True); expertise=models.CharField(max_length=255,blank=True); profile_pic=models.URLField(blank=True)
    is_verified=models.BooleanField(default=False); instructor_approved=models.BooleanField(default=False); is_active=models.BooleanField(default=True); is_staff=models.BooleanField(default=False); is_demo_account=models.BooleanField(default=False)
    current_streak=models.PositiveIntegerField(default=0); points=models.PositiveIntegerField(default=0); verification_token=models.UUIDField(default=uuid.uuid4,editable=False)
    created_at=models.DateTimeField(auto_now_add=True)
    objects=UserManager(); USERNAME_FIELD='email'; REQUIRED_FIELDS=[]
    def save(self,*a,**k): self.email=self.email.strip().lower(); super().save(*a,**k)

class LoginAttempt(models.Model):
    email=models.EmailField(); ip=models.GenericIPAddressField(); failures=models.PositiveIntegerField(default=0); locked_until=models.DateTimeField(null=True,blank=True); updated_at=models.DateTimeField(auto_now=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['email','ip'],name='unique_login_attempt')]
class EmailToken(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE); token=models.UUIDField(default=uuid.uuid4,unique=True); kind=models.CharField(max_length=20); expires_at=models.DateTimeField(); used_at=models.DateTimeField(null=True,blank=True)
class Category(models.Model):
    """Admin-managed course category.

    Course.category stays a plain CharField holding the category *name* —
    it is not a foreign key, so existing courses keep working unchanged.
    The instructor create flow loads these rows into its category dropdown;
    an admin adds new ones here (Django admin and /admin/categories).
    The six seeded names are the categories already used across the
    platform (see migration 0016).
    """
    name = models.CharField(max_length=100, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'categories'

    def __str__(self):
        return self.name


class Course(models.Model):
    STATUS=(('draft','Draft'),('pending','Pending'),('approved','Approved'),('rejected','Rejected'))
    LEVEL_CHOICES=(('beginner','Beginner'),('intermediate','Intermediate'),('advanced','Advanced'))
    title=models.CharField(max_length=200); subtitle=models.CharField(max_length=300,blank=True); description=models.TextField(); category=models.CharField(max_length=100,blank=True); subcategory=models.CharField(max_length=100,blank=True); level=models.CharField(max_length=50,blank=True,choices=LEVEL_CHOICES); language=models.CharField(max_length=20,default='en'); thumbnail=models.URLField(blank=True); promo_video_url=models.URLField(blank=True); promo_provider_video_id=models.CharField(max_length=20,blank=True)
    # Wizard step B (PDF §4): measurable outcomes, audience and prerequisites.
    outcomes=models.JSONField(default=list,blank=True); target_audience=models.TextField(blank=True); prerequisites=models.TextField(blank=True)
    # Wizard step G (PDF §4): pricing and enrollment. A free course has price 0.
    price=models.DecimalField(max_digits=10,decimal_places=2,default=Decimal('0.00')); is_free=models.BooleanField(default=True); enrollment_open=models.BooleanField(default=True); access_duration_days=models.PositiveIntegerField(null=True,blank=True)
    # PDF §7/§17: video completion threshold (percent watched) for required lessons.
    completion_threshold=models.PositiveSmallIntegerField(default=90)
    instructor=models.ForeignKey(User,on_delete=models.CASCADE,related_name='courses'); status=models.CharField(max_length=20,choices=STATUS,default='draft'); approved_by=models.ForeignKey(User,on_delete=models.SET_NULL,null=True,blank=True,related_name='approved_courses'); approved_at=models.DateTimeField(null=True,blank=True); created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
class Unit(models.Model):
    course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='units'); title=models.CharField(max_length=200); position=models.PositiveIntegerField(default=0)
    class Meta: ordering=['position','id']
class Lesson(models.Model):
    LESSON_TYPES=(('video','Video'),('document','Document'),('coding','Coding'))
    unit=models.ForeignKey(Unit,on_delete=models.CASCADE,related_name='lessons'); title=models.CharField(max_length=200); description=models.TextField(blank=True); content=models.TextField(blank=True); video_url=models.URLField(blank=True)
    # Provider-neutral video record (PDF §6): provider + provider_video_id, not a raw URL.
    # 'youtube' is the initial provider; other HTTPS hosts are stored as 'external'.
    provider=models.CharField(max_length=20,default='youtube'); provider_video_id=models.CharField(max_length=20,blank=True)
    document_url=models.URLField(blank=True); lesson_type=models.CharField(max_length=20,default='document',choices=LESSON_TYPES); coding_language=models.CharField(max_length=50,blank=True); coding_boilerplate=models.TextField(blank=True); coding_expected_output=models.TextField(blank=True); position=models.PositiveIntegerField(default=0)
    duration_seconds=models.PositiveIntegerField(null=True,blank=True); is_preview=models.BooleanField(default=False); is_required=models.BooleanField(default=True)
    class Meta: ordering=['position','id']
class Enrollment(models.Model):
    learner=models.ForeignKey(User,on_delete=models.CASCADE,related_name='enrollments'); course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='enrollments'); enrolled_at=models.DateTimeField(auto_now_add=True); completed_at=models.DateTimeField(null=True,blank=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['learner','course'],name='unique_enrollment')]
class LessonProgress(models.Model):
    enrollment=models.ForeignKey(Enrollment,on_delete=models.CASCADE,related_name='progress'); lesson=models.ForeignKey(Lesson,on_delete=models.CASCADE); progress=models.PositiveSmallIntegerField(default=0); completed_at=models.DateTimeField(null=True,blank=True)
    # PDF §7: actual playback progress, not just "opened the lesson".
    watched_seconds=models.PositiveIntegerField(default=0); duration_seconds=models.PositiveIntegerField(null=True,blank=True); watch_percentage=models.PositiveSmallIntegerField(default=0); resume_position_seconds=models.PositiveIntegerField(default=0); updated_at=models.DateTimeField(auto_now=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['enrollment','lesson'],name='unique_lesson_progress')]
class Certificate(models.Model):
    learner=models.ForeignKey(User,on_delete=models.CASCADE,related_name='certificates'); course=models.ForeignKey(Course,on_delete=models.CASCADE); issued_at=models.DateTimeField(auto_now_add=True); certificate_no=models.UUIDField(default=uuid.uuid4,unique=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['learner','course'],name='unique_certificate')]
class FocusSession(models.Model):
    """Deep Focus session: a learner watches course videos without
    switching tabs for 30 or 60 minutes. Completing the benchmark
    earns a badge (30- or 60-minute); switching tabs, minimizing or
    closing ends the session with no badge. No points are involved."""
    TARGETS=((30,'30 minutes'),(60,'60 minutes')); STATUSES=(('active','Active'),('completed','Completed'),('interrupted','Interrupted'))
    learner=models.ForeignKey(User,on_delete=models.CASCADE,related_name='focus_sessions'); target_minutes=models.PositiveSmallIntegerField(choices=TARGETS); started_at=models.DateTimeField(auto_now_add=True); ended_at=models.DateTimeField(null=True,blank=True); focused_seconds=models.PositiveIntegerField(default=0); status=models.CharField(max_length=20,choices=STATUSES,default='active')
    class Meta: ordering=['-started_at','-id']
class Quiz(models.Model):
    course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='quizzes'); unit=models.ForeignKey(Unit,on_delete=models.SET_NULL,null=True,blank=True,related_name='quizzes'); lesson=models.ForeignKey(Lesson,on_delete=models.SET_NULL,null=True,blank=True,related_name='quizzes'); title=models.CharField(max_length=200); owner=models.ForeignKey(User,on_delete=models.CASCADE); pass_percentage=models.PositiveSmallIntegerField(default=70)
    time_limit_minutes=models.PositiveIntegerField(null=True,blank=True); attempts_allowed=models.PositiveIntegerField(null=True,blank=True); shuffle_questions=models.BooleanField(default=False); shuffle_options=models.BooleanField(default=False); show_answers=models.CharField(max_length=20,default='after_review',choices=(('immediate','Immediately'),('after_review','After review'),('never','Never')))
    # Final exam: at most one per course. It sits after all lessons, gates the
    # certificate, and defaults to camera/AI exam monitoring unless explicitly
    # turned off via monitor_exam=False. Regular quizzes can also opt in with
    # monitor_exam=True.
    is_final=models.BooleanField(default=False)
    monitor_exam=models.BooleanField(null=True,blank=True)
    require_fullscreen=models.BooleanField(default=False)

    @property
    def requires_monitoring(self):
        return bool(self.is_final if self.monitor_exam is None else self.monitor_exam)

    def clean(self):
        # One final exam per course. No conditional UniqueConstraint here:
        # MySQL does not support partial unique indexes, so a conditioned
        # constraint would silently become a plain unique on course and
        # forbid regular quizzes. The API enforces the same rule in
        # QuizSerializer.validate(); clean() covers admin/forms.
        super().clean()
        if self.unit_id and self.course_id and self.unit.course_id != self.course_id:
            raise DjangoValidationError({'unit': 'The unit must belong to this quiz\'s course.'})
        if self.lesson_id and self.unit_id and self.lesson.unit_id != self.unit_id:
            raise DjangoValidationError({'lesson': 'The lesson must belong to this quiz\'s unit.'})
        if self.is_final and (self.unit_id or self.lesson_id):
            raise DjangoValidationError({'is_final': 'The final exam belongs to the whole course, not a unit or lesson.'})
        if self.is_final and self.course_id:
            clash = Quiz.objects.filter(course_id=self.course_id, is_final=True)
            if self.pk:
                clash = clash.exclude(pk=self.pk)
            if clash.exists():
                raise DjangoValidationError({'is_final': 'This course already has a final exam. Unmark it first to choose another.'})
class CourseReview(models.Model):
    """Audit trail for the judge course-review workflow (PDF §13)."""
    DECISIONS=(('submitted','Submitted for review'),('approved','Approved'),('rejected','Rejected'),('changes_requested','Changes requested'))
    course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='course_reviews'); reviewer=models.ForeignKey(User,on_delete=models.SET_NULL,null=True,blank=True,related_name='course_reviews'); decision=models.CharField(max_length=20,choices=DECISIONS); notes=models.TextField(blank=True); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=['-created_at','-id']
class CourseResource(models.Model):
    """Downloadable learning resource (PDF §8), at course level or attached to a lesson."""
    course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='resources'); lesson=models.ForeignKey(Lesson,on_delete=models.CASCADE,null=True,blank=True,related_name='resources'); title=models.CharField(max_length=200); description=models.TextField(blank=True); asset=models.ForeignKey('core.UploadedAsset',on_delete=models.SET_NULL,null=True,blank=True,related_name='course_resources'); external_url=models.URLField(blank=True); downloadable=models.BooleanField(default=True); original_name=models.CharField(max_length=255,blank=True); mime_type=models.CharField(max_length=100,blank=True); size_bytes=models.PositiveIntegerField(null=True,blank=True); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=['created_at','id']
class Assignment(models.Model):
    """Homework assignment (PDF §10), attached to a course and optionally to a lesson item."""
    ACCEPTED=(('file','File upload'),('text','Text response'),('both','File or text'))
    course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='assignments'); lesson=models.ForeignKey(Lesson,on_delete=models.SET_NULL,null=True,blank=True,related_name='assignments'); title=models.CharField(max_length=200); instructions=models.TextField(); due_at=models.DateTimeField(null=True,blank=True); max_points=models.PositiveIntegerField(default=100); rubric=models.TextField(blank=True); accepted_types=models.CharField(max_length=10,default='both',choices=ACCEPTED); is_required=models.BooleanField(default=False); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=['created_at','id']
class AssignmentSubmission(models.Model):
    STATUSES=(('submitted','Submitted'),('late','Late'),('under_review','Under review'),('graded','Graded'),('needs_resubmission','Needs resubmission'))
    assignment=models.ForeignKey(Assignment,on_delete=models.CASCADE,related_name='submissions'); learner=models.ForeignKey(User,on_delete=models.CASCADE,related_name='assignment_submissions'); text_response=models.TextField(blank=True); asset=models.ForeignKey('core.UploadedAsset',on_delete=models.SET_NULL,null=True,blank=True,related_name='assignment_submissions'); attempt_no=models.PositiveIntegerField(default=1); status=models.CharField(max_length=20,choices=STATUSES,default='submitted'); score=models.PositiveIntegerField(null=True,blank=True); feedback=models.TextField(blank=True); graded_by=models.ForeignKey(User,on_delete=models.SET_NULL,null=True,blank=True,related_name='graded_submissions'); graded_at=models.DateTimeField(null=True,blank=True); submitted_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=['-submitted_at','-id']
class Question(models.Model):
    quiz=models.ForeignKey(Quiz,on_delete=models.CASCADE,related_name='questions'); question=models.TextField(); option_a=models.CharField(max_length=500); option_b=models.CharField(max_length=500); option_c=models.CharField(max_length=500,blank=True); option_d=models.CharField(max_length=500,blank=True); correct_answer=models.CharField(max_length=1,choices=[(x,x) for x in 'abcd'])
class QuizAttempt(models.Model):
    learner=models.ForeignKey(User,on_delete=models.CASCADE); quiz=models.ForeignKey(Quiz,on_delete=models.CASCADE); score=models.PositiveIntegerField(); total=models.PositiveIntegerField(default=0); percentage=models.DecimalField(max_digits=5,decimal_places=2,default=0); passed=models.BooleanField(default=False); answers=models.JSONField(default=dict); created_at=models.DateTimeField(auto_now_add=True)
    # Automatic AI-monitoring decision. Unmonitored/legacy attempts are
    # accepted by default; a monitored attempt at risk >=60 is stored for
    # the learner's score/reasons popup but never counts as a result.
    result_accepted=models.BooleanField(default=True); risk_score=models.PositiveSmallIntegerField(null=True,blank=True); chance_number=models.PositiveSmallIntegerField(null=True,blank=True)
class Contest(models.Model):
    EVENT_TYPES=(('contest','Contest'),('hackathon','Hackathon'))
    event_type=models.CharField(max_length=20,choices=EVENT_TYPES,default='contest')
    title=models.CharField(max_length=200); description=models.TextField(blank=True); poster_url=models.URLField(blank=True); participation_details=models.TextField(blank=True); starts_at=models.DateTimeField(); ends_at=models.DateTimeField(); prize=models.CharField(max_length=200,blank=True); prizes=models.JSONField(default=list,blank=True); owner=models.ForeignKey(User,on_delete=models.CASCADE); questions=models.JSONField(default=list); result_published=models.BooleanField(default=False); result_announcement=models.TextField(blank=True); result_url=models.URLField(blank=True)
    # Hackathon result handoff: a judge sends the judged result to admin;
    # only admin publication makes it learner-visible.
    judge_result_announcement=models.TextField(blank=True); judge_result_submitted_by=models.ForeignKey(User,on_delete=models.SET_NULL,null=True,blank=True,related_name='submitted_hackathon_results'); judge_result_submitted_at=models.DateTimeField(null=True,blank=True); result_published_by=models.ForeignKey(User,on_delete=models.SET_NULL,null=True,blank=True,related_name='published_event_results'); result_published_at=models.DateTimeField(null=True,blank=True)
class ContestAttempt(models.Model):
    contest=models.ForeignKey(Contest,on_delete=models.CASCADE); learner=models.ForeignKey(User,on_delete=models.CASCADE); score=models.PositiveIntegerField(); total=models.PositiveIntegerField(default=0); percentage=models.DecimalField(max_digits=5,decimal_places=2,default=0); answers=models.JSONField(default=dict); created_at=models.DateTimeField(auto_now_add=True)
    # See QuizAttempt: rejected monitored chances are kept for the
    # learner's risk popup, excluded from leaderboard/points, and do not
    # block a retry while chances remain. One accepted attempt is enforced
    # transactionally in ContestViewSet.submit (MySQL has no partial unique).
    result_accepted=models.BooleanField(default=True); risk_score=models.PositiveSmallIntegerField(null=True,blank=True); chance_number=models.PositiveSmallIntegerField(null=True,blank=True)
class HackathonSubmission(models.Model):
    STATUSES=(('submitted','Submitted'),)
    contest=models.ForeignKey(Contest,on_delete=models.CASCADE,related_name='hackathon_submissions'); learner=models.ForeignKey(User,on_delete=models.CASCADE,related_name='hackathon_submissions')
    project_title=models.CharField(max_length=200); description=models.TextField(); project_url=models.URLField()
    status=models.CharField(max_length=20,choices=STATUSES,default='submitted'); created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
    judge_score=models.PositiveSmallIntegerField(null=True,blank=True); judge_feedback=models.TextField(blank=True); judge_rank=models.PositiveIntegerField(null=True,blank=True); judged_by=models.ForeignKey(User,on_delete=models.SET_NULL,null=True,blank=True,related_name='judged_hackathon_submissions'); judged_at=models.DateTimeField(null=True,blank=True)
    class Meta:
        ordering=['-updated_at','-id']
        constraints=[models.UniqueConstraint(fields=['contest','learner'],name='unique_hackathon_submission')]
class Problem(models.Model):
    title=models.CharField(max_length=200); statement=models.TextField(); input_format=models.TextField(blank=True); output_format=models.TextField(blank=True); owner=models.ForeignKey(User,on_delete=models.CASCADE); course=models.ForeignKey(Course,on_delete=models.CASCADE,null=True,blank=True,related_name='problems'); test_cases=models.JSONField(default=list)
class Submission(models.Model):
    problem=models.ForeignKey(Problem,on_delete=models.CASCADE); learner=models.ForeignKey(User,on_delete=models.CASCADE); code=models.TextField(); language=models.CharField(max_length=30); status=models.CharField(max_length=30,default='pending'); result=models.TextField(blank=True); created_at=models.DateTimeField(auto_now_add=True)
class Rating(models.Model):
    course=models.ForeignKey(Course,on_delete=models.CASCADE,related_name='ratings'); learner=models.ForeignKey(User,on_delete=models.CASCADE); rating=models.PositiveSmallIntegerField(); review=models.TextField(blank=True); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: constraints=[models.UniqueConstraint(fields=['course','learner'],name='unique_rating')]
class SupportTicket(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE,related_name='tickets'); subject=models.CharField(max_length=200); message=models.TextField(); response=models.TextField(blank=True); status=models.CharField(max_length=20,default='open'); category=models.CharField(max_length=30,choices=[('payment','Payment'),('mentor_session','Mentor session'),('course_lesson','Course or lesson'),('account','Account'),('technical','Technical problem'),('learner_withdrawal','Learner withdrawal'),('other','Other')],default='other'); created_at=models.DateTimeField(auto_now_add=True)
class DailyActivity(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE,related_name='daily_activity'); day=models.DateField(default=timezone.now)
    class Meta: constraints=[models.UniqueConstraint(fields=['user','day'],name='unique_daily_activity')]

class ProblemCompletion(models.Model):
    learner=models.ForeignKey(User,on_delete=models.CASCADE,related_name='problem_completions')
    problem=models.ForeignKey(Problem,on_delete=models.CASCADE)
    completed_at=models.DateTimeField(auto_now_add=True)
    class Meta:
        constraints=[models.UniqueConstraint(fields=['learner','problem'],name='unique_problem_completion')]
from .asset_models import UploadedAsset
from .mentor_models import MentorProfile, Wallet, WalletTransaction, MentorSession, SessionRequest, MentorOffer, SessionRating
from .proctor_models import ProctoredExamSession, ProctorEvent
