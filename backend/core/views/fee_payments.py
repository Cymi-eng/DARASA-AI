
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum

from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import (
    ValidationError,
    PermissionDenied,
)
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from ..models import (
    FeeAllocation,
    FeeLedgerEntry,
    FeePayment,
    Student,
)
from ..permissions import IsAdminOrBursar, IsStudent
from ..serializers import FeePaymentSerializer
from ..services.mpesa import MpesaError, MpesaService
from .base import SchoolScopedViewSet


class FeePaymentViewSet(SchoolScopedViewSet):
    queryset = FeePayment.objects.all()
    serializer_class = FeePaymentSerializer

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

    def _get_student_record(self):
        if not self._is_student():
            return None

        return Student.objects.filter(
            user=self.request.user
        ).select_related(
            "school",
            "classroom",
        ).first()

    def get_permissions(self):
        if self._is_student():
            if self.request.method in SAFE_METHODS:
                return [IsStudent()]

            if self.request.method == "POST":
                return [IsStudent()]

            return [IsAdminOrBursar()]

        return [IsAdminOrBursar()]

    def get_queryset(self):
        school = self.get_school()

        queryset = FeePayment.objects.all().select_related(
            "student",
            "student__user",
            "student__school",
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
            student_id = self.request.query_params.get(
                "student"
            )

            if student_id:
                queryset = queryset.filter(
                    student_id=student_id
                )

            payment_status = self.request.query_params.get(
                "status"
            )

            if payment_status:
                queryset = queryset.filter(
                    status=payment_status
                )

        return queryset.order_by(
            "-paid_at",
            "-updated_at",
            "-id",
        )

    def _calculate_balance(self, student):
        allocations = FeeAllocation.objects.filter(
            student=student
        ).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        adjustments = FeeLedgerEntry.objects.filter(
            student=student,
            entry_type="ADJUSTMENT",
        ).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        refunds = FeeLedgerEntry.objects.filter(
            student=student,
            entry_type="REFUND",
        ).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        payments = FeePayment.objects.filter(
            student=student,
            status="CONFIRMED",
        ).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0.00")

        outstanding = (
            allocations
            + adjustments
            + refunds
            - payments
        )

        return {
            "total_allocated": allocations,
            "total_adjustments": adjustments,
            "total_refunds": refunds,
            "total_paid": payments,
            "outstanding_balance": max(
                outstanding,
                Decimal("0.00"),
            ),
        }

    def perform_create(self, serializer):
        payment = None

        try:
            school = self.get_school()
            student = serializer.validated_data.get("student")

            if self._is_student():
                student = self._get_student_record()

                if not student:
                    raise ValidationError({
                        "student": "Your student account could not be found."
                    })

                if student.approval_status != "APPROVED":
                    raise PermissionDenied(
                        "Your registration must be approved before "
                        "you can make fee payments."
                    )

                if not student.classroom_id:
                    raise PermissionDenied(
                        "You must be assigned to a classroom before "
                        "making fee payments."
                    )

            if not student:
                raise ValidationError({
                    "student": "A student account is required."
                })

            if (
                school is not None
                and student.school_id != school.id
            ):
                raise ValidationError({
                    "student": "Student does not belong to your school."
                })

            amount = serializer.validated_data["amount"]

            # Lock the student record while checking the balance
            # to reduce the risk of simultaneous overpayments.
            with transaction.atomic():
                locked_student = Student.objects.select_for_update().get(
                    pk=student.pk
                )

                balance = self._calculate_balance(locked_student)

                if amount > balance["outstanding_balance"]:
                    raise ValidationError({
                        "amount": (
                            "Payment exceeds the outstanding balance "
                            f"of KES {balance['outstanding_balance']}."
                        )
                    })

                payment = serializer.save(
                    student=locked_student,
                    status="PENDING",
                    paid_at=None,
                    mpesa_receipt_number="",
                    transaction_id=None,
                )

            mpesa = MpesaService()

            response = mpesa.initiate_stk_push(
                phone_number=payment.phone_number,
                amount=payment.amount,
                account_reference=payment.student.admission_number,
                transaction_desc="School fee payment",
            )

            checkout_request_id = response.get(
                "CheckoutRequestID"
            )

            merchant_request_id = response.get(
                "MerchantRequestID"
            )

            if not checkout_request_id:
                payment.status = "FAILED"
                payment.failure_reason = (
                    "M-Pesa did not return a CheckoutRequestID."
                )
                payment.save(
                    update_fields=[
                        "status",
                        "failure_reason",
                        "updated_at",
                    ]
                )

                raise ValidationError({
                    "mpesa": (
                        "M-Pesa did not return a CheckoutRequestID."
                    )
                })

            payment.checkout_request_id = checkout_request_id

            if merchant_request_id:
                payment.merchant_request_id = merchant_request_id

            payment.save(
                update_fields=[
                    "checkout_request_id",
                    "merchant_request_id",
                    "updated_at",
                ]
            )

        except MpesaError as exc:
            if payment is not None:
                payment.status = "FAILED"
                payment.failure_reason = str(exc)
                payment.save(
                    update_fields=[
                        "status",
                        "failure_reason",
                        "updated_at",
                    ]
                )

            raise ValidationError({
                "mpesa": str(exc)
            })

        except (ValidationError, PermissionDenied):
            raise

        except Exception as exc:
            if payment is not None:
                payment.status = "FAILED"
                payment.failure_reason = "Unexpected payment error."
                payment.save(
                    update_fields=[
                        "status",
                        "failure_reason",
                        "updated_at",
                    ]
                )

            raise ValidationError({
                "payment_error": (
                    f"{type(exc).__name__}: {str(exc)}"
                )
            })

    def perform_update(self, serializer):
        raise PermissionDenied(
            "Payment records cannot be edited. "
            "Use the M-Pesa callback and reconciliation process."
        )

    def perform_destroy(self, instance):
        raise PermissionDenied(
            "Payment records cannot be deleted."
        )

    @action(
        detail=False,
        methods=["get"],
        url_path="my-balance",
        permission_classes=[IsStudent],
    )
    def my_balance(self, request):
        student = self._get_student_record()

        if not student:
            return Response(
                {"detail": "Student account not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response(
            {
                "student": {
                    "id": student.id,
                    "name": (
                        f"{student.first_name} {student.last_name}"
                    ),
                    "admission_number": student.admission_number,
                },
                "account": self._calculate_balance(student),
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["get"],
        url_path="receipt",
    )
    def receipt(self, request, pk=None):
        payment = self.get_object()

        if payment.status != "CONFIRMED":
            return Response(
                {
                    "detail": (
                        "A receipt is only available after "
                        "payment confirmation."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        student = payment.student
        account = self._calculate_balance(student)

        return Response(
            {
                "receipt": {
                    "receipt_number": (
                        payment.mpesa_receipt_number
                        or payment.transaction_id
                    ),
                    "payment_id": payment.id,
                    "school": (
                        student.school.name
                        if student.school else ""
                    ),
                    "student_name": (
                        f"{student.first_name} {student.last_name}"
                    ),
                    "admission_number": student.admission_number,
                    "grade": student.grade,
                    "amount_paid": payment.amount,
                    "payment_method": "M-Pesa",
                    "phone_number": payment.phone_number,
                    "transaction_id": payment.transaction_id,
                    "date_paid": payment.paid_at,
                    "total_allocated": account["total_allocated"],
                    "total_paid": account["total_paid"],
                    "remaining_balance": account[
                        "outstanding_balance"
                    ],
                    "status": payment.status,
                }
            },
            status=status.HTTP_200_OK,
        )
