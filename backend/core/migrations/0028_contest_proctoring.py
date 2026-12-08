from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0027_quiz_unit'),
    ]

    operations = [
        migrations.AlterField(
            model_name='proctoredexamsession',
            name='course',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='proctored_sessions', to='core.course'),
        ),
        migrations.AlterField(
            model_name='proctoredexamsession',
            name='quiz',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='proctored_sessions', to='core.quiz'),
        ),
        migrations.AddField(
            model_name='proctoredexamsession',
            name='contest',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='proctored_sessions', to='core.contest'),
        ),
        migrations.AddField(
            model_name='proctoredexamsession',
            name='contest_attempt',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='proctored_sessions', to='core.contestattempt'),
        ),
        migrations.AddConstraint(
            model_name='proctoredexamsession',
            constraint=models.CheckConstraint(
                condition=(
                    models.Q(('contest__isnull', True), ('course__isnull', False), ('quiz__isnull', False))
                    | models.Q(('contest__isnull', False), ('course__isnull', True), ('quiz__isnull', True))
                ),
                name='proctor_session_one_target',
            ),
        ),
    ]
