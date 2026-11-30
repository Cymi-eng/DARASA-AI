
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from ..models import School, Student, UserProfile
from ..models.classroom import ClassRoom

User = get_user_model()

# The single school used by DARASA-AI.
DEFAULT_SCHOOL_ID = 1


class StudentRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    admission_number = serializers.CharField(max_length=20)

    grade = serializers.ChoiceField(
        choices=Student.GRADE_CHOICES
    )

    requested_classroom = serializers.PrimaryKeyRelatedField(
        queryset=ClassRoom.objects.all(),
        write_only=True,
    )

    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )

    date_of_birth = serializers.DateField(
        required=False,
        allow_null=True,
    )

    guardian_name = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=True,
    )

    guardian_phone = serializers.CharField(
        max_length=15,
        required=False,
        allow_blank=True,
    )

    def validate_admission_number(self, value):
        value = value.strip()

        if Student.objects.filter(
            admission_number__iexact=value
        ).exists():
            raise serializers.ValidationError(
                "This admission number is already registered. "
                "Please contact your school administrator."
            )

        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "This admission number is already in use."
            )

        return value

    def validate(self, attrs):
        try:
            self.school = School.objects.get(
                pk=DEFAULT_SCHOOL_ID
            )
        except School.DoesNotExist:
            raise serializers.ValidationError(
                "Student registration is currently unavailable. "
                "Please contact the school administrator."
            )

        requested_classroom = attrs["requested_classroom"]

        if requested_classroom.school_id != self.school.pk:
            raise serializers.ValidationError({
                "requested_classroom": (
                    "Please select a valid classroom in your school."
                )
            })

        if requested_classroom.grade != attrs["grade"]:
            raise serializers.ValidationError({
                "requested_classroom": (
                    "The selected classroom does not match your grade."
                )
            })

        if not requested_classroom.teachers.exists():
            raise serializers.ValidationError({
                "requested_classroom": (
                    "This classroom does not currently have an assigned "
                    "teacher. Please contact the school administrator."
                )
            })

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        password = validated_data.pop("password")

        requested_classroom = validated_data.pop(
            "requested_classroom"
        )

        admission_number = validated_data["admission_number"]

        user = User.objects.create_user(
            username=admission_number,
            password=password,
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
        )

        UserProfile.objects.create(
            user=user,
            school=self.school,
            role=UserProfile.STUDENT,
        )

        student = Student.objects.create(
            user=user,
            school=self.school,
            classroom=None,
            requested_classroom=requested_classroom,
            approval_status="PENDING",
            **validated_data,
        )

        return student
