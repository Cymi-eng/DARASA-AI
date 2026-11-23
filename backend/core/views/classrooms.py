
from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS

from ..models import ClassRoom, Student
from ..permissions import IsAdminOrTeacher
from ..serializers import ClassRoomSerializer
from .base import SchoolScopedViewSet


class IsClassRoomManagerOrAssignedStudent(permissions.BasePermission):
    """
    Administrators and teachers can access classrooms
    according to their existing permissions.

    Students can only read their own assigned classroom.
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

        if profile.role in {"ADMIN", "TEACHER"}:
            return True

        if profile.role == "STUDENT":
            return request.method in SAFE_METHODS

        return False


class ClassRoomViewSet(SchoolScopedViewSet):
    """
    Classroom management API.

    Administrators manage classrooms.
    Teachers access classrooms assigned to them.
    Students can only view their own assigned classroom.
    """

    queryset = ClassRoom.objects.all()
    serializer_class = ClassRoomSerializer

    def get_permissions(self):
        return [IsClassRoomManagerOrAssignedStudent()]

    def _is_teacher(self):
        user = self.request.user

        return (
            user.is_authenticated
            and not user.is_superuser
            and hasattr(user, "profile")
            and user.profile.role == "TEACHER"
        )

    def _is_student(self):
        user = self.request.user

        return (
            user.is_authenticated
            and not user.is_superuser
            and hasattr(user, "profile")
            and user.profile.role == "STUDENT"
        )

    def get_queryset(self):
        school = self.get_school()

        queryset = ClassRoom.objects.select_related(
            "school"
        )

        if school is not None:
            queryset = queryset.filter(school=school)

        user = self.request.user

        if self._is_teacher():
            queryset = queryset.filter(
                teachers__user=user
            ).distinct()

        elif self._is_student():
            student = Student.objects.filter(
                user=user
            ).only(
                "classroom_id"
            ).first()

            if not student or not student.classroom_id:
                return queryset.none()

            queryset = queryset.filter(
                pk=student.classroom_id
            )

        grade = self.request.query_params.get("grade")

        if grade:
            queryset = queryset.filter(grade=grade)

        return queryset.order_by("grade", "name")

    def perform_create(self, serializer):
        """
        Only administrators can create classrooms.
        """

        if self._is_teacher():
            raise PermissionDenied(
                "Teachers cannot create classrooms."
            )

        if self._is_student():
            raise PermissionDenied(
                "Students cannot create classrooms."
            )

        school = self.get_school()

        if school is None:
            serializer.save()
            return

        serializer.save(school=school)
