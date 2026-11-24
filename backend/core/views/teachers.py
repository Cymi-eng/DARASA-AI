
from rest_framework.exceptions import PermissionDenied

from ..models import Teacher
from ..permissions import IsSchoolAdmin
from ..serializers import TeacherSerializer
from .base import SchoolScopedViewSet


class TeacherViewSet(SchoolScopedViewSet):
    """
    Teacher management API.

    School administrators can manage teachers belonging
    to their own school.

    Platform superusers retain cross-school access.
    """

    queryset = Teacher.objects.all()
    serializer_class = TeacherSerializer
    permission_classes = [IsSchoolAdmin]

    def get_permissions(self):
        return [IsSchoolAdmin()]

    def get_queryset(self):
        school = self.get_school()

        queryset = Teacher.objects.select_related(
            "user",
            "school",
        ).prefetch_related(
            "classrooms",
        )

        # Only platform superusers may access records
        # across multiple schools.
        if self.request.user.is_superuser:
            return queryset.order_by(
                "user__first_name",
                "user__last_name",
            )

        if school is None:
            return queryset.none()

        return queryset.filter(
            school=school,
        ).order_by(
            "user__first_name",
            "user__last_name",
        )

    def perform_create(self, serializer):
        user = self.request.user
        school = self.get_school()

        if user.is_superuser:
            serializer.save()
            return

        if school is None:
            raise PermissionDenied(
                "Your administrator account is not linked to a school."
            )

        serializer.save(school=school)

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
