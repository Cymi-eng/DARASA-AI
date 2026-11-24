
from rest_framework import status, viewsets
from rest_framework.response import Response

from ..models import ClassRoom, Competency, FeePayment, Student, Teacher
from ..permissions import HasSchoolAccess


class DashboardViewSet(viewsets.ViewSet):
    permission_classes = [HasSchoolAccess]

    def list(self, request):
        user = request.user
        profile = getattr(user, "profile", None)

        if not profile or not profile.school_id:
            return Response(
                {
                    "success": False,
                    "message": "Your account is not linked to a school.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        role = str(profile.role).upper()
        school = profile.school

        # Students must use their dedicated student dashboard.
        if role == "STUDENT":
            return Response(
                {
                    "success": False,
                    "message": (
                        "Student accounts cannot access the administrative "
                        "dashboard."
                    ),
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        # School administrators and bursars can view school-wide statistics.
        if role in {"ADMIN", "BURSAR"}:
            data = {
                "students": Student.objects.filter(
                    school=school,
                    approval_status="APPROVED",
                    classroom__isnull=False,
                ).count(),
                "teachers": Teacher.objects.filter(
                    school=school,
                ).count(),
                "classrooms": ClassRoom.objects.filter(
                    school=school,
                ).count(),
                "assessments": Competency.objects.filter(
                    student__school=school,
                    student__approval_status="APPROVED",
                    student__classroom__isnull=False,
                ).count(),
                "payments": (
                    FeePayment.objects.filter(
                        student__school=school,
                    ).count()
                    if role == "BURSAR"
                    else 0
                ),
            }

            return Response(data, status=status.HTTP_200_OK)

        # Teachers only see statistics for their assigned classrooms.
        if role == "TEACHER":
            teacher = Teacher.objects.filter(
                user=user,
                school=school,
            ).first()

            if teacher is None:
                return Response(
                    {
                        "success": False,
                        "message": "No teacher profile is linked to your account.",
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

            classrooms = teacher.classrooms.filter(
                school=school,
            ).distinct()

            classroom_ids = classrooms.values_list("id", flat=True)

            approved_students = Student.objects.filter(
                school=school,
                classroom_id__in=classroom_ids,
                approval_status="APPROVED",
                classroom__isnull=False,
            ).distinct()

            data = {
                "students": approved_students.count(),
                "teachers": 1,
                "classrooms": classrooms.count(),
                "assessments": Competency.objects.filter(
                    student__in=approved_students,
                ).count(),
                "payments": 0,
            }

            return Response(data, status=status.HTTP_200_OK)

        return Response(
            {
                "success": False,
                "message": "Your account role cannot access this dashboard.",
            },
            status=status.HTTP_403_FORBIDDEN,
        )
