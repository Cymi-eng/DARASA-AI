
from rest_framework import serializers

from ..models import FeeAllocation, Student


class FeeAllocationSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(
        source="student.admission_number",
        read_only=True,
    )
    classroom_name = serializers.CharField(
        source="classroom.name",
        read_only=True,
    )

    class Meta:
        model = FeeAllocation
        fields = [
            "id",
            "student",
            "student_name",
            "admission_number",
            "classroom",
            "classroom_name",
            "fee_name",
            "academic_year",
            "term",
            "amount",
            "due_date",
            "allocated_by",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "student_name",
            "admission_number",
            "classroom_name",
            "allocated_by",
            "created_at",
            "updated_at",
        ]

    def get_student_name(self, obj):
        return (
            f"{obj.student.first_name} "
            f"{obj.student.last_name}"
        )

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Fee allocation amount must be greater than zero."
            )

        return value

    def validate(self, attrs):
        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError(
                "Authentication is required."
            )

        user = request.user

        if not user.is_superuser:
            profile = getattr(user, "profile", None)

            if not profile or not profile.school_id:
                raise serializers.ValidationError(
                    "Your account is not associated with a school."
                )

            if profile.role not in ("ADMIN", "BURSAR"):
                raise serializers.ValidationError(
                    "Only administrators and bursars can manage fee allocations."
                )

            student = attrs.get("student")
            classroom = attrs.get("classroom")

            if student and student.school_id != profile.school_id:
                raise serializers.ValidationError({
                    "student": "Student does not belong to your school."
                })

            if classroom and classroom.school_id != profile.school_id:
                raise serializers.ValidationError({
                    "classroom": "Classroom does not belong to your school."
                })

        student = attrs.get("student")
        classroom = attrs.get("classroom")

        if student and classroom:
            if student.classroom_id != classroom.id:
                raise serializers.ValidationError({
                    "classroom": (
                        "The selected classroom must match "
                        "the student's assigned classroom."
                    )
                })

        return attrs
