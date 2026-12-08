from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0028_contest_proctoring'),
    ]

    operations = [
        migrations.AddField(
            model_name='quizattempt',
            name='result_accepted',
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name='quizattempt',
            name='risk_score',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='quizattempt',
            name='chance_number',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='contestattempt',
            name='result_accepted',
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name='contestattempt',
            name='risk_score',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='contestattempt',
            name='chance_number',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        # Rejected monitored chances are retained, so one learner can have
        # several contest attempts. Exactly one accepted attempt is enforced
        # transactionally in the submit view (MySQL lacks partial uniques).
        migrations.RemoveConstraint(
            model_name='contestattempt',
            name='unique_contest_attempt',
        ),
        migrations.AlterField(
            model_name='proctoredexamsession',
            name='status',
            field=models.CharField(
                choices=[
                    ('active', 'Active'),
                    ('completed', 'Completed'),
                    ('flagged', 'Result not accepted (risk 60+)'),
                    ('reviewed', 'Reviewed'),
                ],
                default='active',
                max_length=20,
            ),
        ),
    ]
