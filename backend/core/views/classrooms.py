
from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS

from ..models import ClassRoom, Student
from ..serializers import ClassRoomSerializer
from .base import SchoolScopedViewSet


class IsClassRoomManagerOrAssignedStudent(permissions.BasePermission):
    """
    Administrators and teachers can access classrooms
    according to their roles and assignments.

    Approved students can only read their own assigned classroom.
    Pending and rejected students cannot access this endpoint.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        profile = getattr(user, "profile", None)

        if not profile or not profile.school_id:
            return False

        role = str(profile.role).upper()

        if role in {"ADMIN", "TEACHER"}:
            return True

        if role == "STUDENT":
            if request.method not in SAFE_METHODS:
                return False

            return Student.objects.filter(
                user=user,
                school_id=profile.school_id,
                approval_status="APPROVED",
                classroom__isnull=False,
            ).exists()

        return False


class ClassRoomViewSet(SchoolScopedViewSet):
    """
    Classroom management API.

    Administrators can manage school classrooms.
    Teachers can access and manage only their assigned classrooms.
    Approved students can only read their own assigned classroom.
    """

    queryset = ClassRoom.objects.all()
    serializer_class = ClassRoomSerializer
    permission_classes = [IsClassRoomManagerOrAssignedStudent]

    def get_permissions(self):
        return [IsClassRoomManagerOrAssignedStudent()]

    def _get_role(self):
        user = self.request.user

        if user.is_superuser:
            return "SUPERUSER"

        profile = getattr(user, "profile", None)

        if not profile:
            return None

        return str(profile.role).upper()

    def _is_teacher(self):
        return self._get_role() == "TEACHER"

    def _is_student(self):
        return self._get_role() == "STUDENT"

    def get_queryset(self):
        school = self.get_school()

        queryset = ClassRoom.objects.select_related("school")

        if school is not None:
            queryset = queryset.filter(school=school)

        user = self.request.user

        if self._is_teacher():
            queryset = queryset.filter(
                school_id=user.profile.school_id,
                teachers__user=user,
                teachers__school_id=user.profile.school_id,
            ).distinct()

        elif self._is_student():
            student = Student.objects.filter(
                user=user,
                school_id=user.profile.school_id,
                approval_status="APPROVED",
                classroom__isnull=False,
            ).only(
                "classroom_id"
            ).first()

            if not student:
                return queryset.none()

            queryset = queryset.filter(
                pk=student.classroom_id,
                school_id=user.profile.school_id,
            )

        grade = self.request.query_params.get("grade")

        if grade:
            queryset = queryset.filter(grade=grade)

        return queryset.order_by("grade", "name")

    def perform_create(self, serializer):
        """
        Only administrators can create classrooms.
        Teachers manage their assigned classrooms but cannot create
        additional classrooms.
        """

        role = self._get_role()

        if role == "TEACHER":
            raise PermissionDenied(
                "Teachers cannot create classrooms. "
                "You can manage your assigned classrooms."
            )

        if role == "STUDENT":
            raise PermissionDenied(
                "Students cannot create classrooms."
            )

        school = self.get_school()

        if school is None:
            if not self.request.user.is_superuser:
                raise PermissionDenied(
                    "Your account is not linked to a school."
                )

            serializer.save()
            return

        serializer.save(school=school)
