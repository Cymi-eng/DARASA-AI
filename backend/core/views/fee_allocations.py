
from datetime import date

from django.db import IntegrityError, transaction
from django.db.models import Q

from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from ..models import FeeAllocation, Student, ClassRoom
from ..permissions import IsAdminOrBursar
from ..serializers import FeeAllocationSerializer
from .base import SchoolScopedViewSet


class FeeAllocationViewSet(SchoolScopedViewSet):
    queryset = FeeAllocation.objects.all()
    serializer_class = FeeAllocationSerializer
    permission_classes = [IsAdminOrBursar]

    def get_queryset(self):
        school = self.get_school()

        queryset = FeeAllocation.objects.select_related(
            "student",
            "student__school",
            "classroom",
            "allocated_by",
        )

        if school is not None:
            queryset = queryset.filter(
                student__school=school,
                classroom__school=school,
            )
        elif not self.request.user.is_superuser:
            return queryset.none()

        classroom_id = self.request.query_params.get("classroom")
        grade = self.request.query_params.get("grade")
        academic_year = self.request.query_params.get("academic_year")
        term = self.request.query_params.get("term")
        student_id = self.request.query_params.get("student")

        if classroom_id:
            queryset = queryset.filter(
                classroom_id=classroom_id
            )

        if grade:
            queryset = queryset.filter(
                classroom__grade=grade
            )

        if academic_year:
            queryset = queryset.filter(
                academic_year=academic_year
            )

        if term:
            queryset = queryset.filter(
                term=term
            )

        if student_id:
            queryset = queryset.filter(
                student_id=student_id
            )

        return queryset.order_by(
            "-created_at",
            "-id",
        )

    def perform_create(self, serializer):
        school = self.get_school()
        student = serializer.validated_data["student"]
        classroom = serializer.validated_data["classroom"]

        if not self.request.user.is_superuser:
            if school is None:
                raise PermissionDenied(
                    "Your account is not associated with a school."
                )

            if student.school_id != school.id:
                raise PermissionDenied(
                    "Student does not belong to your school."
                )

            if classroom.school_id != school.id:
                raise PermissionDenied(
                    "Classroom does not belong to your school."
                )

        if student.approval_status != "APPROVED":
            raise ValidationError({
                "student": "Fees can only be allocated to approved students."
            })

        if student.classroom_id != classroom.id:
            raise ValidationError({
                "classroom": (
                    "The classroom must be the student's "
                    "currently assigned classroom."
                )
            })

        serializer.save(
            allocated_by=self.request.user
        )

    @action(
        detail=False,
        methods=["post"],
        url_path="bulk",
    )
    def bulk_allocate(self, request):
        """
        Allocate the same fee to every approved student
        in a classroom or grade.

        Required:
        fee_name, academic_year, term, amount

        Supply exactly one target:
        classroom OR grade.
        """

        school = self.get_school()

        if not request.user.is_superuser and school is None:
            raise PermissionDenied(
                "Your account is not associated with a school."
            )

        classroom_id = request.data.get("classroom")
        grade = request.data.get("grade")

        if bool(classroom_id) == bool(grade):
            raise ValidationError({
                "target": (
                    "Provide exactly one target: classroom or grade."
                )
            })

        fee_name = str(
            request.data.get("fee_name", "School Fees")
        ).strip()

        academic_year = str(
            request.data.get("academic_year", "")
        ).strip()

        term = str(
            request.data.get("term", "")
        ).strip()

        due_date_value = request.data.get("due_date")
        amount_value = request.data.get("amount")

        if not fee_name:
            raise ValidationError({
                "fee_name": "Fee name is required."
            })

        if not academic_year:
            raise ValidationError({
                "academic_year": "Academic year is required."
            })

        if not term:
            raise ValidationError({
                "term": "Term is required."
            })

        try:
            from decimal import Decimal, InvalidOperation

            amount = Decimal(str(amount_value))

            if not amount.is_finite() or amount <= 0:
                raise InvalidOperation

        except (InvalidOperation, TypeError, ValueError):
            raise ValidationError({
                "amount": "Enter a valid amount greater than zero."
            })

        if due_date_value:
            try:
                due_date_value = date.fromisoformat(
                    str(due_date_value)
                )
            except ValueError:
                raise ValidationError({
                    "due_date": "Enter a valid date in YYYY-MM-DD format."
                })

        classrooms = ClassRoom.objects.all()

        if school is not None:
            classrooms = classrooms.filter(school=school)

        if classroom_id:
            try:
                classroom = classrooms.get(pk=classroom_id)
            except (ClassRoom.DoesNotExist, ValueError, TypeError):
                raise ValidationError({
                    "classroom": "Classroom not found in your school."
                })

            target_classrooms = ClassRoom.objects.filter(
                pk=classroom.pk
            )

        else:
            valid_grades = {
                "PP1", "PP2", "G1", "G2",
                "G3", "G4", "G5", "G6",
            }

            if grade not in valid_grades:
                raise ValidationError({
                    "grade": "Select a valid CBC grade."
                })

            target_classrooms = classrooms.filter(
                grade=grade
            )

            if not target_classrooms.exists():
                raise ValidationError({
                    "grade": "No classrooms were found for this grade."
                })

        students = Student.objects.filter(
            classroom__in=target_classrooms,
            approval_status="APPROVED",
            classroom__isnull=False,
        ).select_related(
            "classroom",
            "school",
        )

        if school is not None:
            students = students.filter(school=school)

        students = students.order_by("id")

        if not students.exists():
            raise ValidationError({
                "students": (
                    "There are no approved students assigned "
                    "to the selected target."
                )
            })

        student_ids = list(
            students.values_list("id", flat=True)
        )

        existing_allocations = FeeAllocation.objects.filter(
            student_id__in=student_ids,
            fee_name=fee_name,
            academic_year=academic_year,
            term=term,
        )

        existing_student_ids = set(
            existing_allocations.values_list(
                "student_id",
                flat=True,
            )
        )

        if existing_student_ids:
            raise ValidationError({
                "allocation": (
                    f"{len(existing_student_ids)} student(s) already "
                    "have this fee allocation for the selected term. "
                    "No new allocations were created."
                )
            })

        allocations = [
            FeeAllocation(
                student=student,
                classroom=student.classroom,
                fee_name=fee_name,
                academic_year=academic_year,
                term=term,
                amount=amount,
                due_date=due_date_value,
                allocated_by=request.user,
            )
            for student in students
        ]

        try:
            with transaction.atomic():
                FeeAllocation.objects.bulk_create(
                    allocations,
                    batch_size=500,
                )

        except IntegrityError:
            raise ValidationError({
                "allocation": (
                    "An allocation already exists for one or more "
                    "students in this term. No allocations were saved."
                )
            })

        return Response(
            {
                "message": "Fee allocation completed successfully.",
                "fee_name": fee_name,
                "academic_year": academic_year,
                "term": term,
                "amount_per_student": amount,
                "students_allocated": len(allocations),
                "total_allocated": amount * len(allocations),
                "target": (
                    {
                        "type": "classroom",
                        "classroom_id": classroom.id,
                        "classroom_name": classroom.name,
                        "grade": classroom.grade,
                    }
                    if classroom_id
                    else {
                        "type": "grade",
                        "grade": grade,
                    }
                ),
            },
            status=status.HTTP_201_CREATED,
        )
