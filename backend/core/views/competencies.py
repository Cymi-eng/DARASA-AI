
from django.db.models import Count

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from ..models import Competency, Student
from ..permissions import IsAdminOrTeacher, IsApprovedStudent
from ..serializers import CompetencySerializer
from .base import SchoolScopedViewSet


class CompetencyViewSet(SchoolScopedViewSet):
    """
    CBC competency assessment API.

    School administrators:
        Can access learners within their school.

    Teachers:
        Can access learners in classrooms assigned to them.

    Approved students:
        Can only read their own competency data.

    Pending and rejected students:
        Cannot access competency records or learning summaries.
    """

    queryset = Competency.objects.all()
    serializer_class = CompetencySerializer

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

    def get_permissions(self):
        if self._is_student():
            if (
                self.request.method in SAFE_METHODS
                and self.action != "classroom_summary"
            ):
                return [IsApprovedStudent()]

            return [IsAdminOrTeacher()]

        return [IsAdminOrTeacher()]

    def _teacher_can_access_student(self, student):
        if not self._is_teacher():
            return True

        return (
            student.classroom is not None
            and student.classroom.teachers.filter(
                user=self.request.user
            ).exists()
        )

    def _student_can_access_student(self, student):
        if not self._is_student():
            return True

        return (
            student.user_id == self.request.user.id
            and student.approval_status == "APPROVED"
            and student.classroom_id is not None
        )

    def _validate_student_access(self, student):
        school = self.get_school()

        if (
            school is not None
            and student.school_id != school.id
        ):
            raise ValidationError(
                {
                    "student": (
                        "Student does not belong "
                        "to your school."
                    )
                }
            )

        if not self._student_can_access_student(student):
            raise ValidationError(
                {
                    "student": (
                        "Students can only access their own "
                        "competency records after registration "
                        "approval."
                    )
                }
            )

        if not self._teacher_can_access_student(student):
            raise ValidationError(
                {
                    "student": (
                        "You can only assess students "
                        "in your assigned classrooms."
                    )
                }
            )

    def _student_is_accessible(self, student):
        school = self.get_school()

        if (
            school is not None
            and student.school_id != school.id
        ):
            return False

        if not self._student_can_access_student(student):
            return False

        return self._teacher_can_access_student(student)

    def get_queryset(self):
        school = self.get_school()

        queryset = Competency.objects.all().select_related(
            "student",
            "student__user",
            "student__school",
            "student__classroom",
        )

        if school is not None:
            queryset = queryset.filter(
                student__school=school
            )

        if self._is_student():
            queryset = queryset.filter(
                student__user=self.request.user,
                student__approval_status="APPROVED",
                student__classroom__isnull=False,
            )

        elif self._is_teacher():
            queryset = queryset.filter(
                student__classroom__teachers__user=self.request.user
            ).distinct()

        student = self.request.query_params.get("student")

        if student and not self._is_student():
            queryset = queryset.filter(
                student_id=student
            )

        learning_area = self.request.query_params.get(
            "learning_area"
        )

        if learning_area:
            queryset = queryset.filter(
                learning_area=learning_area
            )

        strand = self.request.query_params.get("strand")

        if strand:
            queryset = queryset.filter(
                strand=strand
            )

        sub_strand = self.request.query_params.get(
            "sub_strand"
        )

        if sub_strand:
            queryset = queryset.filter(
                sub_strand=sub_strand
            )

        mastery_level = self.request.query_params.get(
            "mastery_level"
        )

        if mastery_level:
            queryset = queryset.filter(
                mastery_level=mastery_level
            )

        assessed_on = self.request.query_params.get(
            "assessed_on"
        )

        if assessed_on:
            queryset = queryset.filter(
                assessed_on=assessed_on
            )

        assessed_from = self.request.query_params.get(
            "assessed_from"
        )

        if assessed_from:
            queryset = queryset.filter(
                assessed_on__gte=assessed_from
            )

        assessed_to = self.request.query_params.get(
            "assessed_to"
        )

        if assessed_to:
            queryset = queryset.filter(
                assessed_on__lte=assessed_to
            )

        return queryset.order_by(
            "-assessed_on",
            "-created_at",
        )

    def perform_create(self, serializer):
        student = serializer.validated_data["student"]

        self._validate_student_access(student)

        serializer.save()

    def perform_update(self, serializer):
        student = serializer.validated_data.get(
            "student",
            serializer.instance.student,
        )

        self._validate_student_access(student)

        serializer.save()

    def _mastery_distribution(self, competencies):
        total = competencies.count()

        distribution = {
            "EE": 0,
            "ME": 0,
            "AE": 0,
            "BE": 0,
        }

        for item in competencies.values(
            "mastery_level"
        ).annotate(
            total=Count("id")
        ):
            distribution[item["mastery_level"]] = (
                item["total"]
            )

        percentages = {}

        for level, count in distribution.items():
            percentages[level] = (
                round((count / total) * 100, 2)
                if total
                else 0
            )

        return {
            "counts": distribution,
            "percentages": percentages,
        }

    @action(
        detail=False,
        methods=["get"],
        url_path=r"student/(?P<student_id>[^/.]+)/summary",
    )
    def student_summary(self, request, student_id=None):
        try:
            student = Student.objects.select_related(
                "school",
                "classroom",
                "user",
            ).get(
                id=student_id
            )
        except Student.DoesNotExist:
            return Response(
                {
                    "detail": "Student not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if not self._student_is_accessible(student):
            return Response(
                {
                    "detail": "Student not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        competencies = Competency.objects.filter(
            student=student
        )

        total_assessments = competencies.count()

        mastery = self._mastery_distribution(
            competencies
        )

        learning_area_counts = {}

        for item in competencies.values(
            "learning_area"
        ).annotate(
            total=Count("id")
        ):
            learning_area_counts[
                item["learning_area"]
            ] = item["total"]

        intervention_required = (
            mastery["counts"]["BE"] > 0
            or mastery["counts"]["AE"]
            > mastery["counts"]["EE"]
        )

        return Response(
            {
                "student": {
                    "id": student.id,
                    "name": (
                        f"{student.first_name} "
                        f"{student.last_name}"
                    ),
                    "admission_number": (
                        student.admission_number
                    ),
                    "grade": student.grade,
                    "classroom": (
                        student.classroom.name
                        if student.classroom
                        else None
                    ),
                },
                "total_assessments": total_assessments,
                "mastery_distribution": mastery,
                "assessments_by_learning_area": (
                    learning_area_counts
                ),
                "intervention_required": (
                    intervention_required
                ),
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=False,
        methods=["get"],
        url_path=r"student/(?P<student_id>[^/.]+)/interventions",
    )
    def student_interventions(
        self,
        request,
        student_id=None,
    ):
        try:
            student = Student.objects.select_related(
                "school",
                "classroom",
                "user",
            ).get(
                id=student_id
            )
        except Student.DoesNotExist:
            return Response(
                {
                    "detail": "Student not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if not self._student_is_accessible(student):
            return Response(
                {
                    "detail": "Student not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        competencies = Competency.objects.filter(
            student=student
        ).order_by(
            "learning_area",
            "strand",
            "sub_strand",
            "-assessed_on",
            "-created_at",
        )

        latest_assessments = {}

        for competency in competencies:
            key = (
                competency.learning_area,
                competency.strand,
                competency.sub_strand,
            )

            if key not in latest_assessments:
                latest_assessments[key] = competency

        interventions = []

        for competency in latest_assessments.values():
            if competency.mastery_level not in [
                "BE",
                "AE",
            ]:
                continue

            interventions.append(
                {
                    "learning_area": (
                        competency.learning_area
                    ),
                    "strand": competency.strand,
                    "sub_strand": competency.sub_strand,
                    "mastery_level": (
                        competency.mastery_level
                    ),
                    "assessed_on": (
                        competency.assessed_on
                    ),
                    "priority": (
                        "high"
                        if competency.mastery_level == "BE"
                        else "medium"
                    ),
                    "reason": (
                        "Below Expectation"
                        if competency.mastery_level == "BE"
                        else "Approaches Expectation"
                    ),
                }
            )

        return Response(
            {
                "student": {
                    "id": student.id,
                    "name": (
                        f"{student.first_name} "
                        f"{student.last_name}"
                    ),
                    "admission_number": (
                        student.admission_number
                    ),
                    "grade": student.grade,
                    "classroom": (
                        student.classroom.name
                        if student.classroom
                        else None
                    ),
                },
                "total_interventions": len(
                    interventions
                ),
                "intervention_required": bool(
                    interventions
                ),
                "interventions": interventions,
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=False,
        methods=["get"],
        url_path=r"classroom/(?P<classroom_id>[^/.]+)/summary",
    )
    def classroom_summary(
        self,
        request,
        classroom_id=None,
    ):
        school = self.get_school()

        students = Student.objects.filter(
            classroom_id=classroom_id
        )

        if school is not None:
            students = students.filter(
                school=school
            )

        if self._is_teacher():
            students = students.filter(
                classroom__teachers__user=self.request.user
            )

        students = students.select_related(
            "classroom",
            "school",
        )

        if not students.exists():
            return Response(
                {
                    "detail": "Classroom not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        student_ids = students.values_list(
            "id",
            flat=True,
        )

        competencies = Competency.objects.filter(
            student_id__in=student_ids
        )

        total_assessments = competencies.count()

        mastery = self._mastery_distribution(
            competencies
        )

        learning_area_counts = {}

        for item in competencies.values(
            "learning_area"
        ).annotate(
            total=Count("id")
        ):
            learning_area_counts[
                item["learning_area"]
            ] = item["total"]

        intervention_students = []

        for student in students:
            student_competencies = Competency.objects.filter(
                student=student
            )

            student_mastery = self._mastery_distribution(
                student_competencies
            )

            if (
                student_mastery["counts"]["BE"] > 0
                or (
                    student_mastery["counts"]["AE"]
                    > student_mastery["counts"]["EE"]
                )
            ):
                intervention_students.append(
                    {
                        "id": student.id,
                        "name": (
                            f"{student.first_name} "
                            f"{student.last_name}"
                        ),
                        "admission_number": (
                            student.admission_number
                        ),
                    }
                )

        first_student = students.first()

        return Response(
            {
                "classroom": {
                    "id": classroom_id,
                    "name": first_student.classroom.name,
                    "grade": first_student.grade,
                },
                "total_students": students.count(),
                "total_assessments": total_assessments,
                "mastery_distribution": mastery,
                "assessments_by_learning_area": (
                    learning_area_counts
                ),
                "intervention_required": bool(
                    intervention_students
                ),
                "intervention_students": (
                    intervention_students
                ),
            },
            status=status.HTTP_200_OK,
        )
