
from django.contrib.auth import authenticate, get_user_model

from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from core.models.student import Student
from core.models.user_profile import UserProfile


User = get_user_model()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Supports:
    - Teachers: email + password
    - Students: admission number + password
    - Admins: username + password
    """

    def validate(self, attrs):
        identifier = attrs.get(self.username_field)
        password = attrs.get("password")

        if not identifier or not password:
            raise AuthenticationFailed(
                "Username, email or admission number and password are required."
            )

        identifier = identifier.strip()
        user = None

        # 1. Existing username login (admins and other accounts).
        user = User.objects.filter(username__iexact=identifier).first()

        # 2. Teacher email login.
        if user is None:
            matching_users = User.objects.filter(
                email__iexact=identifier,
                profile__role=UserProfile.TEACHER,
            )

            if matching_users.count() == 1:
                user = matching_users.first()
            elif matching_users.count() > 1:
                raise AuthenticationFailed(
                    "Multiple teacher accounts use this email. Contact your administrator."
                )

        # 3. Student admission-number login.
        if user is None:
            student = (
                Student.objects
                .select_related("user")
                .filter(admission_number__iexact=identifier)
                .first()
            )

            if student and student.user:
                user = student.user

        if user is None:
            raise AuthenticationFailed(
                "Invalid login credentials."
            )

        # Authenticate using the actual Django username.
        authenticated_user = authenticate(
            request=self.context.get("request"),
            username=user.get_username(),
            password=password,
        )

        if authenticated_user is None:
            raise AuthenticationFailed(
                "Invalid login credentials."
            )

        if not authenticated_user.is_active:
            raise AuthenticationFailed(
                "This account is inactive. Contact your administrator."
            )

        refresh = RefreshToken.for_user(authenticated_user)

        return {
            "refresh": str(refresh),
            "access": str(refresh.access_token),
        }
