
from datetime import timedelta

from django.db import models, transaction
from django.utils import timezone


class LearningStreak(models.Model):
    student = models.OneToOneField(
        "core.Student",
        on_delete=models.CASCADE,
        related_name="learning_streak",
    )

    current_streak = models.PositiveIntegerField(default=0)
    longest_streak = models.PositiveIntegerField(default=0)

    last_activity_date = models.DateField(
        null=True,
        blank=True,
    )

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Learning Streak"
        verbose_name_plural = "Learning Streaks"

    def __str__(self):
        return (
            f"{self.student.admission_number}: "
            f"{self.current_streak} day streak"
        )


class LearningActivity(models.Model):
    student = models.ForeignKey(
        "core.Student",
        on_delete=models.CASCADE,
        related_name="learning_activities",
    )

    activity_date = models.DateField(db_index=True)

    activity_type = models.CharField(
        max_length=40,
        default="ASSIGNMENT_SUBMISSION",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-activity_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "activity_date"],
                name="unique_student_learning_activity_per_day",
            )
        ]

    def __str__(self):
        return (
            f"{self.student.admission_number} - "
            f"{self.activity_date}"
        )


@transaction.atomic
def record_learning_activity(student):
    """
    Record one learning activity per student per Nairobi-local day.

    Multiple activities on the same day count as one streak day.
    """

    today = timezone.localdate()

    streak, _ = LearningStreak.objects.get_or_create(
        student=student,
    )

    streak = LearningStreak.objects.select_for_update().get(
        pk=streak.pk,
    )

    activity, created = LearningActivity.objects.get_or_create(
        student=student,
        activity_date=today,
        defaults={
            "activity_type": "ASSIGNMENT_SUBMISSION",
        },
    )

    if not created:
        return streak

    last_date = streak.last_activity_date

    if last_date is None:
        new_streak = 1

    elif today == last_date:
        new_streak = streak.current_streak

    elif today == last_date + timedelta(days=1):
        new_streak = streak.current_streak + 1

    elif today > last_date:
        new_streak = 1

    else:
        return streak

    streak.current_streak = new_streak
    streak.longest_streak = max(
        streak.longest_streak,
        new_streak,
    )
    streak.last_activity_date = today

    streak.save(
        update_fields=[
            "current_streak",
            "longest_streak",
            "last_activity_date",
            "updated_at",
        ]
    )

    return streak
