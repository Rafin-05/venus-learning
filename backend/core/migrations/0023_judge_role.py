from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('core', '0022_contest_hackathon_types')]
    operations = [
        migrations.AlterField(model_name='user', name='role', field=models.CharField(choices=[('learner', 'Learner'), ('instructor', 'Instructor'), ('judge', 'Judge'), ('admin', 'Admin')], default='learner', max_length=20)),
        migrations.AddField(model_name='course', name='approved_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='course', name='approved_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='approved_courses', to=settings.AUTH_USER_MODEL)),
        migrations.AddField(model_name='contest', name='judge_result_announcement', field=models.TextField(blank=True)),
        migrations.AddField(model_name='contest', name='judge_result_submitted_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='contest', name='judge_result_submitted_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='submitted_hackathon_results', to=settings.AUTH_USER_MODEL)),
        migrations.AddField(model_name='contest', name='result_published_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='contest', name='result_published_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='published_event_results', to=settings.AUTH_USER_MODEL)),
        migrations.AddField(model_name='hackathonsubmission', name='judge_feedback', field=models.TextField(blank=True)),
        migrations.AddField(model_name='hackathonsubmission', name='judge_rank', field=models.PositiveIntegerField(blank=True, null=True)),
        migrations.AddField(model_name='hackathonsubmission', name='judge_score', field=models.PositiveSmallIntegerField(blank=True, null=True)),
        migrations.AddField(model_name='hackathonsubmission', name='judged_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='hackathonsubmission', name='judged_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='judged_hackathon_submissions', to=settings.AUTH_USER_MODEL)),
    ]
