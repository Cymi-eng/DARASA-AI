
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from ..models import School, Student, UserProfile

User = get_user_model()


class StudentRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    admission_number = serializers.CharField(max_length=20)
    grade = serializers.ChoiceField(
        choices=Student.GRADE_CHOICES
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
    school = serializers.PrimaryKeyRelatedField(
        queryset=School.objects.all(),
        required=False,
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
        school = attrs.get("school")

        if school is None:
            schools = School.objects.all()

            if schools.count() == 1:
                attrs["school"] = schools.first()
            elif schools.count() == 0:
                raise serializers.ValidationError(
                    "Student registration is unavailable because "
                    "no school has been configured."
                )
            else:
                raise serializers.ValidationError(
                    {
                        "school": (
                            "Please select your school."
                        )
                    }
                )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        password = validated_data.pop("password")
        school = validated_data.pop("school")

        admission_number = validated_data["admission_number"]

        user = User.objects.create_user(
            username=admission_number,
            password=password,
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
        )

        UserProfile.objects.create(
            user=user,
            school=school,
            role=UserProfile.STUDENT,
        )

        student = Student.objects.create(
            user=user,
            school=school,
            classroom=None,
            **validated_data,
        )

        return student
