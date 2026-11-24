
from decimal import Decimal

from django.db.models import Count, Sum

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from ..models import (
    FeeAllocation,
    FeeLedgerEntry,
    FeePayment,
)
from ..permissions import IsAdminOrBursar, IsStudent
from ..serializers import FeeLedgerEntrySerializer
from .base import SchoolScopedViewSet


class FeeLedgerViewSet(SchoolScopedViewSet):
    queryset = FeeLedgerEntry.objects.all()
    serializer_class = FeeLedgerEntrySerializer

    def _is_student(self):
        user = self.request.user

        return (
            user.is_authenticated
            and not user.is_superuser
            and getattr(
                getattr(user, "profile", None),
                "role",
                None,
            ) == "STUDENT"
        )

    def get_permissions(self):
        if self._is_student():
            if (
                self.request.method in SAFE_METHODS
                or self.action == "summary"
            ):
                return [IsStudent()]

            return [IsAdminOrBursar()]

        return [IsAdminOrBursar()]

    def get_queryset(self):
        school = self.get_school()

        queryset = FeeLedgerEntry.objects.all().select_related(
            "student",
            "student__user",
            "student__school",
            "payment",
        )

        if school is not None:
            queryset = queryset.filter(
                student__school=school
            )

        if self._is_student():
            queryset = queryset.filter(
                student__user=self.request.user
            )
        else:
            student = self.request.query_params.get("student")

            if student:
                queryset = queryset.filter(
                    student_id=student
                )

        entry_type = self.request.query_params.get(
            "entry_type"
        )

        if entry_type and not self._is_student():
            queryset = queryset.filter(
                entry_type=entry_type
            )

        return queryset.order_by("-created_at", "-id")

    def perform_create(self, serializer):
        school = self.get_school()
        student = serializer.validated_data["student"]

        if (
            school is not None
            and student.school_id != school.id
        ):
            raise ValidationError({
                "student": "Student does not belong to your school."
            })

        payment = serializer.validated_data.get("payment")

        if payment:
            if payment.student_id != student.id:
                raise ValidationError({
                    "payment": (
                        "The payment must belong to the selected student."
                    )
                })

            if payment.status != "CONFIRMED":
                raise ValidationError({
                    "payment": (
                        "Only confirmed payments can be entered "
                        "in the fee ledger."
                    )
                })

            if payment.ledger_entries.filter(
                entry_type="PAYMENT"
            ).exists():
                raise ValidationError({
                    "payment": "This payment is already in the ledger."
                })

        serializer.save()

    def _get_account_students(self):
        school = self.get_school()

        if self._is_student():
            return self.request.user.student_record.__class__.objects.filter(
                user=self.request.user
            )

        students = self.request.user.profile.school.students.all()

        if school is not None:
            students = students.filter(school=school)

        student_id = self.request.query_params.get("student")

        if student_id:
            students = students.filter(id=student_id)

        return students

    def _calculate_account_totals(self, students):
        allocations = FeeAllocation.objects.filter(
            student__in=students
        )

        ledger = FeeLedgerEntry.objects.filter(
            student__in=students
        )

        # Only confirmed payments count as money received.
        confirmed_payments = FeePayment.objects.filter(
            student__in=students,
            status="CONFIRMED",
        )

        allocated = allocations.aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        payments = confirmed_payments.aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        adjustments = ledger.filter(
            entry_type="ADJUSTMENT"
        ).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        refunds = ledger.filter(
            entry_type="REFUND"
        ).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        # Positive adjustments increase fees owed.
        # Refunds increase the outstanding balance.
        outstanding = (
            allocated
            + adjustments
            - payments
            + refunds
        )

        return {
            "total_allocated": allocated,
            "total_paid": payments,
            "total_adjustments": adjustments,
            "total_refunds": refunds,
            "outstanding_balance": max(
                outstanding,
                Decimal("0.00"),
            ),
        }

    @action(
        detail=False,
        methods=["get"],
        url_path="summary",
    )
    def summary(self, request):
        students = self._get_account_students()

        totals = self._calculate_account_totals(students)

        queryset = self.get_queryset()

        payment_count = FeePayment.objects.filter(
            student__in=students,
            status="CONFIRMED",
        ).count()

        adjustment_count = queryset.filter(
            entry_type="ADJUSTMENT"
        ).count()

        refund_count = queryset.filter(
            entry_type="REFUND"
        ).count()

        if self._is_student():
            student = students.first()

            if not student:
                return Response(
                    {
                        "detail": "No student account was found."
                    },
                    status=status.HTTP_404_NOT_FOUND,
                )

            return Response(
                {
                    "student": {
                        "id": student.id,
                        "name": (
                            f"{student.first_name} "
                            f"{student.last_name}"
                        ),
                        "admission_number": student.admission_number,
                    },
                    "account": totals,
                    "transaction_counts": {
                        "confirmed_payments": payment_count,
                        "adjustments": adjustment_count,
                        "refunds": refund_count,
                    },
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            {
                "account": totals,
                "transaction_counts": {
                    "confirmed_payments": payment_count,
                    "adjustments": adjustment_count,
                    "refunds": refund_count,
                },
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=False,
        methods=["get"],
        url_path="reconciliation",
        permission_classes=[IsAdminOrBursar],
    )
    def reconciliation(self, request):
        school = self.get_school()

        payments = FeePayment.objects.filter(
            status="CONFIRMED"
        ).select_related("student")

        ledger_entries = FeeLedgerEntry.objects.filter(
            entry_type="PAYMENT",
            payment__status="CONFIRMED",
        )

        if school is not None:
            payments = payments.filter(
                student__school=school
            )
            ledger_entries = ledger_entries.filter(
                student__school=school
            )

        payment_count = payments.count()

        payment_total = payments.aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        ledger_count = ledger_entries.count()

        ledger_total = ledger_entries.aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        missing_ledger_count = payments.filter(
            ledger_entries__isnull=True
        ).count()

        amount_difference = payment_total - ledger_total

        reconciled = (
            missing_ledger_count == 0
            and amount_difference == 0
        )

        return Response(
            {
                "status": (
                    "RECONCILED"
                    if reconciled
                    else "ACTION_REQUIRED"
                ),
                "payments": {
                    "count": payment_count,
                    "total": payment_total,
                },
                "ledger": {
                    "count": ledger_count,
                    "total": ledger_total,
                },
                "missing_ledger_entries": missing_ledger_count,
                "amount_difference": amount_difference,
            },
            status=status.HTTP_200_OK,
        )
