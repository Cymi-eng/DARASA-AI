from django.db.models import Q

from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models import (
    KnowledgeDocument,
    Student,
    Teacher,
)
from ..serializers import KnowledgeDocumentSerializer
from ..services.rag import index_document
from .base import SchoolScopedViewSet


class KnowledgeDocumentViewSet(SchoolScopedViewSet):
    queryset = KnowledgeDocument.objects.all()
    serializer_class = KnowledgeDocumentSerializer
    permission_classes = [IsAuthenticated]

    def get_profile(self):
        return getattr(self.request.user, "profile", None)

    def get_role(self):
        if self.request.user.is_superuser:
            return "PLATFORM_ADMIN"

        profile = self.get_profile()
        return getattr(profile, "role", None)

    def get_user_school_id(self):
        profile = self.get_profile()

        if profile and profile.school_id:
            return profile.school_id

        teacher = Teacher.objects.filter(
            user=self.request.user
        ).only("school_id").first()

        if teacher:
            return teacher.school_id

        student = Student.objects.filter(
            user=self.request.user
        ).only("school_id").first()

        if student:
            return student.school_id

        return None

    def get_student(self):
        return Student.objects.filter(
            user=self.request.user
        ).select_related(
            "school",
            "classroom",
        ).first()

    def get_queryset(self):
        role = self.get_role()

        queryset = KnowledgeDocument.objects.select_related(
            "school",
            "created_by",
        ).prefetch_related("chunks")

        if role == "PLATFORM_ADMIN":
            return queryset.order_by("-updated_at")

        if role in ("ADMIN", "TEACHER"):
            school_id = self.get_user_school_id()

            if not school_id:
                return queryset.none()

            return queryset.filter(
                Q(school_id=school_id)
                | Q(school__isnull=True, is_published=True)
            ).order_by("-updated_at")

        if role == "STUDENT":
            student = self.get_student()

            if (
                not student
                or student.approval_status != "APPROVED"
                or not student.classroom_id
                or not student.school_id
            ):
                return queryset.none()

            return queryset.filter(
                is_published=True,
            ).filter(
                Q(school__isnull=True)
                | Q(school_id=student.school_id)
            ).filter(
                Q(grade="ALL")
                | Q(grade=student.grade)
            ).order_by("-updated_at")

        return queryset.none()

    def check_management_permission(self, document=None):
        role = self.get_role()

        if role == "PLATFORM_ADMIN":
            return

        if role not in ("ADMIN", "TEACHER"):
            raise PermissionDenied(
                "You do not have permission to manage learning resources."
            )

        school_id = self.get_user_school_id()

        if not school_id:
            raise PermissionDenied(
                "Your account is not associated with a school."
            )

        if document is not None and document.school_id != school_id:
            raise PermissionDenied(
                "You can only manage documents belonging to your school."
            )

    def perform_create(self, serializer):
        self.check_management_permission()

        role = self.get_role()
        school_id = self.get_user_school_id()

        if role == "PLATFORM_ADMIN":
            serializer.save(created_by=self.request.user)
            return

        requested_school = serializer.validated_data.get(
            "school",
            None,
        )

        if requested_school and requested_school.id != school_id:
            raise PermissionDenied(
                "You can only create documents for your own school."
            )

        serializer.save(
            school_id=school_id,
            created_by=self.request.user,
        )

    def perform_update(self, serializer):
        document = self.get_object()
        self.check_management_permission(document)

        old_content = document.content
        old_scope = (
            document.grade,
            document.learning_area,
            document.topic,
            document.school_id,
        )

        updated = serializer.save()

        new_scope = (
            updated.grade,
            updated.learning_area,
            updated.topic,
            updated.school_id,
        )

        content_changed = old_content != updated.content
        scope_changed = old_scope != new_scope

        if content_changed or scope_changed:
            updated.chunks.all().delete()

            if updated.is_published:
                updated.is_published = False
                updated.save(update_fields=["is_published", "updated_at"])

    def perform_destroy(self, instance):
        self.check_management_permission(instance)
        instance.delete()

    def create(self, request, *args, **kwargs):
        self.check_management_permission()
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        document = self.get_object()
        self.check_management_permission(document)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        document = self.get_object()
        self.check_management_permission(document)
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        document = self.get_object()
        self.check_management_permission(document)
        return super().destroy(request, *args, **kwargs)

    @action(
        detail=True,
        methods=["post"],
        url_path="publish",
    )
    def publish(self, request, pk=None):
        document = self.get_object()
        self.check_management_permission(document)

        try:
            # Generate embeddings and save searchable chunks first.
            index_document(document)

        except RuntimeError as exc:
            return Response(
                {
                    "error": str(exc),
                    "message": (
                        "The document was not published. "
                        "Configure OPENAI_API_KEY and try again."
                    ),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        except Exception:
            return Response(
                {
                    "error": "Document indexing failed.",
                    "message": (
                        "The document was not published. "
                        "Check the backend logs and try again."
                    ),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        document.is_published = True
        document.save(update_fields=["is_published", "updated_at"])

        return Response(
            {
                "message": "Document indexed and published successfully.",
                "document": self.get_serializer(document).data,
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="unpublish",
    )
    def unpublish(self, request, pk=None):
        document = self.get_object()
        self.check_management_permission(document)

        document.is_published = False
        document.save(update_fields=["is_published", "updated_at"])

        return Response(
            {
                "message": "Document unpublished successfully.",
                "document": self.get_serializer(document).data,
            },
            status=status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="reindex",
    )
    def reindex(self, request, pk=None):
        document = self.get_object()
        self.check_management_permission(document)

        try:
            index_document(document)

        except RuntimeError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        except Exception:
            return Response(
                {"error": "Document indexing failed."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "message": "Document reindexed successfully.",
                "chunk_count": document.chunks.count(),
            },
            status=status.HTTP_200_OK,
        )

    def get_object(self):
        """
        Keep object retrieval inside the role-filtered queryset.
        This prevents users from accessing documents outside their scope.
        """
        return super().get_object()