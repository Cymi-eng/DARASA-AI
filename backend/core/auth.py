
from django.contrib.auth import authenticate, get_user_model
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from ..models import Student, UserProfile


User = get_user_model()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    DARASA-AI login rules:

    - Teachers: email + password
    - Students: admission number + password
    - Admins and bursars: existing username + password
    """

    def validate(self, attrs):
        identifier = (
            attrs.get(self.username_field)
            or attrs.get("username")
            or attrs.get("identifier")
            or attrs.get("email")
            or attrs.get("admission_number")
        )

        password = attrs.get("password")

        if not identifier or not password:
            raise AuthenticationFailed("Enter your login details.")

        identifier = identifier.strip()
        user = None

        # 1. Teacher login using the invitation email address.
        if "@" in identifier:
            user = (
                User.objects.filter(
                    email__iexact=identifier,
                    profile__role=UserProfile.TEACHER,
                )
                .distinct()
                .first()
            )

        # 2. Student login using admission number.
        if user is None:
            student = (
                Student.objects.select_related("user")
                .filter(admission_number__iexact=identifier)
                .first()
            )

            if student and student.user_id:
                user = student.user

        # 3. Administrator / bursar login using existing username.
        if user is None:
            candidate = User.objects.filter(username=identifier).first()

            if candidate:
                profile = getattr(candidate, "profile", None)

                allowed_roles = [
                    UserProfile.PLATFORM_ADMIN,
                    UserProfile.ADMIN,
                    UserProfile.BURSAR,
                ]

                # Preserve existing accounts without a profile.
                if profile is None or profile.role in allowed_roles:
                    user = candidate

        if user is None:
            raise AuthenticationFailed("Invalid login details.")

        # Always verify the password through Django authentication.
        authenticated_user = authenticate(
            request=self.context.get("request"),
            username=user.get_username(),
            password=password,
        )

        if authenticated_user is None or not authenticated_user.is_active:
            raise AuthenticationFailed("Invalid login details.")

        refresh = RefreshToken.for_user(authenticated_user)

        return {
            "refresh": str(refresh),
            "access": str(refresh.access_token),
        }
