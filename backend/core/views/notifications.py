from django.db.models import Q
from django.utils import timezone

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS
from rest_framework.response import Response

from ..inapp_notifications import approved_students, notify_students
from ..models import Notification, Student, Teacher
from ..permissions import (
    IsAdminOrTeacher,
    IsPlatformAdmin,
    IsStudent,
)
from ..serializers import NotificationSerializer
from .base import SchoolScopedViewSet


class NotificationViewSet(SchoolScopedViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer

    def _get_role(self):
        user = self.request.user

        if user.is_superuser:
            return "SUPERUSER"

        profile = getattr(user, "profile", None)

        if not profile:
            return None

        return str(profile.role).upper()

    def _is_student(self):
        return self._get_role() == "STUDENT"

    def _is_teacher(self):
        return self._get_role() == "TEACHER"

    def _is_global_announcement(self, notification):
        return (
            notification.school_id is None
            and notification.recipient_type == "ALL"
            and notification.channel == "IN_APP"
        )

    def _requests_global_announcement(self):
        return (
            self.request.data.get("recipient_type") == "ALL"
            or self.request.data.get("channel") == "IN_APP"
        )

    def _get_teacher(self):
        user = self.request.user
        profile = getattr(user, "profile", None)

        if not profile or not profile.school_id:
            return None

        return Teacher.objects.filter(
            user=user,
            school_id=profile.school_id,
        ).first()

    def _get_teacher_classroom_ids(self):
        teacher = self._get_teacher()

        if teacher is None:
            return []

        return list(
            teacher.classrooms.filter(
                school_id=teacher.school_id
            ).values_list("id", flat=True)
        )

    def get_permissions(self):
        if self._is_student():
            if self.request.method in SAFE_METHODS:
                return [IsStudent()]

            return [IsAdminOrTeacher()]

        if (
            self.action == "create"
            and self._requests_global_announcement()
        ):
            return [IsPlatformAdmin()]

        if self.action in ("update", "partial_update", "destroy"):
            lookup_value = self.kwargs.get(
                self.lookup_url_kwarg or self.lookup_field
            )

            if lookup_value is not None:
                notification = Notification.objects.filter(
                    pk=lookup_value
                ).first()

                if (
                    notification is not None
                    and self._is_global_announcement(notification)
                ):
                    return [IsPlatformAdmin()]

        return [IsAdminOrTeacher()]

    def get_queryset(self):
        school = self.get_school()

        queryset = Notification.objects.select_related(
            "school",
            "student",
            "student__user",
            "student__school",
            "student__classroom",
        )

        global_announcements = Q(
            school__isnull=True,
            recipient_type="ALL",
            channel="IN_APP",
            status="SENT",
        )

        if school is not None:
            queryset = queryset.filter(
                Q(school=school) | global_announcements
            )
        elif not self.request.user.is_superuser:
            return queryset.none()

        if self._is_student():
            # Students only see their own notifications and
            # published platform-wide announcements.
            queryset = queryset.filter(
                Q(student__user=self.request.user)
                | global_announcements
            )

        elif self._is_teacher():
            classroom_ids = self._get_teacher_classroom_ids()

            if not classroom_ids:
                return queryset.filter(
                    global_announcements
                ).order_by("-created_at", "-id")

            # Teachers only see notifications linked to approved
            # students in their assigned classrooms, plus
            # published global announcements.
            queryset = queryset.filter(
                Q(
                    school_id=school.id,
                    student__school_id=school.id,
                    student__classroom_id__in=classroom_ids,
                    student__approval_status="APPROVED",
                    student__classroom__isnull=False,
                )
                | global_announcements
            )

        else:
            # School administrators can filter notifications
            # within their permitted school scope.
            student = self.request.query_params.get("student")

            if student:
                queryset = queryset.filter(student_id=student)

            recipient_type = self.request.query_params.get(
                "recipient_type"
            )

            if recipient_type:
                queryset = queryset.filter(
                    recipient_type=recipient_type
                )

            channel = self.request.query_params.get("channel")

            if channel:
                queryset = queryset.filter(channel=channel)

            notification_status = self.request.query_params.get(
                "status"
            )

            if notification_status:
                queryset = queryset.filter(
                    status=notification_status
                )

        return queryset.order_by("-created_at", "-id")

    def perform_create(self, serializer):
        user = self.request.user
        profile = getattr(user, "profile", None)
        role = self._get_role()

        is_global = self._requests_global_announcement()

        if is_global:
            if not (
                user.is_superuser
                or (
                    profile is not None
                    and profile.role == "PLATFORM_ADMIN"
                )
            ):
                raise PermissionDenied(
                    "Only platform administrators can publish "
                    "global announcements."
                )

            serializer.save(
                school=None,
                student=None,
                recipient_type="ALL",
                recipient="ALL",
                channel="IN_APP",
                status="SENT",
                sent_at=timezone.now(),
            )
            return

        school = self.get_school()

        if school is None:
            raise PermissionDenied(
                "A school must be associated with this notification."
            )

        student = serializer.validated_data.get("student")

        if role == "TEACHER":
            teacher = self._get_teacher()

            if teacher is None:
                raise PermissionDenied(
                    "No teacher profile is linked to your account."
                )

            if student is None:
                raise PermissionDenied(
                    "Teachers must select a student from one of "
                    "their assigned classrooms."
                )

            assigned_classroom_ids = self._get_teacher_classroom_ids()

            if (
                student.school_id != teacher.school_id
                or student.classroom_id not in assigned_classroom_ids
                or student.approval_status != "APPROVED"
            ):
                raise PermissionDenied(
                    "You can only send notifications concerning "
                    "approved students in your assigned classrooms."
                )

        elif role not in {"ADMIN", "SUPERUSER"}:
            raise PermissionDenied(
                "Your account cannot create school notifications."
            )

        serializer.save(school=school)

    @action(detail=False, methods=["post"], url_path="announce")
    def announce(self, request):
        """POST /notifications/announce/

        Body: {"subject": "...", "message": "...", "classroom": <id, optional>}

        - School admins: the whole school, or one classroom.
        - Teachers: only one of their own classrooms.

        Creates one in-app notification per approved student, so it shows
        up on each student's Notifications page.
        """
        role = self._get_role()

        if role not in {"ADMIN", "TEACHER", "SUPERUSER"}:
            raise PermissionDenied(
                "Your account cannot publish announcements."
            )

        school = self.get_school()

        if school is None:
            raise PermissionDenied(
                "A school must be associated with this announcement."
            )

        subject = (request.data.get("subject") or "").strip()
        message = (request.data.get("message") or "").strip()

        if not subject or not message:
            return Response(
                {"detail": "Subject and message are required."},
                status=400,
            )

        classroom_id = request.data.get("classroom") or None

        if classroom_id is not None:
            try:
                classroom_id = int(classroom_id)
            except (TypeError, ValueError):
                return Response(
                    {"detail": "Invalid classroom."},
                    status=400,
                )

        if role == "TEACHER":
            if classroom_id is None:
                raise PermissionDenied(
                    "Teachers must choose one of their classrooms."
                )

            if classroom_id not in self._get_teacher_classroom_ids():
                raise PermissionDenied(
                    "You can only announce to your own classrooms."
                )

        students = approved_students(school=school)

        if classroom_id is not None:
            students = students.filter(classroom_id=classroom_id)

        count = notify_students(students, subject, message)

        return Response({"notified": count}, status=201)