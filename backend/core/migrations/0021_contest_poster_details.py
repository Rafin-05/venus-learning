from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0020_quiz_monitoring_options'),
    ]

    operations = [
        migrations.AddField(
            model_name='contest',
            name='poster_url',
            field=models.URLField(blank=True),
        ),
        migrations.AddField(
            model_name='contest',
            name='participation_details',
            field=models.TextField(blank=True),
        ),
        migrations.AlterField(
            model_name='uploadedasset',
            name='purpose',
            field=models.CharField(choices=[('avatar', 'Avatar'), ('thumbnail', 'Course thumbnail'), ('contest_poster', 'Contest poster'), ('document', 'Document')], max_length=20),
        ),
    ]
