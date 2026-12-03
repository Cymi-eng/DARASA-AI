
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import (
    JSONParser,
    FormParser,
    MultiPartParser,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.models import Note, Student, Teacher
from core.serializers.note import NoteSerializer


class NoteViewSet(viewsets.ModelViewSet):
    serializer_class = NoteSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, FormParser, MultiPartParser]

    def get_role(self):
        profile = getattr(self.request.user, "profile", None)
        return getattr(profile, "role", None)

    def get_queryset(self):
        user = self.request.user
        role = self.get_role()

        if user.is_superuser or role == "PLATFORM_ADMIN":
            return Note.objects.all().select_related(
                "teacher", "classroom", "school"
            )

        if role == "TEACHER":
            teacher = Teacher.objects.filter(user=user).first()

            if not teacher:
                return Note.objects.none()

            return Note.objects.filter(
                teacher=user,
                school=teacher.school,
                classroom__in=teacher.classrooms.all(),
            ).select_related("teacher", "classroom")

        if role in ["ADMIN", "SCHOOL_ADMIN"]:
            school_id = getattr(
                getattr(user, "profile", None),
                "school_id",
                None,
            )
            return Note.objects.filter(
                school_id=school_id
            ).select_related("teacher", "classroom")

        if role == "STUDENT":
            student = Student.objects.filter(user=user).first()

            if (
                not student
                or student.approval_status != "APPROVED"
                or not student.classroom_id
            ):
                return Note.objects.none()

            return Note.objects.filter(
                school_id=student.school_id,
                classroom_id=student.classroom_id,
                status=Note.PUBLISHED,
            ).select_related("teacher", "classroom")

        return Note.objects.none()

    def create(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can create notes."},
                status=status.HTTP_403_FORBIDDEN,
            )

        teacher = Teacher.objects.filter(user=request.user).first()

        if not teacher:
            return Response(
                {"detail": "Teacher profile not found."},
                status=status.HTTP_403_FORBIDDEN,
            )

        classroom_id = request.data.get("classroom")

        if not classroom_id or not teacher.classrooms.filter(
            id=classroom_id,
            school=teacher.school,
        ).exists():
            return Response(
                {"detail": "Select one of your assigned classrooms."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        note = serializer.save(
            school=teacher.school,
            teacher=request.user,
        )

        if note.status == Note.PUBLISHED:
            note.published_at = timezone.now()
            note.save(update_fields=["published_at"])

        return Response(
            self.get_serializer(note).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can edit notes."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)

    def perform_update(self, serializer):
        note = serializer.save()

        if note.status == Note.PUBLISHED and not note.published_at:
            note.published_at = timezone.now()
            note.save(update_fields=["published_at"])

    def destroy(self, request, *args, **kwargs):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can delete notes."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        if self.get_role() != "TEACHER":
            return Response(
                {"detail": "Only teachers can publish notes."},
                status=status.HTTP_403_FORBIDDEN,
            )

        note = self.get_object()
        note.status = Note.PUBLISHED
        note.published_at = timezone.now()
        note.save(
            update_fields=["status", "published_at", "updated_at"]
        )

        return Response(self.get_serializer(note).data)
