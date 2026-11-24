
from rest_framework.permissions import BasePermission


class HasSchoolAccess(BasePermission):
    """
    Allows authenticated users who belong to a school.

    Platform administrators are allowed through because they
    operate at the platform level rather than within one school.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        if not profile:
            return False

        if profile.role == "PLATFORM_ADMIN":
            return True

        return profile.school_id is not None


class IsPlatformAdmin(BasePermission):
    """
    Allows only DARASA-AI platform administrators.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role == "PLATFORM_ADMIN"
        )


class IsSchoolAdmin(BasePermission):
    """
    Allows only school administrators.

    Platform administrators are intentionally excluded here.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role == "ADMIN"
            and profile.school_id is not None
        )


class IsTeacher(BasePermission):
    """
    Allows authenticated teachers belonging to a school.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role == "TEACHER"
            and profile.school_id is not None
        )


class IsBursar(BasePermission):
    """
    Allows authenticated bursars belonging to a school.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role == "BURSAR"
            and profile.school_id is not None
        )


class IsStudent(BasePermission):
    """
    Allows authenticated students belonging to a school.

    Pending and rejected students are intentionally allowed
    so they can access their registration status.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role == "STUDENT"
            and profile.school_id is not None
        )


class IsApprovedStudent(BasePermission):
    """
    Allows only approved students to access learning features.

    Students with PENDING or REJECTED registration status
    cannot access protected learning endpoints.
    """

    message = (
        "Your registration must be approved before you can "
        "access learning features."
    )

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        if not profile or profile.role != "STUDENT":
            return False

        if profile.school_id is None:
            return False

        from .models import Student

        return Student.objects.filter(
            user=request.user,
            school_id=profile.school_id,
            approval_status="APPROVED",
            classroom__isnull=False,
        ).exists()


class IsAdminOrTeacher(BasePermission):
    """
    Allows school administrators and teachers.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role in {"ADMIN", "TEACHER"}
            and profile.school_id is not None
        )


class IsAdminOrBursar(BasePermission):
    """
    Allows school administrators and bursars.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        profile = getattr(request.user, "profile", None)

        return bool(
            profile
            and profile.role in {"ADMIN", "BURSAR"}
            and profile.school_id is not None
        )
