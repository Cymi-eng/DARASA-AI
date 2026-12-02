from django.utils import timezone
from django.shortcuts import get_object_or_404

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.models import (
    Assignment,
    AssignmentSubmission,
    Student,
    Teacher,
)

from core.serializers import (
    AssignmentSerializer,
    AssignmentSubmissionSerializer,
    AssignmentGradeSerializer,
)


class AssignmentViewSet(viewsets.ModelViewSet):
    serializer_class = AssignmentSerializer
    permission_classes = [IsAuthenticated]

    def get_role(self):
        profile = getattr(self.request.user, "profile", None)
        return getattr(profile, "role", None)

    def get_school_id(self):
        profile = getattr(self.request.user, "profile", None)
        return getattr(profile, "school_id", None)

    def get_teacher(self):
        return Teacher.objects.filter(
            user=self.request.user
        ).first()

    def get_student(self):
        return Student.objects.filter(
            user=self.request.user
        ).first()

    def get_queryset(self):
        user = self.request.user
        role = self.get_role()
        school_id = self.get_school_id()

        if user.is_superuser or role == "PLATFORM_ADMIN":
            return Assignment.objects.all()

        if role == "TEACHER":
            teacher = self.get_teacher()

            if not teacher:
                return Assignment.objects.none()

            return Assignment.objects.filter(
                teacher=user,
                school_id=teacher.school_id,
                classroom__in=teacher.classrooms.all(),
            ).distinct()

        if role in ["ADMIN", "SCHOOL_ADMIN"]:
            if not school_id:
                return Assignment.objects.none()

            return Assignment.objects.filter(
                school_id=school_id
            )

        if role == "STUDENT":
            student = self.get_student()

            if (
                not student
                or student.approval_status != "APPROVED"
                or not student.classroom_id
            ):
                return Assignment.objects.none()

            return Assignment.objects.filter(
                school_id=student.school_id,
                classroom_id=student.classroom_id,
                status="PUBLISHED",
            )

        return Assignment.objects.none()

    def create(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can create assignments."},
                status=status.HTTP_403_FORBIDDEN,
            )

        teacher = self.get_teacher()

        if not teacher:
            return Response(
                {"detail": "Teacher profile not found."},
                status=status.HTTP_403_FORBIDDEN,
            )

        classroom_id = request.data.get("classroom")

        if not classroom_id:
            return Response(
                {"classroom": "Please select a classroom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not teacher.classrooms.filter(
            id=classroom_id
        ).exists():
            return Response(
                {
                    "detail": (
                        "You can only create assignments "
                        "for classrooms assigned to you."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        serializer.save(
            school=teacher.school,
            teacher=request.user,
        )

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only the assignment teacher can edit it."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only the assignment teacher can edit it."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only the assignment teacher can delete it."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        if self.get_role() != "STUDENT":
            return Response(
                {"detail": "Only students can submit assignments."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignment = self.get_object()
        student = self.get_student()

        if (
            not student
            or student.approval_status != "APPROVED"
            or not student.classroom_id
        ):
            return Response(
                {"detail": "Your classroom access is not approved."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if AssignmentSubmission.objects.filter(
            assignment=assignment,
            student=student,
        ).exists():
            return Response(
                {"detail": "You have already submitted this assignment."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            assignment.due_date
            and timezone.now() > assignment.due_date
            and not assignment.allow_late_submission
        ):
            return Response(
                {"detail": "The submission deadline has passed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        answers = request.data.get("answers")

        if not isinstance(answers, dict) or not answers:
            return Response(
                {"answers": "Please provide your answers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        submission = AssignmentSubmission.objects.create(
            assignment=assignment,
            student=student,
            answers=answers,
        )

        return Response(
            AssignmentSubmissionSerializer(submission).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get"])
    def my_submission(self, request, pk=None):
        if self.get_role() != "STUDENT":
            return Response(
                {"detail": "This endpoint is for students."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignment = self.get_object()
        student = self.get_student()

        submission = AssignmentSubmission.objects.filter(
            assignment=assignment,
            student=student,
        ).first()

        if not submission:
            return Response(
                {"detail": "You have not submitted this assignment."},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response(
            AssignmentSubmissionSerializer(submission).data
        )

    @action(detail=True, methods=["get"])
    def submissions(self, request, pk=None):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can view submissions."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignment = self.get_object()

        submissions = assignment.submissions.select_related(
            "student",
            "assignment",
        ).all()

        serializer = AssignmentSubmissionSerializer(
            submissions,
            many=True,
        )

        return Response(serializer.data)


class AssignmentSubmissionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AssignmentSubmissionSerializer
    permission_classes = [IsAuthenticated]

    def get_role(self):
        profile = getattr(self.request.user, "profile", None)
        return getattr(profile, "role", None)

    def get_queryset(self):
        user = self.request.user
        role = self.get_role()

        if user.is_superuser or role == "PLATFORM_ADMIN":
            return AssignmentSubmission.objects.all()

        if role == "TEACHER":
            return AssignmentSubmission.objects.filter(
                assignment__teacher=user,
                assignment__classroom__in=(
                    Teacher.objects.filter(
                        user=user
                    ).values("classrooms")
                ),
            ).select_related("student", "assignment")

        if role in ["ADMIN", "SCHOOL_ADMIN"]:
            profile = getattr(user, "profile", None)

            if not profile or not profile.school_id:
                return AssignmentSubmission.objects.none()

            return AssignmentSubmission.objects.filter(
                assignment__school_id=profile.school_id
            ).select_related("student", "assignment")

        if role == "STUDENT":
            student = Student.objects.filter(user=user).first()

            if not student:
                return AssignmentSubmission.objects.none()

            return AssignmentSubmission.objects.filter(
                student=student
            ).select_related("student", "assignment")

        return AssignmentSubmission.objects.none()

    @action(detail=True, methods=["patch"])
    def grade(self, request, pk=None):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can grade submissions."},
                status=status.HTTP_403_FORBIDDEN,
            )

        submission = self.get_object()

        if submission.assignment.teacher_id != request.user.id:
            return Response(
                {"detail": "You cannot grade another teacher's work."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = AssignmentGradeSerializer(
            submission,
            data=request.data,
            partial=True,
        )

        serializer.is_valid(raise_exception=True)

        serializer.save(
            status="GRADED",
            graded_by=request.user,
            graded_at=timezone.now(),
        )

        return Response(
            AssignmentSubmissionSerializer(submission).data
        )