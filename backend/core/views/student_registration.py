
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from ..models import ClassRoom, School
from ..serializers import ClassRoomSerializer
from ..serializers.student_registration import (
    DEFAULT_SCHOOL_ID,
    StudentRegistrationSerializer,
)


class StudentRegistrationClassroomsView(generics.ListAPIView):
    """
    Public, read-only classroom list for student registration.

    Only classrooms belonging to the configured registration
    school are exposed.
    """

    serializer_class = ClassRoomSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_queryset(self):
        try:
            school = School.objects.get(pk=DEFAULT_SCHOOL_ID)
        except School.DoesNotExist:
            return ClassRoom.objects.none()

        queryset = ClassRoom.objects.filter(
            school=school,
            teachers__isnull=False,
        ).distinct()

        grade = self.request.query_params.get("grade")

        if grade:
            queryset = queryset.filter(grade=grade)

        return queryset.order_by("grade", "name")


class StudentRegistrationView(generics.CreateAPIView):
    serializer_class = StudentRegistrationSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student = serializer.save()

        return Response(
            {
                "message": (
                    "Your student account has been created successfully. "
                    "Your classroom request is awaiting teacher approval."
                ),
                "student": {
                    "id": student.id,
                    "first_name": student.first_name,
                    "last_name": student.last_name,
                    "admission_number": student.admission_number,
                    "grade": student.grade,
                    "classroom": None,
                    "requested_classroom": (
                        student.requested_classroom_id
                    ),
                    "approval_status": student.approval_status,
                    "has_account": True,
                },
            },
            status=status.HTTP_201_CREATED,
        )
