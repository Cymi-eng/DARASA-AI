
from django.db.models import Q

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from ..models import Student
from ..permissions import IsAdminOrTeacher, IsStudent
from ..serializers import StudentSerializer
from ..services.adaptive_learning import AdaptiveLearningService
from .base import SchoolScopedViewSet


class StudentViewSet(SchoolScopedViewSet):
    queryset = Student.objects.all()
    serializer_class = StudentSerializer

    def get_permissions(self):
        user = self.request.user

        if (
            user.is_authenticated
            and not user.is_superuser
            and hasattr(user, "profile")
            and user.profile.role == "STUDENT"
        ):
            if self.request.method in SAFE_METHODS:
                return [IsStudent()]

            return [IsAdminOrTeacher()]

        return [IsAdminOrTeacher()]

    def _is_student(self):
        user = self.request.user

        return (
            user.is_authenticated
            and not user.is_superuser
            and hasattr(user, "profile")
            and user.profile.role == "STUDENT"
        )

    def _is_teacher(self):
        user = self.request.user

        return (
            user.is_authenticated
            and not user.is_superuser
            and hasattr(user, "profile")
            and user.profile.role == "TEACHER"
        )

    def get_queryset(self):
        school = self.get_school()

        queryset = Student.objects.select_related(
            "user",
            "school",
            "classroom",
        )

        if school is not None:
            queryset = queryset.filter(school=school)

        user = self.request.user

        if self._is_student():
            queryset = queryset.filter(user=user)

        elif self._is_teacher():
            # Teachers can see:
            # 1. Students already assigned to their classrooms.
            # 2. Students who have registered but are not
            #    assigned to any classroom yet.
            #
            # Students assigned to another teacher's classroom
            # remain hidden.
            queryset = queryset.filter(
                Q(classroom__isnull=True)
                | Q(classroom__teachers__user=user)
            ).distinct()

        grade = self.request.query_params.get("grade")

        if grade and not self._is_student():
            queryset = queryset.filter(grade=grade)

        classroom = self.request.query_params.get("classroom")

        if classroom and not self._is_student():
            queryset = queryset.filter(
                classroom_id=classroom
            )

        return queryset.order_by(
            "first_name",
            "last_name",
        )

    def perform_create(self, serializer):
        # Students must create their own accounts through
        # the public student registration process.
        # Teachers must not create duplicate student records.
        if self._is_teacher():
            raise PermissionDenied(
                "Students must register for their own accounts. "
                "Teachers can manage existing student records."
            )

        school = self.get_school()

        if school is not None:
            serializer.save(school=school)
        else:
            serializer.save()

    def perform_update(self, serializer):
        if self._is_teacher():
            user = self.request.user
            profile = getattr(user, "profile", None)

            if not profile or not profile.school_id:
                raise PermissionDenied(
                    "Your teacher account is not associated "
                    "with a school."
                )

            # The target classroom must be assigned to this teacher.
            classroom = serializer.validated_data.get(
                "classroom",
                serializer.instance.classroom,
            )

            if classroom is not None:
                if classroom.school_id != profile.school_id:
                    raise PermissionDenied(
                        "You cannot assign a student to "
                        "another school's classroom."
                    )

                if not classroom.teachers.filter(
                    user=user
                ).exists():
                    raise PermissionDenied(
                        "You can only assign students to "
                        "classrooms assigned to you."
                    )

                # Prevent assigning a student to a classroom
                # belonging to a different grade.
                grade = serializer.validated_data.get(
                    "grade",
                    serializer.instance.grade,
                )

                if classroom.grade != grade:
                    raise PermissionDenied(
                        "The classroom grade must match "
                        "the student's grade."
                    )

        serializer.save()

    @action(
        detail=False,
        methods=["get"],
        url_path="me",
        permission_classes=[IsStudent],
    )
    def me(self, request):
        """
        Return the authenticated student's own learner record.
        """

        student = self.get_queryset().first()

        if student is None:
            return Response(
                {
                    "detail": (
                        "No student record is linked "
                        "to this account."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = self.get_serializer(student)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["get"],
        url_path="adaptive-profile",
    )
    def adaptive_profile(self, request, pk=None):
        """
        Return the student's adaptive learning profile.
        """

        student = self.get_object()

        service = AdaptiveLearningService(
            student=student
        )

        profile = service.generate_profile()

        return Response(
            profile,
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["get"],
        url_path="recommendations",
    )
    def recommendations(self, request, pk=None):
        """
        Return targeted learning recommendations
        for the student.
        """

        student = self.get_object()

        service = AdaptiveLearningService(
            student=student
        )

        recommendations = (
            service.generate_recommendations()
        )

        return Response(
            recommendations,
            status=status.HTTP_200_OK,
        )
