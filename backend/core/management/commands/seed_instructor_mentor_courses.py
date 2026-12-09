"""Seed the prepared instructor/mentor/course test setup.

Local test data only. Existing courses are deleted only with the explicit
--replace-courses flag; learner accounts are never deleted.
"""
from decimal import Decimal

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.management.base import BaseCommand, CommandError
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from core.models import (Category, Certificate, Contest, ContestAttempt, Course,
                         DailyActivity, Enrollment, FocusSession, HackathonSubmission, Lesson,
                         LessonProgress, Problem, Question, Quiz, Rating, Unit, User)
from core.mentor_models import (MentorProfile, MentorSession, SessionRating, Wallet,
                                WalletTransaction)
from core.seed_instructor_data import (BASIC_CODING_PROBLEMS, COURSE_ASSESSMENTS,
                                       COURSES, EVENTS, EXTRA_MENTOR_SESSIONS,
                                       INSTRUCTORS, JUDGE, LEARNERS, LESSON_VIDEOS,
                                       SAFIN_LEARNER)

# Same shared password convention as seed_test_data.
PASSWORD = 'TestPass-2026!'
CATEGORIES = [
    'Programming', 'Data Science', 'Design', 'Business', 'Language',
    'Mathematics', 'Science', 'Engineering', 'Health & Medicine',
    'Arts & Music', 'Marketing', 'Finance & Accounting',
    'Personal Development', 'Exam Preparation',
]
# Real supplied team profiles: Rafin explicitly asked to add these people.
# They are not flagged as demo accounts, matching Safin's existing pattern.
REAL_SUPPLIED_EMAILS = {
    'ihsafin512@gmail.com', 'ihsafin512+learner@gmail.com',
    'ihrafin01@gmail.com', 'ema189@gmail.com',
}
REVIEW_TEXTS = [
    'Clear short lessons and a logical order. Easy to follow.',
    'Practical examples and a helpful instructor profile.',
    'Good pacing for testing and revision.',
    'Relevant content with a clean course structure.',
]


class Command(BaseCommand):
    help = ('Create/update 13 instructors with mentor profiles, one test judge, '
            '45 expertise-matched courses with short ordered video lessons, learner ratings, '
            'coding problems/quizzes/final exams on Rafin and Ema courses, 12 standalone '
            'basic coding problems, and a separate Safin learner account with '
            'certificates, badges and wallet balance.')

    def add_arguments(self, parser):
        parser.add_argument(
            '--replace-courses', action='store_true',
            help='Delete ALL existing courses first (cascades to units, lessons, enrolments, '
                 'ratings, certificates, quizzes and progress for those courses). Users are kept.')
        parser.add_argument(
            '--reset-passwords', action='store_true',
            help='Reset the shared test password on the seeded instructor/judge/learner accounts.')

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG or not settings.ENABLE_DEMO_ACCOUNTS:
            raise CommandError(
                'Instructor/mentor test seeding is disabled unless both DEBUG=true and '
                'ENABLE_DEMO_ACCOUNTS=true. It never runs automatically.')
        try:
            validate_password(PASSWORD)
        except Exception as error:
            raise CommandError(str(error))

        # Preflight: never claim a real account, except the supplied
        # Safin/Rafin/Ema profile emails Rafin explicitly asked to add.
        for spec in INSTRUCTORS:
            existing = User.objects.filter(email=spec['email']).first()
            if existing and not existing.is_demo_account and spec['email'] not in REAL_SUPPLIED_EMAILS:
                raise CommandError(f"Refusing to claim existing unflagged account {spec['email']}.")
        judge_existing = User.objects.filter(email=JUDGE['email']).first()
        if judge_existing and not judge_existing.is_demo_account:
            raise CommandError(f"Refusing to claim existing unflagged account {JUDGE['email']}.")

        for spec in LEARNERS:
            existing = User.objects.filter(email=spec['email']).first()
            if existing and not existing.is_demo_account:
                raise CommandError(f"Refusing to claim existing unflagged account {spec['email']}.")
        safin_learner_existing = User.objects.filter(email=SAFIN_LEARNER['email']).first()
        if (safin_learner_existing and not safin_learner_existing.is_demo_account
                and SAFIN_LEARNER['email'] not in REAL_SUPPLIED_EMAILS):
            raise CommandError(
                f"Refusing to claim existing unflagged account {SAFIN_LEARNER['email']}.")

        removed_courses = 0
        if options['replace_courses']:
            removed_courses = Course.objects.count()
            # Cascade removes course-owned units/lessons/enrolments/ratings/
            # certificates/quizzes/assignments/resources/progress/reviews.
            Course.objects.all().delete()

        for name in CATEGORIES:
            Category.objects.get_or_create(name=name)

        instructors = {}
        for spec in INSTRUCTORS:
            user, created = User.objects.get_or_create(
                email=spec['email'],
                defaults={'full_name': spec['full_name'], 'role': 'instructor'})
            user.full_name = spec['full_name']
            user.role = 'instructor'
            user.title = spec['title']
            user.bio = spec['bio']
            user.expertise = spec['expertise']
            user.profile_pic = f"/seed/instructors/{spec['image']}"
            user.is_verified = True
            user.is_active = True
            user.instructor_approved = True
            # Safin's real email is not flagged as a demo account so his
            # login is not tied to the demo-account gate; fictional mentors are.
            user.is_demo_account = spec['email'] not in REAL_SUPPLIED_EMAILS
            if created or options['reset_passwords']:
                user.set_password(PASSWORD)
            user.save()
            MentorProfile.objects.update_or_create(
                user=user,
                defaults={
                    'qualifications': spec['qualifications'],
                    'topics': spec['topics'],
                    'hourly_rate': Decimal(spec['hourly_rate_bdt']),
                    'is_available': True,
                })
            Wallet.objects.get_or_create(user=user)
            instructors[spec['email']] = user

        judge, judge_created = User.objects.get_or_create(
            email=JUDGE['email'],
            defaults={'full_name': JUDGE['full_name'], 'role': 'judge'})
        judge.full_name = JUDGE['full_name']
        judge.role = 'judge'
        judge.title = JUDGE['title']
        judge.bio = JUDGE['bio']
        judge.expertise = JUDGE['expertise']
        judge.profile_pic = JUDGE['profile_pic']
        judge.is_verified = True
        judge.is_active = True
        judge.instructor_approved = False
        judge.is_staff = False
        judge.is_superuser = False
        judge.is_demo_account = True
        if judge_created or options['reset_passwords']:
            judge.set_password(PASSWORD)
        judge.save()

        # Exact 10 Bengali learner profiles supplied for this test setup.
        # Other existing learner test accounts are preserved untouched.
        learners = []
        for index, spec in enumerate(LEARNERS, start=1):
            learner, created = User.objects.get_or_create(
                email=spec['email'],
                defaults={'full_name': spec['full_name'], 'role': 'learner'})
            learner.full_name = spec['full_name']
            learner.role = 'learner'
            learner.title = spec['title']
            learner.bio = spec['bio']
            learner.expertise = spec['expertise']
            learner.profile_pic = f"/seed/learners/{spec['image']}"
            learner.is_verified = True
            learner.is_active = True
            learner.instructor_approved = False
            learner.is_staff = False
            learner.is_superuser = False
            learner.is_demo_account = True
            learner.points = 600 + index * 137
            learner.current_streak = [3, 5, 7, 4, 9, 6, 12, 8, 10, 14][index - 1]
            if created or options['reset_passwords']:
                learner.set_password(PASSWORD)
            learner.save()
            today = timezone.localdate()
            for offset in range(learner.current_streak):
                DailyActivity.objects.get_or_create(
                    user=learner, day=today - timedelta(days=offset))
            learners.append(learner)

        courses = []
        for course_index, spec in enumerate(COURSES):
            instructor = instructors[spec['instructor_email']]
            course, _ = Course.objects.update_or_create(
                instructor=instructor, title=spec['title'],
                defaults={
                    'subtitle': f"{spec['category']} with {instructor.full_name}",
                    'description': spec['description'],
                    'category': spec['category'],
                    'subcategory': spec['category'],
                    'level': spec['level'],
                    'language': 'en',
                    'thumbnail': spec['thumbnail'],
                    'outcomes': [
                        f"Understand the core ideas of {spec['title']}",
                        'Follow short lessons in a logical sequence',
                        'Apply the ideas in a small practical task',
                    ],
                    'target_audience': 'Venus Learning test learners and beginners in this topic.',
                    'prerequisites': 'No specialist prerequisite for this test course.',
                    'price': Decimal('0.00'),
                    'is_free': True,
                    'enrollment_open': True,
                    'status': 'approved',
                })
            lessons = LESSON_VIDEOS.get(spec['slug'], [])
            unit, _ = Unit.objects.update_or_create(
                course=course, title='Core lessons', defaults={'position': 0})
            # Keep the seeded curriculum exact on re-runs.
            course.units.exclude(pk=unit.pk).delete()
            wanted_titles = [title for title, _video_id, _duration in lessons]
            unit.lessons.exclude(title__in=wanted_titles).delete()
            for position, (title, video_id, duration) in enumerate(lessons):
                Lesson.objects.update_or_create(
                    unit=unit, title=title,
                    defaults={
                        'description': f'{title} — part {position + 1} of {spec["title"]}.',
                        'content': '',
                        'video_url': f'https://www.youtube.com/watch?v={video_id}',
                        'provider': 'youtube',
                        'provider_video_id': video_id,
                        'lesson_type': 'video',
                        'position': position,
                        'duration_seconds': duration,
                        'is_preview': position == 0,
                        'is_required': True,
                    })
            assessment = COURSE_ASSESSMENTS.get(spec['slug'])
            if assessment:
                for title, statement, input_format, output_format, test_cases in assessment['coding']:
                    Problem.objects.update_or_create(
                        course=course, title=title,
                        defaults={
                            'owner': instructor,
                            'statement': statement,
                            'input_format': input_format,
                            'output_format': output_format,
                            'test_cases': test_cases,
                        })
                quiz, _ = Quiz.objects.update_or_create(
                    course=course, title=f"{spec['title']} — Knowledge check",
                    defaults={
                        'unit': unit,
                        'lesson': None,
                        'owner': instructor,
                        'pass_percentage': 70,
                        'time_limit_minutes': 15,
                        'attempts_allowed': 3,
                        'is_final': False,
                    })
                for question, a, b, c, d, correct in assessment['quiz']:
                    Question.objects.update_or_create(
                        quiz=quiz, question=question,
                        defaults={
                            'option_a': a, 'option_b': b,
                            'option_c': c, 'option_d': d,
                            'correct_answer': correct,
                        })
                final_exam, _ = Quiz.objects.update_or_create(
                    course=course, is_final=True,
                    defaults={
                        'unit': None,
                        'lesson': None,
                        'title': f"{spec['title']} — Final Exam",
                        'owner': instructor,
                        'pass_percentage': 60,
                        'time_limit_minutes': 45,
                        'attempts_allowed': 3,
                    })
                for question, a, b, c, d, correct in assessment['final']:
                    Question.objects.update_or_create(
                        quiz=final_exam, question=question,
                        defaults={
                            'option_a': a, 'option_b': b,
                            'option_c': c, 'option_d': d,
                            'correct_answer': correct,
                        })
            courses.append(course)

            # Three enrolled learner ratings per course, rotating learners.
            for offset in range(3):
                learner = learners[(course_index * 3 + offset) % len(learners)]
                Enrollment.objects.get_or_create(learner=learner, course=course)
                Rating.objects.update_or_create(
                    course=course, learner=learner,
                    defaults={
                        'rating': 5 if (course_index + offset) % 3 else 4,
                        'review': REVIEW_TEXTS[(course_index + offset) % len(REVIEW_TEXTS)],
                    })



        # Varied enrolment progress, certificates and Deep Focus badges.
        # Ratings above already enrol each learner in several courses;
        # complete three courses per learner (with lesson progress) so
        # multiple certificates are supported, leave the rest in progress.
        seed_now = timezone.now()
        for learner_index, learner in enumerate(learners):
            enrolments = list(Enrollment.objects.filter(
                learner=learner, course__in=courses).order_by('course__title'))
            for enrolment_index, enrolment in enumerate(enrolments):
                lessons = list(Lesson.objects.filter(unit__course=enrolment.course).order_by('unit__position', 'position', 'id'))
                completed = enrolment_index < 3
                for lesson_index, lesson in enumerate(lessons):
                    duration = lesson.duration_seconds or 180
                    if completed:
                        watched = duration
                        percent = 100
                        completed_at = seed_now
                    else:
                        percent = 25 + ((learner_index + enrolment_index + lesson_index) % 4) * 15
                        watched = int(duration * percent / 100)
                        completed_at = None
                    LessonProgress.objects.update_or_create(
                        enrollment=enrolment, lesson=lesson,
                        defaults={
                            'progress': percent,
                            'watched_seconds': watched,
                            'duration_seconds': duration,
                            'watch_percentage': percent,
                            'resume_position_seconds': watched,
                            'completed_at': completed_at,
                        })
                enrolment.completed_at = seed_now if completed else None
                enrolment.save(update_fields=['completed_at'])
                if completed:
                    Certificate.objects.get_or_create(learner=learner, course=enrolment.course)
            # Both Deep Focus badge types, varied counts per learner.
            for target, wanted in ((30, 1 + (learner_index % 4)), (60, 1 + ((learner_index + 1) % 3))):
                existing = FocusSession.objects.filter(
                    learner=learner, target_minutes=target, status='completed').count()
                for _ in range(max(0, wanted - existing)):
                    FocusSession.objects.create(
                        learner=learner, target_minutes=target,
                        focused_seconds=target * 60, status='completed',
                        ended_at=seed_now)

        # Safin as a learner is seeded separately from the 10 sample
        # learners. The generic list above drives course ratings, contest
        # attempts, hackathon submissions and mentor-session students, so
        # keeping him out of it prevents any automatic event participation.
        # His instructor account (ihsafin512@gmail.com) is untouched; this
        # plus-alias account is only for learner-portal testing.
        safin_learner, safin_created = User.objects.get_or_create(
            email=SAFIN_LEARNER['email'],
            defaults={'full_name': SAFIN_LEARNER['full_name'], 'role': 'learner'})
        safin_learner.full_name = SAFIN_LEARNER['full_name']
        safin_learner.role = 'learner'
        safin_learner.title = SAFIN_LEARNER['title']
        safin_learner.bio = SAFIN_LEARNER['bio']
        safin_learner.expertise = SAFIN_LEARNER['expertise']
        safin_learner.profile_pic = f"/seed/learners/{SAFIN_LEARNER['image']}"
        safin_learner.is_verified = True
        safin_learner.is_active = True
        safin_learner.instructor_approved = False
        safin_learner.is_staff = False
        safin_learner.is_superuser = False
        # Supplied real-person profile, matching Safin/Rafin/Ema instructor
        # accounts: not tied to the demo-account login gate.
        safin_learner.is_demo_account = False
        safin_learner.points = SAFIN_LEARNER['points']
        safin_learner.current_streak = SAFIN_LEARNER['current_streak']
        if safin_created or options['reset_passwords']:
            safin_learner.set_password(PASSWORD)
        safin_learner.save()
        today = timezone.localdate()
        for offset in range(safin_learner.current_streak):
            DailyActivity.objects.get_or_create(
                user=safin_learner, day=today - timedelta(days=offset))

        courses_by_slug = {spec['slug']: course for spec, course in zip(COURSES, courses)}
        completed_courses = [courses_by_slug[slug]
                             for slug in SAFIN_LEARNER['completed_course_slugs']]
        in_progress_courses = [courses_by_slug[slug]
                               for slug in SAFIN_LEARNER['in_progress_course_slugs']]
        just_enrolled_courses = [courses_by_slug[slug]
                                 for slug in SAFIN_LEARNER['just_enrolled_course_slugs']]
        desired_courses = completed_courses + in_progress_courses + just_enrolled_courses
        # Re-seeding enforces the exact seeded enrolment/certificate set:
        # extra seeded-course enrolments (including any other Rafin/Ema
        # course), non-completed certificates and course ratings are removed.
        Enrollment.objects.filter(learner=safin_learner, course__in=courses).exclude(
            course__in=desired_courses).delete()
        Certificate.objects.filter(learner=safin_learner, course__in=courses).exclude(
            course__in=completed_courses).delete()
        Rating.objects.filter(learner=safin_learner, course__in=courses).delete()
        # He has not participated in any contest or hackathon. Remove any
        # such records if an existing Safin learner account is re-seeded;
        # deleting a hackathon submission also removes its judging/result
        # fields. The event seeding below only uses the sample learners.
        ContestAttempt.objects.filter(learner=safin_learner).delete()
        HackathonSubmission.objects.filter(learner=safin_learner).delete()

        def seed_safin_enrolment(course, *, enrolled_at, completed_at, percents):
            enrolment, _ = Enrollment.objects.get_or_create(
                learner=safin_learner, course=course)
            Enrollment.objects.filter(pk=enrolment.pk).update(
                enrolled_at=enrolled_at, completed_at=completed_at)
            enrolment.enrolled_at = enrolled_at
            enrolment.completed_at = completed_at
            lessons = list(Lesson.objects.filter(unit__course=course).order_by(
                'unit__position', 'position', 'id'))
            if percents is None:
                # Just enrolled: pending at zero progress, with no lesson
                # progress rows and no certificate.
                LessonProgress.objects.filter(enrollment=enrolment).delete()
                Certificate.objects.filter(learner=safin_learner, course=course).delete()
                return enrolment
            for lesson, percent in zip(lessons, percents):
                duration = lesson.duration_seconds or 180
                watched = int(duration * percent / 100)
                LessonProgress.objects.update_or_create(
                    enrollment=enrolment, lesson=lesson,
                    defaults={
                        'progress': percent,
                        'watched_seconds': watched,
                        'duration_seconds': duration,
                        'watch_percentage': percent,
                        'resume_position_seconds': watched,
                        'completed_at': completed_at if percent == 100 else None,
                    })
            return enrolment

        for index, course in enumerate(completed_courses):
            completed_at = seed_now - timedelta(days=70 - index * 7)
            seed_safin_enrolment(
                course,
                enrolled_at=completed_at - timedelta(days=35),
                completed_at=completed_at,
                percents=[100, 100, 100])
            certificate, _ = Certificate.objects.get_or_create(
                learner=safin_learner, course=course)
            Certificate.objects.filter(pk=certificate.pk).update(issued_at=completed_at)
        for index, course in enumerate(in_progress_courses):
            base_percent = 35 + index * 10
            seed_safin_enrolment(
                course,
                enrolled_at=seed_now - timedelta(days=35 - index * 5),
                completed_at=None,
                percents=[base_percent, min(base_percent + 10, 85),
                          min(base_percent + 20, 85)])
        for course in just_enrolled_courses:
            seed_safin_enrolment(
                course,
                enrolled_at=seed_now - timedelta(hours=1),
                completed_at=None,
                percents=None)

        for target, wanted in SAFIN_LEARNER['focus_badges'].items():
            existing = FocusSession.objects.filter(
                learner=safin_learner, target_minutes=target,
                status='completed').count()
            for badge_index in range(existing, wanted):
                ended_at = seed_now - timedelta(days=3 + badge_index * 4)
                focus_session = FocusSession.objects.create(
                    learner=safin_learner, target_minutes=target,
                    focused_seconds=target * 60, status='completed',
                    ended_at=ended_at)
                FocusSession.objects.filter(pk=focus_session.pk).update(
                    started_at=ended_at - timedelta(minutes=target))

        safin_wallet, _ = Wallet.objects.get_or_create(user=safin_learner)
        wallet_balance = Decimal(SAFIN_LEARNER['wallet_balance_bdt']).quantize(Decimal('0.01'))
        safin_wallet.balance = wallet_balance
        safin_wallet.save(update_fields=['balance', 'updated_at'])
        seed_top_up_note = 'Seed wallet top-up for Safin learner account.'
        seed_top_ups = list(WalletTransaction.objects.filter(
            user=safin_learner, kind='top_up', note=seed_top_up_note).order_by('id'))
        if seed_top_ups:
            seed_top_up = seed_top_ups[0]
            WalletTransaction.objects.filter(
                pk__in=[row.pk for row in seed_top_ups[1:]]).delete()
            seed_top_up.wallet = safin_wallet
            seed_top_up.status = 'completed'
            seed_top_up.amount = wallet_balance
            seed_top_up.fee_amount = Decimal('0.00')
            seed_top_up.deduction_amount = Decimal('0.00')
            seed_top_up.credited_amount = Decimal('0.00')
            seed_top_up.session = None
            seed_top_up.save()
        else:
            WalletTransaction.objects.create(
                wallet=safin_wallet, user=safin_learner, kind='top_up',
                status='completed', amount=wallet_balance, note=seed_top_up_note)

        # Contests and hackathons. Dates are relative to seed time so the
        # active/upcoming/ended states remain testable whenever Rafin runs it.
        admin, admin_created = User.objects.get_or_create(
            email='admin@venus-test.example',
            defaults={'full_name': 'Venus Test Admin', 'role': 'admin'})
        if not admin.is_demo_account and not admin_created:
            raise CommandError('Refusing to claim existing unflagged account admin@venus-test.example.')
        admin.full_name = 'Venus Test Admin'
        admin.role = 'admin'
        admin.title = 'Platform Administrator (test account)'
        admin.bio = 'Clearly marked Venus Learning test administrator for contest and hackathon setup.'
        admin.expertise = 'Contest administration, result publication, platform testing'
        admin.is_verified = True
        admin.is_active = True
        admin.is_staff = True
        admin.is_superuser = True
        admin.is_demo_account = True
        if admin_created or options['reset_passwords']:
            admin.set_password(PASSWORD)
        admin.save()

        # Standalone beginner problems for the learner Coding Problems
        # catalog. Problem.course is nullable and learners list all
        # problems, so these are not tied to a course enrolment. The model
        # has no example/constraint/starter-code fields; include those
        # sections in the statement rendered by the existing detail page.
        basic_problems = []
        for spec in BASIC_CODING_PROBLEMS:
            statement = (
                f"{spec['statement']}\n\n"
                f"Example\nInput:\n{spec['example_input']}"
                f"Output:\n{spec['example_output']}\n"
                f"Constraints\n{spec['constraints']}\n\n"
                f"Starter code (Python)\n{spec['starter_code']}")
            existing_problems = list(Problem.objects.filter(
                owner=admin, course__isnull=True, title=spec['title']).order_by('id'))
            if existing_problems:
                problem = existing_problems[0]
                Problem.objects.filter(
                    pk__in=[row.pk for row in existing_problems[1:]]).delete()
                problem.statement = statement
                problem.input_format = spec['input_format']
                problem.output_format = spec['output_format']
                problem.test_cases = spec['test_cases']
                problem.save()
            else:
                problem = Problem.objects.create(
                    owner=admin, course=None, title=spec['title'],
                    statement=statement, input_format=spec['input_format'],
                    output_format=spec['output_format'],
                    test_cases=spec['test_cases'])
            basic_problems.append(problem)

        now = timezone.now()
        windows = {
            'active': (now - timedelta(days=1), now + timedelta(days=6)),
            'upcoming': (now + timedelta(days=7), now + timedelta(days=14)),
            'ended': (now - timedelta(days=14), now - timedelta(days=7)),
        }
        # The judge-ready hackathon ended more recently than the ended contest.
        hackathon_windows = {
            'active': (now - timedelta(days=2), now + timedelta(days=5)),
            'upcoming': (now + timedelta(days=7), now + timedelta(days=14)),
            'ended': (now - timedelta(days=10), now - timedelta(days=3)),
        }
        events = []
        for spec in EVENTS:
            starts_at, ends_at = (hackathon_windows if spec['event_type'] == 'hackathon' else windows)[spec['state']]
            event, _ = Contest.objects.update_or_create(
                title=spec['title'], event_type=spec['event_type'],
                defaults={
                    'description': spec['description'],
                    'poster_url': spec['poster_url'],
                    'participation_details': spec['participation_details'],
                    'starts_at': starts_at,
                    'ends_at': ends_at,
                    'prize': spec['prize'],
                    'prizes': spec['prizes'],
                    'owner': admin,
                    'questions': spec['questions'],
                    'result_published': spec['slug'] == 'english-and-presentation-sprint',
                    'result_announcement': (
                        'Test result published. See the leaderboard for ranks and prize labels.'
                        if spec['slug'] == 'english-and-presentation-sprint' else ''),
                    'result_url': '',
                })
            # Re-seeding must not leave a stale judge handoff on the
            # judge-ready hackathon; the judge should score/rank/send it.
            if spec['slug'] in ('build-for-bangladesh-hackathon', 'smart-campus-solutions-hackathon') and not event.judge_result_submitted_at and not event.result_published:
                event.judge_result_announcement = ''
                event.judge_result_submitted_by = None
                event.judge_result_submitted_at = None
                event.result_published = False
                event.result_published_by = None
                event.result_published_at = None
                event.save(update_fields=[
                    'judge_result_announcement', 'judge_result_submitted_by',
                    'judge_result_submitted_at', 'result_published',
                    'result_published_by', 'result_published_at'])
            events.append(event)

            if spec['event_type'] == 'contest' and spec['state'] in ('active', 'ended'):
                attempt_count = 8 if spec['state'] == 'active' else 10
                for index, learner in enumerate(learners[:attempt_count]):
                    answers = {}
                    score = 0
                    # Deterministic varied scores: first learners score highest.
                    correct_wanted = max(1, len(spec['questions']) - (index % 4))
                    for q_index, question in enumerate(spec['questions']):
                        answer = question['correct_answer'] if q_index < correct_wanted else (
                            'a' if question['correct_answer'] != 'a' else 'b')
                        answers[question['id']] = answer
                        score += answer == question['correct_answer']
                    ContestAttempt.objects.update_or_create(
                        contest=event, learner=learner,
                        defaults={
                            'score': score,
                            'total': len(spec['questions']),
                            'percentage': score * 100 / len(spec['questions']),
                            'answers': answers,
                            'result_accepted': True,
                            'risk_score': None,
                            'chance_number': None,
                        })
            if spec['event_type'] == 'hackathon' and spec['state'] in ('active', 'ended'):
                submission_count = 10 if spec['state'] == 'ended' else 6
                for index, learner in enumerate(learners[:submission_count], start=1):
                    github = f"https://github.com/venus-learning-test/{spec['slug']}-learner-{index:02d}"
                    pdf = f"https://example.com/venus-test/{spec['slug']}-learner-{index:02d}.pdf"
                    HackathonSubmission.objects.update_or_create(
                        contest=event, learner=learner,
                        defaults={
                            'project_title': f"{spec['title']} Project {index:02d}",
                            'description': (
                                f"Test submission {index:02d} for {spec['title']}. "
                                f"GitHub repository: {github} "
                                f"PDF/project document: {pdf} "
                                'Includes problem statement, solution overview, setup notes and demo summary.'),
                            'project_url': github,
                            'status': 'submitted',
                            # Preserve any judge score/rank/feedback on
                            # re-seed; only project content is refreshed.
                        })

        # Final guard: event seeding above uses only sample learners, and
        # Safin the learner must finish with no contest/hackathon records.
        ContestAttempt.objects.filter(learner=safin_learner).delete()
        HackathonSubmission.objects.filter(learner=safin_learner).delete()

        # Completed mentor sessions with participant ratings/feedback.
        # These SessionRating rows are the only source of Mentor Hiring
        # ratings; course Rating rows above remain separate. Idempotent:
        # one seeded completed session per mentor, rotating sample learners.
        mentor_feedback = [
            'Clear explanations and practical next steps.',
            'Patient, well prepared, and easy to follow.',
            'Helped me solve the exact problem I brought.',
            'Great examples and useful feedback on my work.',
        ]
        seeded_session_ratings = 0
        for mentor_index, mentor in enumerate(instructors.values()):
            learner = learners[mentor_index % len(learners)]
            profile = MentorProfile.objects.get(user=mentor)
            topic = f'Seed mentor session: {profile.topics.split(",")[0].strip() or mentor.expertise.split(",")[0].strip()}'
            scheduled_at = now - timedelta(days=mentor_index + 2)
            session, _ = MentorSession.objects.update_or_create(
                student=learner, mentor=mentor, topic=topic,
                defaults={
                    'mentor_profile': profile,
                    'source': 'browse',
                    'duration_hours': 1,
                    'hourly_rate': profile.hourly_rate,
                    'pricing_type': 'hourly',
                    'total_fee': profile.hourly_rate,
                    'scheduled_at': scheduled_at,
                    'started_at': scheduled_at,
                    'ended_at': scheduled_at + timedelta(hours=1),
                    'meet_link': 'https://meet.google.com/venus-test-session',
                    'status': 'completed',
                    'payment_status': 'paid',
                    'paid_at': scheduled_at + timedelta(hours=1),
                })
            SessionRating.objects.update_or_create(
                session=session,
                defaults={
                    'student': learner,
                    'mentor': mentor,
                    'rating': 5 if mentor_index % 3 else 4,
                    'comment': mentor_feedback[mentor_index % len(mentor_feedback)],
                })
            seeded_session_ratings += 1

        # Rafin and Ema each get many completed, highly rated sessions.
        # Their wallet credits mirror mentor_views.pay(): full fee credited,
        # no platform deduction until withdrawal. Transactions are keyed by
        # session+kind so re-seeding is idempotent, and an existing larger
        # real wallet balance is preserved rather than overwritten.
        for email, extra_sessions in EXTRA_MENTOR_SESSIONS.items():
            mentor = instructors[email]
            profile = MentorProfile.objects.get(user=mentor)
            for index, (topic, duration, rating, comment) in enumerate(extra_sessions):
                learner = learners[(index + (3 if email == 'ema189@gmail.com' else 0)) % len(learners)]
                scheduled_at = now - timedelta(days=20 + index * 3)
                total_fee = profile.hourly_rate * duration
                session, _ = MentorSession.objects.update_or_create(
                    student=learner, mentor=mentor, topic=topic,
                    defaults={
                        'mentor_profile': profile,
                        'source': 'browse',
                        'duration_hours': duration,
                        'hourly_rate': profile.hourly_rate,
                        'pricing_type': 'hourly',
                        'total_fee': total_fee,
                        'scheduled_at': scheduled_at,
                        'started_at': scheduled_at,
                        'ended_at': scheduled_at + timedelta(hours=duration),
                        'meet_link': 'https://meet.google.com/venus-test-session',
                        'status': 'completed',
                        'payment_status': 'paid',
                        'paid_at': scheduled_at + timedelta(hours=duration),
                    })
                SessionRating.objects.update_or_create(
                    session=session,
                    defaults={
                        'student': learner,
                        'mentor': mentor,
                        'rating': rating,
                        'comment': comment,
                    })
                seeded_session_ratings += 1

            wallet, _ = Wallet.objects.get_or_create(user=mentor)
            seeded_topics = [topic for topic, _duration, _rating, _comment in extra_sessions]
            seeded_sessions = MentorSession.objects.filter(mentor=mentor).filter(
                topic__in=seeded_topics) | MentorSession.objects.filter(
                mentor=mentor, topic__startswith='Seed mentor session:')
            seeded_credit_total = Decimal('0.00')
            for session in seeded_sessions.distinct():
                fee = session.total_fee
                seeded_credit_total += fee
                WalletTransaction.objects.update_or_create(
                    session=session, kind='mentor_credit',
                    defaults={
                        'wallet': wallet,
                        'user': mentor,
                        'status': 'credited',
                        'amount': fee,
                        'fee_amount': fee,
                        'deduction_amount': Decimal('0.00'),
                        'credited_amount': fee,
                        'note': f'Session earning for "{session.topic}" — full fee credited.',
                    })
            if wallet.balance < seeded_credit_total:
                wallet.balance = seeded_credit_total
                wallet.save(update_fields=['balance', 'updated_at'])

        lesson_count = Lesson.objects.filter(unit__course__in=courses).count()
        rating_count = Rating.objects.filter(course__in=courses).count()
        categories = sorted({course.category for course in courses})
        all_seed_learners = learners + [safin_learner]
        self.stdout.write(self.style.SUCCESS(
            'Instructor/mentor test setup ready: '
            f'{len(instructors)} instructors, '
            f'{MentorProfile.objects.filter(user__in=instructors.values(), is_available=True).count()} available mentor profiles, '
            f'1 judge ({JUDGE["email"]}), {len(courses)} courses, '
            f'{len(categories)} categories, {lesson_count} video lessons, '
            f'{rating_count} course ratings, {Problem.objects.filter(course__in=courses).count() + len(basic_problems)} coding problems '
            f'({Problem.objects.filter(course__in=courses).count()} course problems + {len(basic_problems)} basic standalone problems), '
            f"{Quiz.objects.filter(course__in=courses, is_final=False).count()} quizzes, "
            f"{Quiz.objects.filter(course__in=courses, is_final=True).count()} final exams, "
            f'{seeded_session_ratings} mentor session ratings, {len(learners)} sample test learners plus Safin learner ({SAFIN_LEARNER["email"]}), '
            f"{Contest.objects.filter(event_type='contest', title__in=[e['title'] for e in EVENTS]).count()} contests, "
            f"{Contest.objects.filter(event_type='hackathon', title__in=[e['title'] for e in EVENTS]).count()} hackathons, "
            f'{ContestAttempt.objects.filter(contest__in=events).count()} contest attempts, '
            f'{HackathonSubmission.objects.filter(contest__in=events).count()} hackathon submissions, '
            f'{Enrollment.objects.filter(learner__in=all_seed_learners, course__in=courses).count()} learner enrolments, '
            f'{Certificate.objects.filter(learner__in=all_seed_learners, course__in=courses).count()} certificates, '
            f"{FocusSession.objects.filter(learner__in=all_seed_learners, target_minutes=30, status='completed').count()} 30-min Deep Focus badges, "
            f"{FocusSession.objects.filter(learner__in=all_seed_learners, target_minutes=60, status='completed').count()} 60-min Deep Focus badges, "
            f'Safin learner wallet BDT {safin_wallet.balance}, '
            f'{ContestAttempt.objects.filter(learner=safin_learner).count()} Safin contest attempts, '
            f'{HackathonSubmission.objects.filter(learner=safin_learner).count()} Safin hackathon submissions. '
            f'Removed {removed_courses} existing courses. '
            f'Shared test password: {PASSWORD}. '
            'Enabled only while DEBUG=true and ENABLE_DEMO_ACCOUNTS=true.'))
