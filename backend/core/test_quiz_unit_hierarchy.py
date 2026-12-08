"""Course-builder hierarchy: quizzes live in units; one final exam per course."""
from .models import Quiz, Unit
from .test_acceptance import AcceptanceBase


QUESTION = {
    'question': 'One?', 'option_a': 'yes', 'option_b': 'no',
    'option_c': 'x', 'option_d': 'y', 'correct_answer': 'a',
}


class QuizUnitHierarchyTests(AcceptanceBase):
    def payload(self, **extra):
        return {
            'course': self.course.id, 'title': 'Unit check',
            'pass_percentage': 60, 'questions': [QUESTION], **extra,
        }

    def test_regular_quiz_can_belong_to_a_unit_and_its_lesson(self):
        response = self.post(
            '/api/quizzes/',
            self.payload(unit=self.unit.id, lesson=self.video.id),
            user=self.instructor,
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['unit'], self.unit.id)
        self.assertEqual(response.data['lesson'], self.video.id)
        self.assertFalse(response.data['is_final'])

    def test_quiz_rejects_unit_from_another_course(self):
        other_unit = Unit.objects.create(course=self.pending, title='Other unit')
        response = self.post(
            '/api/quizzes/', self.payload(unit=other_unit.id), user=self.instructor,
        )
        self.assertEqual(response.status_code, 400)

    def test_quiz_rejects_lesson_outside_its_unit(self):
        other_unit = Unit.objects.create(course=self.course, title='Second unit', position=1)
        response = self.post(
            '/api/quizzes/',
            self.payload(unit=other_unit.id, lesson=self.video.id),
            user=self.instructor,
        )
        self.assertEqual(response.status_code, 400)

    def test_final_exam_is_course_level_only_and_unique(self):
        response = self.post(
            '/api/quizzes/',
            self.payload(title='Final', is_final=True, unit=self.unit.id),
            user=self.instructor,
        )
        self.assertEqual(response.status_code, 400)

        response = self.post(
            '/api/quizzes/',
            self.payload(title='Final', is_final=True, unit=None, lesson=None),
            user=self.instructor,
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertIsNone(response.data['unit'])
        self.assertIsNone(response.data['lesson'])

        response = self.post(
            '/api/quizzes/',
            self.payload(title='Second final', is_final=True, unit=None, lesson=None),
            user=self.instructor,
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Quiz.objects.filter(course=self.course, is_final=True).count(), 1)
