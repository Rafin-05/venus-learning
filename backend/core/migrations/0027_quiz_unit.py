from django.db import migrations, models
import django.db.models.deletion


def backfill_quiz_units(apps, schema_editor):
    Quiz = apps.get_model('core', 'Quiz')
    for quiz in Quiz.objects.filter(unit__isnull=True, lesson__isnull=False, is_final=False).select_related('lesson'):
        quiz.unit_id = quiz.lesson.unit_id
        quiz.save(update_fields=['unit'])


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0026_card_top_up_learner_withdrawal_course_purchase'),
    ]

    operations = [
        migrations.AddField(
            model_name='quiz',
            name='unit',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='quizzes', to='core.unit'),
        ),
        migrations.RunPython(backfill_quiz_units, migrations.RunPython.noop),
    ]
