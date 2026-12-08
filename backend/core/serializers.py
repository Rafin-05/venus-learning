from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from .models import *
from .proctor_models import risk_summary
from .video import extract_youtube_id, is_youtube_url


def is_staff_user(user):
    return bool(user and user.is_authenticated and user.is_active and (user.is_staff or user.role == 'admin'))


def is_judge_user(user):
    return bool(user and user.is_authenticated and user.is_active and user.role == 'judge')


def owns_course(user, course):
    return bool(user and user.is_authenticated and (is_staff_user(user) or (user.role == 'instructor' and course.instructor_id == user.id)))


def safe_url(value):
    if value and not value.lower().startswith(('https://', 'http://')):
        raise serializers.ValidationError('Only HTTP(S) links are allowed.')
    return value


def safe_url_or_upload_path(value):
    """Allow an absolute HTTP(S) URL or a same-origin uploaded-asset path.

    Uploads are stored as relative ``/api/uploads/<id>/content/`` URLs so
    they load from the page origin (see assets.py); validators for fields
    that can hold an uploaded file must accept that form too.
    """
    if value and value.startswith('/') and not value.startswith('//') and '\\' not in value:
        return value
    return safe_url(value)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'email', 'full_name', 'role', 'title', 'bio', 'expertise', 'profile_pic', 'current_streak', 'points', 'is_verified', 'instructor_approved', 'is_active')
        read_only_fields = ('id', 'email', 'role', 'current_streak', 'points', 'is_verified', 'instructor_approved', 'is_active')

    def validate_profile_pic(self, value):
        return safe_url_or_upload_path(value)


class StaffUserSerializer(UserSerializer):
    class Meta(UserSerializer.Meta):
        read_only_fields = ('id', 'email', 'role', 'current_streak', 'points', 'is_verified')


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, min_length=10, max_length=128, trim_whitespace=False)
    full_name = serializers.CharField(max_length=150)
    role = serializers.ChoiceField(choices=('learner', 'instructor'), default='learner')

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('Registration could not be completed for this address. Try signing in or resetting your password.')
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages)
        return value

    def create(self, data):
        return User.objects.create_user(**data, is_verified=True, instructor_approved=True)


class JudgeAccountSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, max_length=128)
    full_name = serializers.CharField(max_length=150)
    title = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    expertise = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('An account already exists for this email address.')
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages)
        return value

    def create(self, data):
        return User.objects.create_user(**data, role='judge', is_verified=True, instructor_approved=False, is_staff=False, is_superuser=False)

    def to_representation(self, instance):
        return UserSerializer(instance).data


class PublicInstructorSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'full_name', 'title', 'bio', 'expertise', 'profile_pic')


class CategorySerializer(serializers.ModelSerializer):
    """Admin-managed category. Only the name is writable; the instructor
    create flow sends the chosen name as Course.category."""

    class Meta:
        model = Category
        fields = ('id', 'name', 'created_at')
        read_only_fields = ('id', 'created_at')

    def validate_name(self, value):
        name = str(value or '').strip()
        if not name:
            raise serializers.ValidationError('A category needs a name.')
        if len(name) > 100:
            raise serializers.ValidationError('Keep the category name to 100 characters or fewer.')
        return name


class CourseSerializer(serializers.ModelSerializer):
    instructor = PublicInstructorSerializer(read_only=True)
    instructor_name = serializers.CharField(source='instructor.full_name', read_only=True)
    average_rating = serializers.SerializerMethodField()
    student_count = serializers.SerializerMethodField()
    lesson_count = serializers.SerializerMethodField()
    submitted_at = serializers.SerializerMethodField()
    latest_review = serializers.SerializerMethodField()
    approved_by_name = serializers.CharField(source='approved_by.full_name', read_only=True, default='')
    approved_by_tag = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = ('id', 'title', 'subtitle', 'description', 'category', 'subcategory', 'level', 'language', 'thumbnail', 'promo_video_url', 'promo_provider_video_id', 'outcomes', 'target_audience', 'prerequisites', 'price', 'is_free', 'enrollment_open', 'access_duration_days', 'completion_threshold', 'instructor', 'instructor_name', 'status', 'submitted_at', 'latest_review', 'approved_by', 'approved_by_name', 'approved_by_tag', 'approved_at', 'created_at', 'average_rating', 'student_count', 'lesson_count')
        read_only_fields = ('id', 'instructor', 'instructor_name', 'status', 'submitted_at', 'latest_review', 'approved_by', 'approved_by_name', 'approved_by_tag', 'approved_at', 'created_at', 'promo_provider_video_id')

    def get_average_rating(self, course):
        from django.db.models import Avg
        return round(course.ratings.aggregate(value=Avg('rating'))['value'] or 0, 2)

    def get_student_count(self, course):
        return course.enrollments.count()

    def get_lesson_count(self, course):
        return Lesson.objects.filter(unit__course=course).count()

    def get_submitted_at(self, course):
        # The latest time this course was sent for review; None while it is
        # still a draft. A legacy pending row with no submitted record
        # returns None and the UI shows 'Awaiting review'.
        submitted = course.course_reviews.filter(decision='submitted').order_by('-created_at', '-id').first()
        return submitted.created_at if submitted else None

    def get_latest_review(self, course):
        review = course.course_reviews.order_by('-created_at', '-id').first()
        return CourseReviewSerializer(review, context=self.context).data if review else None

    def get_approved_by_tag(self, course):
        return f'Approved by {course.approved_by.full_name}' if course.approved_by_id else ''

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if not request or not is_staff_user(request.user):
            # The approving judge tag is admin-only oversight metadata.
            data['approved_by'] = None
            data['approved_by_name'] = ''
            data['approved_by_tag'] = ''
            data['approved_at'] = None
        return data

    def validate_thumbnail(self, value):
        return safe_url_or_upload_path(value)

    def validate_promo_video_url(self, value):
        return safe_url(value)

    def validate_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError('Price cannot be negative.')
        return value

    def validate_completion_threshold(self, value):
        if not 1 <= value <= 100:
            raise serializers.ValidationError('Completion threshold must be between 1 and 100.')
        return value

    def validate_outcomes(self, value):
        if value is None:
            return []
        if not isinstance(value, list) or len(value) > 20:
            raise serializers.ValidationError('Outcomes must be a list of at most 20 items.')
        cleaned = []
        for item in value:
            if not isinstance(item, str) or not item.strip() or len(item) > 200:
                raise serializers.ValidationError('Each outcome must be text of 1–200 characters.')
            cleaned.append(item.strip())
        return cleaned

    def validate(self, data):
        price = data.get('price', getattr(self.instance, 'price', None))
        is_free = data.get('is_free', getattr(self.instance, 'is_free', True))
        if is_free and price not in (None, 0):
            raise serializers.ValidationError({'price': 'A free course must have price 0. Untick "free" to charge.'})
        if not is_free and (price is None or price <= 0):
            raise serializers.ValidationError({'price': 'A paid course needs a price above 0.'})
        promo = data.get('promo_video_url', getattr(self.instance, 'promo_video_url', ''))
        if promo:
            if is_youtube_url(promo):
                video_id = extract_youtube_id(promo)
                if not video_id:
                    raise serializers.ValidationError({'promo_video_url': 'That YouTube link has no valid video ID.'})
                data['promo_provider_video_id'] = video_id
            else:
                data['promo_provider_video_id'] = ''
        return data


class StaffCourseSerializer(CourseSerializer):
    class Meta(CourseSerializer.Meta):
        read_only_fields = ('id', 'instructor', 'instructor_name', 'status', 'submitted_at', 'latest_review', 'approved_by', 'approved_by_name', 'approved_by_tag', 'approved_at', 'created_at', 'promo_provider_video_id')


class CurriculumLessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = ('id', 'title', 'lesson_type', 'position', 'duration_seconds', 'is_preview', 'is_required', 'provider_video_id')


class LessonSerializer(serializers.ModelSerializer):
    progress = serializers.SerializerMethodField()
    watch_percentage = serializers.SerializerMethodField()
    resume_position_seconds = serializers.SerializerMethodField()
    # Declared as a plain CharField, not the URLField the model field
    # would imply: document lessons are created from uploaded PDFs, and
    # AssetUpload returns a same-origin relative URL
    # (/api/uploads/<id>/content/). DRF's URLField rejects that with
    # "Enter a valid URL.", so every uploaded document lesson failed
    # with 400. The validator below still only allows an absolute
    # HTTP(S) URL or that exact upload path.
    document_url = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = Lesson
        fields = ('id', 'unit', 'title', 'description', 'content', 'video_url', 'provider', 'provider_video_id', 'document_url', 'lesson_type', 'coding_language', 'coding_boilerplate', 'coding_expected_output', 'position', 'duration_seconds', 'is_preview', 'is_required', 'progress', 'watch_percentage', 'resume_position_seconds')
        read_only_fields = ('id', 'progress', 'provider', 'provider_video_id', 'watch_percentage', 'resume_position_seconds')
        extra_kwargs = {'content': {'max_length': 100000}, 'coding_boilerplate': {'max_length': 100000}, 'coding_expected_output': {'max_length': 20000}}

    def get_progress(self, lesson):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return 0
        return LessonProgress.objects.filter(enrollment__learner=request.user, lesson=lesson).values_list('progress', flat=True).first() or 0

    def _progress_row(self, lesson):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return LessonProgress.objects.filter(enrollment__learner=request.user, lesson=lesson).first()

    def get_watch_percentage(self, lesson):
        row = self._progress_row(lesson)
        return row.watch_percentage if row else 0

    def get_resume_position_seconds(self, lesson):
        row = self._progress_row(lesson)
        return row.resume_position_seconds if row else 0

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if not request or not owns_course(request.user, instance.unit.course):
            data.pop('coding_expected_output', None)
        return data

    def validate_video_url(self, value):
        return safe_url(value)

    def validate_document_url(self, value):
        return safe_url_or_upload_path(value)

    def validate_lesson_type(self, value):
        if value not in ('video', 'document', 'coding'):
            raise serializers.ValidationError('Choose video, document, or coding. Quiz, assignment and resource items are separate objects, not lesson types.')
        return value

    def validate(self, data):
        kind = data.get('lesson_type', getattr(self.instance, 'lesson_type', 'document'))
        if kind == 'coding':
            language = data.get('coding_language', getattr(self.instance, 'coding_language', ''))
            if str(language).lower() not in ('50', '54', '60', '62', '63', '71', '73', '74', '78', 'python', 'javascript', 'java', 'cpp', 'c++', 'c', 'go', 'rust'):
                raise serializers.ValidationError({'coding_language': 'Choose a supported execution language.'})
        video_url = data.get('video_url', getattr(self.instance, 'video_url', ''))
        if video_url:
            if is_youtube_url(video_url):
                video_id = extract_youtube_id(video_url)
                if not video_id:
                    raise serializers.ValidationError({'video_url': 'That YouTube link has no valid video ID.'})
                data['provider'] = 'youtube'
                data['provider_video_id'] = video_id
            else:
                data['provider'] = 'external'
                data['provider_video_id'] = ''
        elif 'video_url' in data:
            data['provider'] = 'youtube'
            data['provider_video_id'] = ''
        return data


class UnitSerializer(serializers.ModelSerializer):
    lessons = LessonSerializer(many=True, read_only=True)

    class Meta:
        model = Unit
        fields = ('id', 'course', 'title', 'position', 'lessons')
        read_only_fields = ('id',)


class CurriculumUnitSerializer(serializers.ModelSerializer):
    lessons = CurriculumLessonSerializer(many=True, read_only=True)

    class Meta:
        model = Unit
        fields = ('id', 'title', 'position', 'lessons')


class CourseDetailSerializer(CourseSerializer):
    units = serializers.SerializerMethodField()

    class Meta(CourseSerializer.Meta):
        fields = CourseSerializer.Meta.fields + ('units',)

    def get_units(self, course):
        request = self.context.get('request')
        serializer = UnitSerializer if request and owns_course(request.user, course) else CurriculumUnitSerializer
        return serializer(course.units.all(), many=True, context=self.context).data


class EnrollmentSerializer(serializers.ModelSerializer):
    course = CourseSerializer(read_only=True)
    progress_percent = serializers.SerializerMethodField()

    def get_progress_percent(self, enrollment):
        # PDF §17: course progress is completed required items / total required items.
        required = Lesson.objects.filter(unit__course=enrollment.course, is_required=True)
        total = required.count()
        if not total:
            total = Lesson.objects.filter(unit__course=enrollment.course).count()
            done = enrollment.progress.filter(progress=100, lesson__unit__course=enrollment.course).count()
        else:
            done = enrollment.progress.filter(progress=100, lesson__in=required).count()
        return round(done * 100 / total) if total else 0

    class Meta:
        model = Enrollment
        fields = ('id', 'course', 'enrolled_at', 'completed_at', 'progress_percent')


class CertificateSerializer(serializers.ModelSerializer):
    course = CourseSerializer(read_only=True)
    learner = UserSerializer(read_only=True)
    learner_name = serializers.CharField(source='learner.full_name', read_only=True)

    class Meta:
        model = Certificate
        fields = ('id', 'course', 'learner', 'learner_name', 'issued_at', 'certificate_no')


class FocusSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = FocusSession
        fields = ('id', 'target_minutes', 'started_at', 'ended_at', 'focused_seconds', 'status')
        read_only_fields = ('id', 'started_at', 'ended_at', 'focused_seconds', 'status')


class RatingSerializer(serializers.ModelSerializer):
    learner_name = serializers.CharField(source='learner.full_name', read_only=True)

    class Meta:
        model = Rating
        fields = ('id', 'course', 'rating', 'review', 'learner_name', 'created_at')
        read_only_fields = ('id', 'learner_name', 'created_at')
        extra_kwargs = {'review': {'max_length': 5000}}

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value


class TicketSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = SupportTicket
        fields = ('id', 'user', 'subject', 'message', 'response', 'status', 'category', 'created_at')
        read_only_fields = ('id', 'user', 'response', 'status', 'created_at')
        extra_kwargs = {'message': {'max_length': 10000}}


class StaffTicketSerializer(TicketSerializer):
    status = serializers.ChoiceField(choices=('open', 'in_progress', 'resolved', 'closed'), required=False)

    class Meta(TicketSerializer.Meta):
        read_only_fields = ('id', 'user', 'subject', 'message', 'created_at')
        extra_kwargs = {'response': {'max_length': 10000}}


class QuestionSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)
    correct_answer = serializers.ChoiceField(choices=tuple('abcd'), required=False)

    class Meta:
        model = Question
        fields = ('id', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_answer')


class QuizSerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True)
    is_monitored = serializers.BooleanField(source='requires_monitoring', read_only=True)

    class Meta:
        model = Quiz
        fields = ('id', 'course', 'unit', 'lesson', 'title', 'is_final', 'monitor_exam', 'is_monitored', 'require_fullscreen', 'pass_percentage', 'time_limit_minutes', 'attempts_allowed', 'shuffle_questions', 'shuffle_options', 'show_answers', 'questions', 'owner')
        read_only_fields = ('id', 'owner', 'is_monitored')

    def validate_time_limit_minutes(self, value):
        if value is not None and not 1 <= value <= 600:
            raise serializers.ValidationError('Time limit must be between 1 and 600 minutes.')
        return value

    def validate_attempts_allowed(self, value):
        if value is not None and not 1 <= value <= 100:
            raise serializers.ValidationError('Attempts allowed must be between 1 and 100.')
        return value

    def validate(self, attrs):
        # Rational course hierarchy: regular quizzes may belong to one unit
        # (and optionally one lesson in that unit); the single final exam
        # belongs to the whole course only. On partial updates, fall back
        # to stored values.
        attrs = super().validate(attrs)
        course = attrs.get('course', self.instance.course if self.instance else None)
        unit = attrs.get('unit', self.instance.unit if self.instance else None)
        lesson = attrs.get('lesson', self.instance.lesson if self.instance else None)
        is_final = attrs.get('is_final', self.instance.is_final if self.instance else False)
        if unit is not None and course is not None and unit.course_id != course.id:
            raise serializers.ValidationError({'unit': 'The unit must belong to this quiz\'s course.'})
        if lesson is not None and unit is not None and lesson.unit_id != unit.id:
            raise serializers.ValidationError({'lesson': 'The lesson must belong to this quiz\'s unit.'})
        if is_final and (unit is not None or lesson is not None):
            raise serializers.ValidationError({'is_final': 'The final exam belongs to the whole course, not a unit or lesson.'})
        if not is_final or course is None:
            return attrs
        clash = Quiz.objects.filter(course=course, is_final=True)
        if self.instance is not None:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError({'is_final': 'This course already has a final exam. Unmark it first to choose another.'})
        return attrs

    def validate_pass_percentage(self, value):
        if not 1 <= value <= 100:
            raise serializers.ValidationError('Pass mark must be between 1 and 100.')
        return value

    def validate_lesson(self, value):
        if value is None:
            return value
        course = self.initial_data.get('course')
        if course and value.unit.course_id != int(course):
            raise serializers.ValidationError('The lesson must belong to this quiz\'s course.')
        return value

    def validate_questions(self, questions):
        if not questions or len(questions) > 100:
            raise serializers.ValidationError('Provide between 1 and 100 questions.')
        existing = {question.id: question for question in self.instance.questions.all()} if self.instance else {}
        seen = set()
        for question in questions:
            old = existing.get(question.get('id'))
            if question.get('id') is not None and (old is None or question['id'] in seen):
                raise serializers.ValidationError('Question ID does not belong to this quiz or is duplicated.')
            seen.add(question.get('id'))
            if 'correct_answer' not in question:
                if old:
                    question['correct_answer'] = old.correct_answer
                else:
                    raise serializers.ValidationError('Every question needs a correct answer.')
            if not question.get('option_' + question['correct_answer'], getattr(old, 'option_' + question['correct_answer'], '')):
                raise serializers.ValidationError('The correct answer must refer to a nonempty option.')
        return questions

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if not request or not owns_course(request.user, instance.course):
            for question in data['questions']:
                question.pop('correct_answer', None)
        return data

    @transaction.atomic
    def create(self, data):
        questions = data.pop('questions')
        quiz = Quiz.objects.create(**data)
        for question in questions:
            question.pop('id', None)
            Question.objects.create(quiz=quiz, **question)
        return quiz

    @transaction.atomic
    def update(self, instance, data):
        questions = data.pop('questions', None)
        instance = super().update(instance, data)
        if questions is not None:
            instance.questions.all().delete()
            for question in questions:
                question.pop('id', None)
                Question.objects.create(quiz=instance, **question)
            QuizAttempt.objects.filter(quiz=instance).delete()
        return instance


# Alias retained for integrations that imported the previous write serializer.
QuizWriteSerializer = QuizSerializer


class CourseReviewSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.CharField(source='reviewer.full_name', read_only=True, default='')

    class Meta:
        model = CourseReview
        fields = ('id', 'course', 'reviewer', 'reviewer_name', 'decision', 'notes', 'created_at')
        read_only_fields = ('id', 'reviewer', 'reviewer_name', 'created_at')

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if not request or not is_staff_user(request.user):
            data['reviewer'] = None
            data['reviewer_name'] = ''
        return data


class CourseResourceSerializer(serializers.ModelSerializer):
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = CourseResource
        fields = ('id', 'course', 'lesson', 'title', 'description', 'asset', 'external_url', 'downloadable', 'original_name', 'mime_type', 'size_bytes', 'download_url', 'created_at')
        read_only_fields = ('id', 'download_url', 'created_at')
        extra_kwargs = {'description': {'max_length': 5000}}

    def get_download_url(self, resource):
        if resource.asset_id:
            return f'/api/uploads/{resource.asset_id}/content/'
        return resource.external_url or ''

    def validate_external_url(self, value):
        return safe_url(value)

    def validate(self, data):
        asset = data.get('asset', getattr(self.instance, 'asset', None))
        external = data.get('external_url', getattr(self.instance, 'external_url', ''))
        if asset and external:
            raise serializers.ValidationError('Attach either an uploaded file or an external link, not both.')
        if not asset and not external:
            raise serializers.ValidationError('Attach an uploaded file or an external link.')
        lesson = data.get('lesson', getattr(self.instance, 'lesson', None))
        course = data.get('course', getattr(self.instance, 'course', None))
        if lesson and course and lesson.unit.course_id != course.id:
            raise serializers.ValidationError({'lesson': 'The lesson must belong to this resource\'s course.'})
        return data


class AssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Assignment
        fields = ('id', 'course', 'lesson', 'title', 'instructions', 'due_at', 'max_points', 'rubric', 'accepted_types', 'is_required', 'created_at')
        read_only_fields = ('id', 'created_at')
        extra_kwargs = {'instructions': {'max_length': 20000}, 'rubric': {'max_length': 10000}}

    def validate(self, data):
        lesson = data.get('lesson', getattr(self.instance, 'lesson', None))
        course = data.get('course', getattr(self.instance, 'course', None))
        if lesson and course and lesson.unit.course_id != course.id:
            raise serializers.ValidationError({'lesson': 'The lesson must belong to this assignment\'s course.'})
        return data


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    learner_name = serializers.CharField(source='learner.full_name', read_only=True, default='')

    class Meta:
        model = AssignmentSubmission
        fields = ('id', 'assignment', 'learner', 'learner_name', 'text_response', 'asset', 'attempt_no', 'status', 'score', 'feedback', 'graded_by', 'graded_at', 'submitted_at')
        read_only_fields = ('id', 'learner', 'learner_name', 'attempt_no', 'status', 'score', 'feedback', 'graded_by', 'graded_at', 'submitted_at')
        extra_kwargs = {'text_response': {'max_length': 50000}}


class ProblemSerializer(serializers.ModelSerializer):
    test_cases = serializers.JSONField(required=True)

    class Meta:
        model = Problem
        fields = ('id', 'title', 'statement', 'input_format', 'output_format', 'owner', 'course', 'test_cases')
        read_only_fields = ('id', 'owner')
        extra_kwargs = {'statement': {'max_length': 30000}}

    def validate_test_cases(self, value):
        if not isinstance(value, list) or not 1 <= len(value) <= 20:
            raise serializers.ValidationError('Provide 1–20 test cases as a JSON array.')
        for case in value:
            if not isinstance(case, dict) or 'output' not in case or not isinstance(case.get('input', ''), str) or not isinstance(case['output'], str):
                raise serializers.ValidationError('Each case requires string input and output fields.')
            if len(case.get('input', '')) > 20000 or len(case['output']) > 20000:
                raise serializers.ValidationError('Test case content is too long.')
        return value

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if not request or not (is_staff_user(request.user) or instance.owner_id == request.user.id):
            data.pop('test_cases', None)
        return data


class ContestSerializer(serializers.ModelSerializer):
    questions = serializers.JSONField()
    status = serializers.SerializerMethodField()
    judging_status = serializers.SerializerMethodField()
    evaluated_submission_count = serializers.SerializerMethodField()
    submission_count = serializers.SerializerMethodField()

    class Meta:
        model = Contest
        fields = ('id', 'event_type', 'title', 'description', 'poster_url', 'participation_details', 'starts_at', 'ends_at', 'prize', 'prizes', 'owner', 'questions', 'result_published', 'result_announcement', 'result_url', 'judge_result_announcement', 'judge_result_submitted_by', 'judge_result_submitted_at', 'result_published_by', 'result_published_at', 'status', 'judging_status', 'evaluated_submission_count', 'submission_count')
        read_only_fields = ('id', 'owner', 'judge_result_announcement', 'judge_result_submitted_by', 'judge_result_submitted_at', 'result_published_by', 'result_published_at', 'status', 'judging_status', 'evaluated_submission_count', 'submission_count')

    def validate_poster_url(self, value):
        return safe_url_or_upload_path(value)

    def validate_result_url(self, value):
        return safe_url(value)

    def get_status(self, contest):
        now = timezone.now()
        return 'upcoming' if now < contest.starts_at else 'ended' if now >= contest.ends_at else 'active'

    def _judging_visible(self, contest):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        return contest.event_type == 'hackathon' and user is not None and user.is_authenticated and (user.is_staff or user.role in ('admin', 'judge'))

    def get_submission_count(self, contest):
        return contest.hackathon_submissions.count() if self._judging_visible(contest) else None

    def get_evaluated_submission_count(self, contest):
        if not self._judging_visible(contest):
            return None
        return contest.hackathon_submissions.filter(judge_score__isnull=False, judge_rank__isnull=False).count()

    def get_judging_status(self, contest):
        if not self._judging_visible(contest):
            return None
        if contest.result_published:
            return 'published'
        if contest.judge_result_submitted_at:
            return 'sent_to_admin'
        if timezone.now() < contest.ends_at:
            return 'not_ended'
        total = contest.hackathon_submissions.count()
        evaluated = contest.hackathon_submissions.filter(judge_score__isnull=False, judge_rank__isnull=False).count()
        if total and evaluated == total:
            return 'scores_saved'
        if evaluated:
            return 'partially_evaluated'
        return 'awaiting_judging'

    def validate_prizes(self, value):
        if not isinstance(value, list) or len(value) > 100:
            raise serializers.ValidationError('Prizes must be an array with at most 100 entries.')
        seen = set()
        for prize in value:
            if not isinstance(prize, dict) or type(prize.get('position')) is not int or not 1 <= prize['position'] <= 100:
                raise serializers.ValidationError('Every prize requires a numeric position from 1 to 100.')
            if prize['position'] in seen or not isinstance(prize.get('prize_label'), str) or not 1 <= len(prize['prize_label'].strip()) <= 255:
                raise serializers.ValidationError('Prize positions must be unique and labels must be 1–255 characters.')
            seen.add(prize['position'])
        return sorted(value, key=lambda prize: prize['position'])

    def validate_questions(self, questions):
        if not isinstance(questions, list) or len(questions) > 100:
            raise serializers.ValidationError('Provide at most 100 contest questions.')
        seen = set()
        for question in questions:
            if not isinstance(question, dict):
                raise serializers.ValidationError('Question must be an object.')
            key = str(question.get('id', ''))
            if not key or len(key) > 50 or key in seen:
                raise serializers.ValidationError('Each question needs a unique short ID.')
            seen.add(key)
            if not isinstance(question.get('question'), str) or not question['question'].strip():
                raise serializers.ValidationError('Each question needs question text.')
            for option in ('option_a', 'option_b', 'option_c', 'option_d'):
                if option not in question:
                    if option in ('option_a', 'option_b'):
                        raise serializers.ValidationError('Each question requires option_a and option_b.')
                    continue
                value = question[option]
                if not isinstance(value, str) or len(value) > 1000:
                    raise serializers.ValidationError('Each option must be a string of at most 1000 characters.')
                if option in ('option_a', 'option_b') and not value.strip():
                    raise serializers.ValidationError('Each question requires option_a and option_b.')
            answer = question.get('correct_answer')
            selected = question.get('option_' + answer) if answer in tuple('abcd') else None
            if answer not in tuple('abcd') or not isinstance(selected, str) or not selected.strip():
                raise serializers.ValidationError('Correct answer must refer to a nonempty a–d option.')
        return questions

    def validate(self, data):
        start = data.get('starts_at', getattr(self.instance, 'starts_at', None))
        end = data.get('ends_at', getattr(self.instance, 'ends_at', None))
        if start and end and end <= start:
            raise serializers.ValidationError({'ends_at': 'End must be later than start.'})
        event_type = data.get('event_type', getattr(self.instance, 'event_type', 'contest'))
        questions = data.get('questions', getattr(self.instance, 'questions', []))
        if event_type == 'hackathon':
            # Hackathons use project submissions, never the MCQ auto-result flow.
            if 'questions' in data or data.get('event_type') == 'hackathon':
                data['questions'] = []
        elif not questions:
            raise serializers.ValidationError({'questions': 'Provide 1–100 contest questions.'})
        return data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        privileged = bool(request and (is_staff_user(request.user) or is_judge_user(request.user)))
        if not privileged:
            data['questions'] = [] if timezone.now() < instance.starts_at else [{key: value for key, value in question.items() if key != 'correct_answer'} for question in instance.questions]
            # A judge-submitted hackathon result is an admin handoff, not a
            # learner-visible result, until admin publishes it.
            data['judge_result_announcement'] = ''
            data['judge_result_submitted_by'] = None
            data['judge_result_submitted_at'] = None
            data['result_published_by'] = None
            data['result_published_at'] = None
            if not instance.result_published:
                data['result_announcement'] = ''
                data['result_url'] = ''
        return data


ContestWriteSerializer = ContestSerializer


class AttemptSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source='quiz.title', read_only=True)
    learner_name = serializers.CharField(source='learner.full_name', read_only=True, default='')
    monitoring = serializers.SerializerMethodField()

    class Meta:
        model = QuizAttempt
        fields = ('id', 'quiz', 'quiz_title', 'learner', 'learner_name', 'score', 'total', 'percentage', 'passed', 'result_accepted', 'risk_score', 'chance_number', 'monitoring', 'created_at')

    def get_monitoring(self, instance):
        session = instance.proctored_sessions.order_by('-started_at', '-id').first()
        return risk_summary(session) if session else None


class ContestAttemptSerializer(serializers.ModelSerializer):
    contest_title = serializers.CharField(source='contest.title', read_only=True)
    monitoring = serializers.SerializerMethodField()

    class Meta:
        model = ContestAttempt
        fields = ('id', 'contest', 'contest_title', 'score', 'total', 'percentage', 'result_accepted', 'risk_score', 'chance_number', 'monitoring', 'created_at')

    def get_monitoring(self, instance):
        session = instance.proctored_sessions.order_by('-started_at', '-id').first()
        return risk_summary(session) if session else None


class HackathonSubmissionSerializer(serializers.ModelSerializer):
    contest_title = serializers.CharField(source='contest.title', read_only=True)
    learner_name = serializers.CharField(source='learner.full_name', read_only=True, default='')

    class Meta:
        model = HackathonSubmission
        fields = ('id', 'contest', 'contest_title', 'learner', 'learner_name', 'project_title', 'description', 'project_url', 'status', 'judge_score', 'judge_feedback', 'judge_rank', 'judged_by', 'judged_at', 'created_at', 'updated_at')
        read_only_fields = ('id', 'contest', 'contest_title', 'learner', 'learner_name', 'status', 'judge_score', 'judge_feedback', 'judge_rank', 'judged_by', 'judged_at', 'created_at', 'updated_at')

    def validate_project_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Project title is required.')
        return value

    def validate_description(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Project description is required.')
        if len(value) > 10000:
            raise serializers.ValidationError('Project description is too long.')
        return value

    def validate_project_url(self, value):
        return safe_url(value.strip())

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        privileged = bool(request and (is_staff_user(request.user) or is_judge_user(request.user)))
        if not privileged and not instance.contest.result_published:
            for field in ('judge_score', 'judge_feedback', 'judge_rank', 'judged_by', 'judged_at'):
                data[field] = None if field != 'judge_feedback' else ''
        return data


class SubmissionSerializer(serializers.ModelSerializer):
    problem_title = serializers.CharField(source='problem.title', read_only=True)

    class Meta:
        model = Submission
        fields = ('id', 'problem', 'problem_title', 'language', 'status', 'result', 'created_at')
        read_only_fields = fields
