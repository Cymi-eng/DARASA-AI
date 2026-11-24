
from django.contrib.auth import get_user_model
from django.db import transaction

from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from rest_framework_simplejwt.tokens import RefreshToken

from ..serializers import UserAccountSerializer


User = get_user_model()


class UserAccountViewSet(viewsets.ModelViewSet):
    """
    Authenticated account endpoints.

    Ordinary users can only access their own account.
    Platform superusers retain access to all accounts.

    Account settings are updated through:
        GET  /api/users/me/settings/
        POST /api/users/me/settings/
    """

    queryset = User.objects.all()
    serializer_class = UserAccountSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return User.objects.select_related(
                "profile",
                "profile__school",
            ).all()

        return User.objects.filter(
            pk=user.pk
        ).select_related(
            "profile",
            "profile__school",
        )

    def create(self, request, *args, **kwargs):
        raise PermissionDenied(
            "Accounts must be created through the authorised "
            "registration or account provisioning process."
        )

    def update(self, request, *args, **kwargs):
        if not request.user.is_superuser:
            raise PermissionDenied(
                "Use your account settings to update your own account."
            )

        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if not request.user.is_superuser:
            raise PermissionDenied(
                "Use your account settings to update your own account."
            )

        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not request.user.is_superuser:
            raise PermissionDenied(
                "You are not allowed to delete user accounts."
            )

        return super().destroy(request, *args, **kwargs)

    @action(
        detail=False,
        methods=["get"],
        permission_classes=[permissions.IsAuthenticated],
    )
    def me(self, request):
        user = request.user
        serializer = self.get_serializer(user)
        data = dict(serializer.data)

        profile = getattr(user, "profile", None)

        data["role"] = (
            "PLATFORM_ADMIN"
            if user.is_superuser
            else profile.role if profile else None
        )

        data["school"] = (
            profile.school_id
            if profile and profile.school_id
            else None
        )

        student = getattr(user, "student_record", None)

        if student:
            data["student"] = {
                "id": student.id,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "admission_number": student.admission_number,
                "grade": student.grade,
                "classroom": student.classroom_id,
                "requested_classroom": student.requested_classroom_id,
                "approval_status": student.approval_status,
                "rejection_reason": student.rejection_reason,
            }
        else:
            data["student"] = None

        return Response(data, status=status.HTTP_200_OK)

    @action(
        detail=False,
        methods=["get", "post"],
        url_path="me/settings",
        permission_classes=[permissions.IsAuthenticated],
    )
    @transaction.atomic
    def account_settings(self, request):
        user = request.user

        if request.method == "GET":
            profile = getattr(user, "profile", None)

            return Response({
                "id": user.id,
                "username": user.username,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "email": user.email,
                "role": (
                    "PLATFORM_ADMIN"
                    if user.is_superuser
                    else profile.role if profile else None
                ),
                "school": (
                    profile.school_id
                    if profile and profile.school_id
                    else None
                ),
            })

        data = request.data

        # Student admission numbers are their login identifiers.
        # They must not be changed through account settings.
        profile = getattr(user, "profile", None)
        is_student = (
            profile is not None
            and profile.role == "STUDENT"
        )

        username = data.get("username")

        if username is not None:
            if is_student:
                return Response(
                    {
                        "username": (
                            "Student usernames are admission numbers "
                            "and cannot be changed here."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            username = username.strip()

            if not username:
                return Response(
                    {"username": "Username cannot be empty."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if User.objects.filter(
                username__iexact=username
            ).exclude(pk=user.pk).exists():
                return Response(
                    {"username": "This username is already in use."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user.username = username

        first_name = data.get("first_name")
        if first_name is not None:
            user.first_name = first_name.strip()

        last_name = data.get("last_name")
        if last_name is not None:
            user.last_name = last_name.strip()

        email = data.get("email")
        if email is not None:
            user.email = email.strip()

        current_password = data.get("current_password")
        new_password = data.get("new_password")
        confirm_password = data.get("confirm_password")

        changing_password = any((
            current_password,
            new_password,
            confirm_password,
        ))

        password_changed = False

        if changing_password:
            if not current_password:
                return Response(
                    {
                        "current_password": (
                            "Current password is required."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not user.check_password(current_password):
                return Response(
                    {
                        "current_password": (
                            "Current password is incorrect."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not new_password:
                return Response(
                    {
                        "new_password": (
                            "New password is required."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if new_password != confirm_password:
                return Response(
                    {
                        "confirm_password": "Passwords do not match."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if len(new_password) < 8:
                return Response(
                    {
                        "new_password": (
                            "Password must be at least 8 characters long."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user.set_password(new_password)
            password_changed = True

        user.save()

        response_data = {
            "detail": "Account settings updated successfully.",
            "password_changed": password_changed,
            "user": {
                "id": user.id,
                "username": user.username,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "email": user.email,
            },
        }

        if password_changed:
            refresh = RefreshToken.for_user(user)

            response_data["tokens"] = {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            }

        return Response(
            response_data,
            status=status.HTTP_200_OK,
        )
