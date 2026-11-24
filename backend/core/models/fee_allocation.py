
from django.conf import settings
from django.db import models

from .classroom import ClassRoom
from .student import Student


class FeeAllocation(models.Model):
    student = models.ForeignKey(
        Student,
        on_delete=models.PROTECT,
        related_name="fee_allocations",
    )

    classroom = models.ForeignKey(
        ClassRoom,
        on_delete=models.PROTECT,
        related_name="fee_allocations",
    )

    fee_name = models.CharField(
        max_length=150,
        default="School Fees",
    )

    academic_year = models.CharField(
        max_length=20,
    )

    term = models.CharField(
        max_length=30,
    )

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    due_date = models.DateField(
        null=True,
        blank=True,
    )

    allocated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="fee_allocations_created",
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=[
                    "student",
                    "fee_name",
                    "academic_year",
                    "term",
                ],
                name="unique_student_fee_allocation_per_term",
            )
        ]

    def __str__(self):
        return (
            f"{self.student} - {self.fee_name} - "
            f"{self.academic_year} {self.term} - "
            f"KES {self.amount}"
        )
