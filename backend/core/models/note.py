
from django.conf import settings
from django.db import models


class Note(models.Model):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"

    STATUS_CHOICES = [
        (DRAFT, "Draft"),
        (PUBLISHED, "Published"),
    ]

    school = models.ForeignKey(
        "core.School",
        on_delete=models.CASCADE,
        related_name="learning_notes",
    )
    classroom = models.ForeignKey(
        "core.ClassRoom",
        on_delete=models.CASCADE,
        related_name="learning_notes",
    )
    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="created_learning_notes",
    )

    title = models.CharField(max_length=200)
    subject = models.CharField(max_length=100)
    content = models.TextField(blank=True, default="")
    attachment = models.FileField(
        upload_to="class_notes/%Y/%m/",
        blank=True,
        null=True,
    )

    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default=DRAFT,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} - {self.classroom}"
