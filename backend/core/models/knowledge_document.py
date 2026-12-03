
from django.conf import settings
from django.db import models

from .school import School


class KnowledgeDocument(models.Model):
    """
    Stores CBC curriculum resources and school-specific learning materials.
    A null school means the resource is shared across schools.
    """

    GRADE_CHOICES = [
        ("ALL", "All Grades"),
        ("PP1", "Pre-Primary 1"),
        ("PP2", "Pre-Primary 2"),
        ("G1", "Grade 1"),
        ("G2", "Grade 2"),
        ("G3", "Grade 3"),
        ("G4", "Grade 4"),
        ("G5", "Grade 5"),
        ("G6", "Grade 6"),
    ]

    LEARNING_AREA_CHOICES = [
        ("ALL", "All Learning Areas"),
        ("MATH", "Mathematics"),
        ("ENG", "English"),
        ("KIS", "Kiswahili"),
        ("SCI", "Science and Technology"),
        ("SST", "Social Studies"),
        ("CRE", "Christian Religious Education"),
        ("CA", "Creative Arts"),
        ("AGR", "Agriculture"),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    content = models.TextField()

    school = models.ForeignKey(
        School,
        on_delete=models.CASCADE,
        related_name="knowledge_documents",
        null=True,
        blank=True,
    )

    grade = models.CharField(
        max_length=10,
        choices=GRADE_CHOICES,
        default="ALL",
        db_index=True,
    )

    learning_area = models.CharField(
        max_length=10,
        choices=LEARNING_AREA_CHOICES,
        default="ALL",
        db_index=True,
    )

    topic = models.CharField(max_length=255, blank=True)

    source = models.CharField(max_length=500, blank=True)

    is_published = models.BooleanField(default=False, db_index=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_knowledge_documents",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [
            models.Index(
                fields=["school", "grade", "learning_area", "is_published"],
                name="knowledge_scope_idx",
            ),
        ]

    def __str__(self):
        return self.title


class KnowledgeChunk(models.Model):
    """
    A searchable section of a knowledge document.

    Embeddings are stored as JSON-compatible lists of numbers.
    This avoids requiring a separate vector database.
    """

    document = models.ForeignKey(
        KnowledgeDocument,
        on_delete=models.CASCADE,
        related_name="chunks",
    )

    content = models.TextField()

    chunk_index = models.PositiveIntegerField()

    embedding = models.JSONField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["chunk_index"]
        constraints = [
            models.UniqueConstraint(
                fields=["document", "chunk_index"],
                name="unique_knowledge_chunk",
            ),
        ]

    def __str__(self):
        return f"{self.document.title} - Chunk {self.chunk_index}"
