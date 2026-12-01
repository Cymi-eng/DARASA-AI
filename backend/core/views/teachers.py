
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from ..models import Teacher
from ..permissions import IsSchoolAdmin
from ..serializers import TeacherSerializer
from .base import SchoolScopedViewSet


class TeacherViewSet(SchoolScopedViewSet):
    """
    Manage existing teacher accounts.

    New teacher accounts must be created through email invitations.
    School administrators can update teacher details and classroom
    assignments within their own school.
    """

    queryset = Teacher.objects.all()
    serializer_class = TeacherSerializer
    permission_classes = [IsSchoolAdmin]

    def get_permissions(self):
        return [IsSchoolAdmin()]

    def get_queryset(self):
        school = self.get_school()

        queryset = (
            Teacher.objects
            .select_related("user", "school")
            .prefetch_related("classrooms")
        )

        if self.request.user.is_superuser:
            return queryset.order_by(
                "user__first_name",
                "user__last_name",
            )

        if school is None:
            return queryset.none()

        return queryset.filter(
            school=school
        ).order_by(
            "user__first_name",
            "user__last_name",
        )

    def create(self, request, *args, **kwargs):
        return Response(
            {
                "detail": (
                    "Direct teacher account creation is disabled. "
                    "Create teachers through email invitations."
                )
            },
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def perform_create(self, serializer):
        raise PermissionDenied(
            "Teacher accounts must be created through email invitations."
        )

    def perform_update(self, serializer):
        user = self.request.user
        school = self.get_school()

        if user.is_superuser:
            serializer.save()
            return

        if school is None:
            raise PermissionDenied(
                "Your administrator account is not linked to a school."
            )

        teacher = self.get_object()

        if teacher.school_id != school.id:
            raise PermissionDenied(
                "You cannot modify teachers belonging to another school."
            )

        serializer.save(school=school)
