from decimal import Decimal

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .mentor_models import Wallet
from .models import Course, Enrollment, Lesson, LessonProgress, Quiz, QuizAttempt, Rating, Unit, User


class InstructorDashboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.instructor = User.objects.create_user(
            "instructor@dashboard.test", "SafePass123!", full_name="Instructor",
            role="instructor", is_verified=True, instructor_approved=True,
        )
        self.other = User.objects.create_user(
            "other@dashboard.test", "SafePass123!", full_name="Other",
            role="instructor", is_verified=True, instructor_approved=True,
        )
        self.learners = [
            User.objects.create_user(
                f"learner{index}@dashboard.test", "SafePass123!",
                full_name=f"Learner {index}", is_verified=True,
            )
            for index in range(3)
        ]
        self.course = Course.objects.create(
            title="Python Basics", description="Learn Python", instructor=self.instructor,
            status="approved", thumbnail="https://example.com/python.png",
        )
        self.other_course = Course.objects.create(
            title="Private Course", description="Not mine", instructor=self.other,
            status="approved",
        )
        unit = Unit.objects.create(course=self.course, title="Basics")
        lesson = Lesson.objects.create(unit=unit, title="Variables")

        now = timezone.now()
        completed = Enrollment.objects.create(
            learner=self.learners[0], course=self.course, completed_at=now,
        )
        in_progress = Enrollment.objects.create(learner=self.learners[1], course=self.course)
        Enrollment.objects.create(learner=self.learners[2], course=self.course)
        Enrollment.objects.create(learner=self.learners[0], course=self.other_course)
        Enrollment.objects.filter(pk=completed.pk).update(enrolled_at=now)
        Enrollment.objects.filter(pk=in_progress.pk).update(enrolled_at=now)
        LessonProgress.objects.create(enrollment=in_progress, lesson=lesson, progress=40)
        Rating.objects.create(course=self.course, learner=self.learners[0], rating=5)
        Rating.objects.create(course=self.course, learner=self.learners[1], rating=3)
        Rating.objects.create(course=self.other_course, learner=self.learners[0], rating=1)
        quiz = Quiz.objects.create(course=self.course, title="Variables quiz", owner=self.instructor)
        QuizAttempt.objects.create(
            learner=self.learners[1], quiz=quiz, score=4, total=5, percentage=Decimal("80.00"),
        )
        Wallet.objects.create(user=self.instructor, balance=Decimal("1250.50"))

    def test_dashboard_uses_only_the_instructors_real_records(self):
        self.client.force_authenticate(user=self.instructor)
        response = self.client.get("/api/dashboard/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["courses"], 1)
        self.assertEqual(response.data["students"], 3)
        self.assertEqual(response.data["enrollments"], 3)
        self.assertEqual(response.data["completed_enrollments"], 1)
        self.assertEqual(response.data["completion_rate"], 33.3)
        self.assertEqual(response.data["average_rating"], 4.0)
        self.assertEqual(response.data["reviews"], 2)
        self.assertEqual(response.data["wallet_balance"], "1250.50")
        self.assertEqual(
            response.data["learner_progress"],
            {"completed": 1, "in_progress": 1, "not_started": 1},
        )
        self.assertEqual(len(response.data["enrollment_trend"]), 6)
        self.assertEqual(response.data["enrollment_trend"][-1]["enrollments"], 3)
        self.assertEqual(response.data["course_performance"][0]["title"], "Python Basics")
        self.assertEqual(response.data["course_performance"][0]["completion_rate"], 33.3)
        self.assertEqual(
            {item["type"] for item in response.data["recent_activity"]},
            {"enrollment", "rating", "quiz"},
        )
        self.assertNotIn(
            "Private Course",
            {item["course_title"] for item in response.data["recent_activity"]},
        )
