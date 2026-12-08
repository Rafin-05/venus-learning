"""Instructor course delete (DELETE /api/courses/<id>/).

The endpoint itself already exists — CourseViewSet.destroy, owner-only via
require_editor — so these tests pin that behaviour for the My courses
Delete button: the owning instructor can delete any of their own courses
(draft or approved), the delete cascades to the course's content, and
anyone else is refused.
"""
from .models import Course, Enrollment, Lesson, Quiz, Unit
from .test_acceptance import AcceptanceBase


class CourseDeleteTests(AcceptanceBase):
    def delete(self, course_id, user):
        self.auth(user)
        return self.client.delete(f'/api/courses/{course_id}/')

    def test_owner_can_delete_own_draft(self):
        draft = self.course_for(self.instructor, 'Draft to delete', 'draft')
        r = self.delete(draft.id, self.instructor)
        self.assertEqual(r.status_code, 204, r.data)
        self.assertFalse(Course.objects.filter(pk=draft.id).exists())

    def test_owner_can_delete_own_approved_course_and_content_cascades(self):
        course_id = self.course.id
        r = self.delete(course_id, self.instructor)
        self.assertEqual(r.status_code, 204, r.data)
        self.assertFalse(Course.objects.filter(pk=course_id).exists())
        self.assertFalse(Unit.objects.filter(course_id=course_id).exists())
        self.assertFalse(Lesson.objects.filter(unit__course_id=course_id).exists())
        self.assertFalse(Quiz.objects.filter(course_id=course_id).exists())
        self.assertFalse(Enrollment.objects.filter(course_id=course_id).exists())

    def test_other_instructor_cannot_delete(self):
        other = self.user('other@example.test', role='instructor', is_verified=True, instructor_approved=True)
        r = self.delete(self.course.id, other)
        self.assertEqual(r.status_code, 403, r.data)
        self.assertTrue(Course.objects.filter(pk=self.course.id).exists())

    def test_learner_cannot_delete(self):
        r = self.delete(self.course.id, self.learner)
        self.assertEqual(r.status_code, 403, r.data)
        self.assertTrue(Course.objects.filter(pk=self.course.id).exists())
