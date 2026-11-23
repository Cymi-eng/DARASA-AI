
from rest_framework import generics
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

from ..serializers.student_registration import (
    StudentRegistrationSerializer,
)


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
                    "You can now log in using your admission number."
                ),
                "student": {
                    "id": student.id,
                    "first_name": student.first_name,
                    "last_name": student.last_name,
                    "admission_number": student.admission_number,
                    "grade": student.grade,
                    "classroom": None,
                    "has_account": True,
                },
            },
            status=status.HTTP_201_CREATED,
        )
