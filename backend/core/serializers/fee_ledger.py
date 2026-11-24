
from rest_framework import serializers

from ..models import FeeLedgerEntry


class FeeLedgerEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = FeeLedgerEntry
        fields = [
            "id",
            "payment",
            "student",
            "entry_type",
            "amount",
            "reference",
            "description",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
        ]

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Ledger amount must be greater than zero."
            )
        return value

    def validate(self, attrs):
        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError(
                "Authentication is required."
            )

        if self.instance is not None:
            raise serializers.ValidationError(
                "Existing ledger entries cannot be edited. "
                "Create a correcting adjustment instead."
            )

        user = request.user
        profile = getattr(user, "profile", None)

        if not user.is_superuser:
            if not profile or not profile.school_id:
                raise serializers.ValidationError(
                    "Your account is not associated with a school."
                )

            if profile.role not in ("ADMIN", "BURSAR"):
                raise serializers.ValidationError(
                    "Only school administrators and bursars "
                    "can create ledger entries."
                )

        student = attrs.get("student")
        payment = attrs.get("payment")
        entry_type = attrs.get("entry_type")
        amount = attrs.get("amount")

        if not student:
            raise serializers.ValidationError({
                "student": "A student is required."
            })

        if (
            not user.is_superuser
            and student.school_id != profile.school_id
        ):
            raise serializers.ValidationError({
                "student": "Student does not belong to your school."
            })

        if entry_type == "PAYMENT":
            raise serializers.ValidationError({
                "entry_type": (
                    "Payment ledger entries are created automatically "
                    "after M-Pesa payment confirmation."
                )
            })

        if entry_type not in ("ADJUSTMENT", "REFUND"):
            raise serializers.ValidationError({
                "entry_type": "Invalid ledger entry type."
            })

        if payment:
            if payment.student_id != student.id:
                raise serializers.ValidationError({
                    "payment": (
                        "Payment must belong to the same student "
                        "as the ledger entry."
                    )
                })

            if payment.status != "CONFIRMED":
                raise serializers.ValidationError({
                    "payment": "Only confirmed payments can be referenced."
                })

            if (
                not user.is_superuser
                and payment.student.school_id != profile.school_id
            ):
                raise serializers.ValidationError({
                    "payment": "Payment does not belong to your school."
                })

        return attrs
