
from django.conf import settings
from django.db import models


class Assignment(models.Model):
    STATUS_CHOICES = [
        ("DRAFT", "Draft"),
        ("PUBLISHED", "Published"),
    ]

    school = models.ForeignKey(
        "core.School",
        on_delete=models.CASCADE,
        related_name="assignments",
    )

    classroom = models.ForeignKey(
        "core.ClassRoom",
        on_delete=models.CASCADE,
        related_name="assignments",
    )

    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="created_assignments",
    )

    title = models.CharField(max_length=200)

    instructions = models.TextField()

    # Each question can contain:
    # id, question, type, options and marks.
    questions = models.JSONField(default=list, blank=True)

    total_marks = models.PositiveIntegerField(default=100)

    due_date = models.DateTimeField(
        null=True,
        blank=True,
    )

    allow_late_submission = models.BooleanField(default=False)

    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default="DRAFT",
        db_index=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class AssignmentSubmission(models.Model):
    STATUS_CHOICES = [
        ("SUBMITTED", "Submitted"),
        ("GRADED", "Graded"),
    ]

    assignment = models.ForeignKey(
        Assignment,
        on_delete=models.CASCADE,
        related_name="submissions",
    )

    student = models.ForeignKey(
        "core.Student",
        on_delete=models.CASCADE,
        related_name="assignment_submissions",
    )

    # Answers are stored as JSON:
    # {"question_id": "student answer"}
    answers = models.JSONField(default=dict, blank=True)

    submitted_at = models.DateTimeField(auto_now_add=True)

    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default="SUBMITTED",
    )

    marks_awarded = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    feedback = models.TextField(blank=True)

    graded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="graded_assignment_submissions",
    )

    graded_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-submitted_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["assignment", "student"],
                name="unique_assignment_submission_per_student",
            )
        ]

    def __str__(self):
        return (
            f"{self.student.admission_number} - "
            f"{self.assignment.title}"
        )
