import uuid

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import Certificate, Course, User


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class VerifyCertificateTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.learner = User.objects.create_user(
            "learner@example.test", "TestPass-2026!", full_name="Learner One", is_verified=True
        )
        self.instructor = User.objects.create_user(
            "teacher@example.test", "TestPass-2026!", full_name="Dr. Elena Marquez",
            role="instructor", is_verified=True,
        )
        self.course = Course.objects.create(
            title="Introduction to Machine Learning", description="Description",
            instructor=self.instructor, status="approved",
        )
        self.certificate = Certificate.objects.create(learner=self.learner, course=self.course)

    def test_valid_number_returns_public_details_without_login(self):
        response = self.client.get(f"/api/certificates/verify/?no={self.certificate.certificate_no}")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["valid"])
        self.assertEqual(data["learner_name"], "Learner One")
        self.assertEqual(data["course_title"], "Introduction to Machine Learning")
        self.assertEqual(data["instructor_name"], "Dr. Elena Marquez")
        self.assertEqual(data["certificate_no"], str(self.certificate.certificate_no))
        self.assertIn("issued_at", data)
        # Nothing but the certificate's public details may leak.
        self.assertNotIn("email", data)
        self.assertNotIn("learner", data)

    def test_unknown_number_is_not_found(self):
        response = self.client.get(f"/api/certificates/verify/?no={uuid.uuid4()}")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.json()["valid"])

    def test_malformed_number_is_not_found(self):
        response = self.client.get("/api/certificates/verify/?no=not-a-number")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.json()["valid"])

    def test_missing_number_is_not_found(self):
        response = self.client.get("/api/certificates/verify/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.json()["valid"])
