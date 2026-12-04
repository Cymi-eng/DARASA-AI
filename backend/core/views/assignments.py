
from django.utils import timezone
from django.db import transaction
from django.db.models import Count, Prefetch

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

from core.models.learning_streak import record_learning_activity

from core.serializers import (
    AssignmentSerializer,
    AssignmentSubmissionSerializer,
    AssignmentGradeSerializer,
)


def normalize_answer(value):
    """Normalize text answers for simple case-insensitive matching."""
    return " ".join(str(value or "").strip().casefold().split())


def mark_submission(assignment, answers):
    """
    Automatically mark supported objective questions.

    Multiple choice and short answer questions are auto-marked
    only when the assignment's auto_mark setting is enabled.
    Long answers always require teacher review.
    """
    question_results = {}
    auto_marks = 0

    for question in assignment.questions:
        question_id = str(question["id"])
        question_type = question.get("type", "LONG_ANSWER")
        max_marks = int(question.get("marks", 0))
        student_answer = answers.get(question_id, "")

        result = {
            "question_id": question_id,
            "question": question.get("question", ""),
            "type": question_type,
            "max_marks": max_marks,
            "marks_awarded": 0,
            "marking_status": "MANUAL",
            "is_correct": None,
        }

        if assignment.auto_mark and question_type == "MULTIPLE_CHOICE":
            correct_answer = str(question.get("correct_answer", ""))
            selected_answer = str(student_answer or "")

            is_correct = selected_answer == correct_answer
            awarded = max_marks if is_correct else 0

            result.update({
                "marks_awarded": awarded,
                "marking_status": "AUTO",
                "is_correct": is_correct,
            })

            auto_marks += awarded

        elif assignment.auto_mark and question_type == "SHORT_ANSWER":
            accepted_answer = normalize_answer(
                question.get("accepted_answer", "")
            )
            submitted_answer = normalize_answer(student_answer)

            is_correct = (
                bool(submitted_answer)
                and submitted_answer == accepted_answer
            )
            awarded = max_marks if is_correct else 0

            result.update({
                "marks_awarded": awarded,
                "marking_status": "AUTO",
                "is_correct": is_correct,
            })

            auto_marks += awarded

        question_results[question_id] = result

    has_manual_questions = any(
        result["marking_status"] == "MANUAL"
        for result in question_results.values()
    )

    return question_results, auto_marks, has_manual_questions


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

    def optimize_queryset(self, queryset, student=None):
        """
        Reduce database queries when loading assignment lists.

        Counts submissions in the main query and preloads the
        current student's submissions when viewing as a student.
        """
        queryset = queryset.select_related(
            "classroom",
            "teacher",
        ).annotate(
            _submission_count=Count(
                "submissions",
                distinct=True,
            )
        )

        if student:
            queryset = queryset.prefetch_related(
                Prefetch(
                    "submissions",
                    queryset=AssignmentSubmission.objects.filter(
                        student=student
                    ).select_related("student", "assignment"),
                    to_attr="current_student_submissions",
                )
            )

        return queryset

    def get_queryset(self):
        user = self.request.user
        role = self.get_role()
        school_id = self.get_school_id()

        if user.is_superuser or role == "PLATFORM_ADMIN":
            return self.optimize_queryset(
                Assignment.objects.all()
            )

        if role == "TEACHER":
            teacher = self.get_teacher()

            if not teacher:
                return Assignment.objects.none()

            queryset = Assignment.objects.filter(
                teacher=user,
                school_id=teacher.school_id,
                classroom__in=teacher.classrooms.all(),
            ).distinct()

            return self.optimize_queryset(queryset)

        if role in ["ADMIN", "SCHOOL_ADMIN"]:
            if not school_id:
                return Assignment.objects.none()

            queryset = Assignment.objects.filter(
                school_id=school_id
            )

            return self.optimize_queryset(queryset)

        if role == "STUDENT":
            student = self.get_student()

            if (
                not student
                or student.approval_status != "APPROVED"
                or not student.classroom_id
            ):
                return Assignment.objects.none()

            queryset = Assignment.objects.filter(
                school_id=student.school_id,
                classroom_id=student.classroom_id,
                status="PUBLISHED",
            )

            return self.optimize_queryset(
                queryset,
                student=student,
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
                {"detail": "Only teachers can delete assignments."},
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

        valid_question_ids = {
            str(question["id"])
            for question in assignment.questions
        }

        supplied_question_ids = {
            str(question_id)
            for question_id in answers.keys()
        }

        if not supplied_question_ids.issubset(valid_question_ids):
            return Response(
                {"answers": "Your submission contains an unknown question."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        question_results, auto_marks, has_manual_questions = (
            mark_submission(assignment, answers)
        )

        if has_manual_questions:
            submission_status = "SUBMITTED"
            final_marks = None
            manual_marks = None
        else:
            submission_status = "GRADED"
            final_marks = auto_marks
            manual_marks = 0

        with transaction.atomic():
            submission = AssignmentSubmission.objects.create(
                assignment=assignment,
                student=student,
                answers=answers,
                question_results=question_results,
                auto_marks_awarded=auto_marks,
                manual_marks_awarded=manual_marks,
                marks_awarded=final_marks,
                status=submission_status,
                graded_at=(
                    timezone.now()
                    if submission_status == "GRADED"
                    else None
                ),
            )

            record_learning_activity(student)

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
            return AssignmentSubmission.objects.select_related(
                "student",
                "assignment",
                "assignment__teacher",
            )

        if role == "TEACHER":
            return AssignmentSubmission.objects.filter(
                assignment__teacher=user,
                assignment__classroom__in=(
                    Teacher.objects.filter(
                        user=user
                    ).values("classrooms")
                ),
            ).select_related(
                "student",
                "assignment",
                "assignment__teacher",
            )

        if role in ["ADMIN", "SCHOOL_ADMIN"]:
            profile = getattr(user, "profile", None)

            if not profile or not profile.school_id:
                return AssignmentSubmission.objects.none()

            return AssignmentSubmission.objects.filter(
                assignment__school_id=profile.school_id
            ).select_related(
                "student",
                "assignment",
                "assignment__teacher",
            )

        if role == "STUDENT":
            student = Student.objects.filter(user=user).first()

            if not student:
                return AssignmentSubmission.objects.none()

            return AssignmentSubmission.objects.filter(
                student=student
            ).select_related(
                "student",
                "assignment",
                "assignment__teacher",
            )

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

        if submission.status == "GRADED":
            return Response(
                {"detail": "This submission has already been graded."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AssignmentGradeSerializer(
            submission,
            data=request.data,
            partial=True,
        )

        serializer.is_valid(raise_exception=True)

        if "manual_marks_awarded" not in request.data:
            return Response(
                {
                    "manual_marks_awarded": (
                        "Please provide marks for the questions "
                        "requiring manual review."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        manual_marks = serializer.validated_data[
            "manual_marks_awarded"
        ]

        auto_marks = submission.auto_marks_awarded or 0
        final_marks = auto_marks + manual_marks

        if final_marks > submission.assignment.total_marks:
            return Response(
                {"detail": "The final score exceeds the assignment total."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            submission.manual_marks_awarded = manual_marks
            submission.marks_awarded = final_marks
            submission.feedback = serializer.validated_data.get(
                "feedback",
                submission.feedback,
            )
            submission.status = "GRADED"
            submission.graded_by = request.user
            submission.graded_at = timezone.now()

            submission.save(
                update_fields=[
                    "manual_marks_awarded",
                    "marks_awarded",
                    "feedback",
                    "status",
                    "graded_by",
                    "graded_at",
                ]
            )

        return Response(
            AssignmentSubmissionSerializer(submission).data
        )
