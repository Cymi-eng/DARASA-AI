
from django.db.models import Q
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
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

    def _is_admin(self):
        user = self.request.user

        return (
            user.is_authenticated
            and (
                user.is_superuser
                or (
                    hasattr(user, "profile")
                    and user.profile.role == "ADMIN"
                )
            )
        )

    def get_queryset(self):
        school = self.get_school()

        queryset = Student.objects.select_related(
            "user",
            "school",
            "classroom",
            "requested_classroom",
            "reviewed_by",
        )

        if school is not None:
            queryset = queryset.filter(school=school)

        user = self.request.user

        if self._is_student():
            queryset = queryset.filter(user=user)

        elif self._is_teacher():
            # Teachers see only:
            # 1. Students already assigned to their classrooms.
            # 2. Pending registration requests for their classrooms.
            #
            # They never see all unassigned students or students
            # belonging to another teacher's classroom.
            queryset = queryset.filter(
                Q(classroom__teachers__user=user)
                | Q(
                    approval_status="PENDING",
                    requested_classroom__teachers__user=user,
                )
            ).distinct()

        grade = self.request.query_params.get("grade")

        if grade and not self._is_student():
            queryset = queryset.filter(grade=grade)

        classroom = self.request.query_params.get("classroom")

        if classroom and not self._is_student():
            queryset = queryset.filter(
                Q(classroom_id=classroom)
                | Q(requested_classroom_id=classroom)
            )

        return queryset.order_by(
            "first_name",
            "last_name",
        )

    def perform_create(self, serializer):
        # Students must create their own accounts through
        # the public student registration process.
        if self._is_teacher():
            raise PermissionDenied(
                "Students must register for their own accounts. "
                "Teachers cannot create student records."
            )

        school = self.get_school()

        if school is not None:
            serializer.save(school=school)
        else:
            serializer.save()

    def perform_update(self, serializer):
        if self._is_teacher():
            # Classroom assignment and approval must happen
            # through the dedicated approval endpoint.
            if "classroom" in serializer.validated_data:
                raise PermissionDenied(
                    "Use the student approval action to assign "
                    "a registered student to your classroom."
                )

            if "approval_status" in serializer.validated_data:
                raise PermissionDenied(
                    "You cannot change registration status "
                    "through the ordinary update endpoint."
                )

        serializer.save()

    def _get_teacher_profile(self):
        profile = getattr(self.request.user, "profile", None)

        if not profile or not profile.school_id:
            raise PermissionDenied(
                "Your teacher account is not associated "
                "with a school."
            )

        return profile

    def _ensure_teacher_owns_requested_classroom(self, student):
        if self._is_teacher():
            profile = self._get_teacher_profile()

            requested_classroom = student.requested_classroom

            if requested_classroom is None:
                raise ValidationError(
                    "This student has no requested classroom."
                )

            if requested_classroom.school_id != profile.school_id:
                raise PermissionDenied(
                    "This registration belongs to another school."
                )

            if not requested_classroom.teachers.filter(
                user=self.request.user
            ).exists():
                raise PermissionDenied(
                    "You can only review registrations "
                    "for classrooms assigned to you."
                )

        elif not self._is_admin():
            raise PermissionDenied(
                "Only teachers and school administrators "
                "can review student registrations."
            )

    @action(
        detail=False,
        methods=["get"],
        url_path="pending-approvals",
        permission_classes=[IsAdminOrTeacher],
    )
    def pending_approvals(self, request):
        """
        Return pending registrations.

        Teachers receive requests only for their assigned classrooms.
        Administrators can see all pending registrations in their school.
        """

        queryset = self.get_queryset().filter(
            approval_status="PENDING"
        )

        serializer = self.get_serializer(
            queryset,
            many=True,
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="approve",
        permission_classes=[IsAdminOrTeacher],
    )
    def approve(self, request, pk=None):
        """
        Approve a student's registration and assign
        the requested classroom.
        """

        student = self.get_object()

        self._ensure_teacher_owns_requested_classroom(student)

        if student.approval_status != "PENDING":
            raise ValidationError(
                "Only pending registrations can be approved."
            )

        classroom = student.requested_classroom

        if classroom is None:
            raise ValidationError(
                "The student has not requested a classroom."
            )

        if classroom.grade != student.grade:
            raise ValidationError(
                "The requested classroom does not match "
                "the student's grade."
            )

        if classroom.school_id != student.school_id:
            raise ValidationError(
                "The requested classroom does not belong "
                "to the student's school."
            )

        student.classroom = classroom
        student.approval_status = "APPROVED"
        student.reviewed_by = request.user
        student.reviewed_at = timezone.now()
        student.rejection_reason = ""

        student.save(
            update_fields=[
                "classroom",
                "approval_status",
                "reviewed_by",
                "reviewed_at",
                "rejection_reason",
            ]
        )

        return Response(
            {
                "detail": "Student registration approved successfully.",
                "student": self.get_serializer(student).data,
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="reject",
        permission_classes=[IsAdminOrTeacher],
    )
    def reject(self, request, pk=None):
        """
        Reject a student's registration.

        The student retains their account and can still log in
        to see their registration status.
        """

        student = self.get_object()

        self._ensure_teacher_owns_requested_classroom(student)

        if student.approval_status != "PENDING":
            raise ValidationError(
                "Only pending registrations can be rejected."
            )

        reason = str(
            request.data.get("reason", "")
        ).strip()

        student.classroom = None
        student.approval_status = "REJECTED"
        student.reviewed_by = request.user
        student.reviewed_at = timezone.now()
        student.rejection_reason = reason

        student.save(
            update_fields=[
                "classroom",
                "approval_status",
                "reviewed_by",
                "reviewed_at",
                "rejection_reason",
            ]
        )

        return Response(
            {
                "detail": "Student registration rejected.",
                "student": self.get_serializer(student).data,
            },
            status=status.HTTP_200_OK,
        )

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
        Pending and rejected students cannot access it.
        """

        student = self.get_object()

        if (
            self._is_student()
            and student.approval_status != "APPROVED"
        ):
            raise PermissionDenied(
                "Your registration must be approved "
                "before accessing adaptive learning."
            )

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
        Return targeted learning recommendations.

        Pending and rejected students cannot access them.
        """

        student = self.get_object()

        if (
            self._is_student()
            and student.approval_status != "APPROVED"
        ):
            raise PermissionDenied(
                "Your registration must be approved "
                "before accessing learning recommendations."
            )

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
