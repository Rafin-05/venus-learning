"""Coding problems created from a course curriculum (migration 0025).

A problem created inside a course's curriculum carries that course, so
the creation flow can list "coding problems in this course" and filter
them with ?course=. Problems created without a course (the standalone
problem bank) keep working exactly as before.
"""
from .models import Problem
from .test_acceptance import AcceptanceBase

TEST_CASES = [{'input': '1 2', 'output': '3'}]


def problem_body(**overrides):
    body = {
        'title': 'Add two numbers',
        'statement': 'Read two integers and print their sum.',
        'input_format': 'Two space-separated integers.',
        'output_format': 'One integer, the sum.',
        'test_cases': TEST_CASES,
    }
    body.update(overrides)
    return body


class ProblemCourseTests(AcceptanceBase):
    def test_instructor_creates_a_problem_linked_to_their_course(self):
        course = self.course_for(self.instructor, 'Python Foundations', 'draft')
        r = self.post('/api/problems/', problem_body(course=course.id), user=self.instructor)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['course'], course.id)
        self.assertEqual(r.data['owner'], self.instructor.id)
        self.assertTrue(Problem.objects.filter(id=r.data['id'], course=course).exists())

    def test_course_filter_lists_only_that_courses_problems(self):
        course = self.course_for(self.instructor, 'Python Foundations', 'draft')
        other = self.course_for(self.instructor, 'Other Course', 'draft')
        linked = self.post('/api/problems/', problem_body(course=course.id), user=self.instructor)
        unlinked = self.post('/api/problems/', problem_body(title='Bank problem'), user=self.instructor)
        other_course = self.post('/api/problems/', problem_body(title='Other course problem', course=other.id), user=self.instructor)
        self.assertEqual(linked.status_code, 201, linked.data)
        self.assertEqual(unlinked.status_code, 201, unlinked.data)
        self.assertEqual(other_course.status_code, 201, other_course.data)
        self.auth(self.instructor)
        r = self.client.get(f'/api/problems/?course={course.id}')
        self.assertEqual(r.status_code, 200, r.data)
        ids = [row['id'] for row in (r.data if isinstance(r.data, list) else r.data.get('results', []))]
        self.assertEqual(ids, [linked.data['id']])

    def test_problem_without_a_course_still_creates(self):
        r = self.post('/api/problems/', problem_body(), user=self.instructor)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIsNone(r.data['course'])

    def test_learner_cannot_create_a_problem(self):
        course = self.course_for(self.instructor, 'Python Foundations', 'draft')
        r = self.post('/api/problems/', problem_body(course=course.id), user=self.learner)
        self.assertEqual(r.status_code, 403, r.data)
