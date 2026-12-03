
import os

from rest_framework import serializers

from core.models import Note


ALLOWED_EXTENSIONS = {
    ".pdf", ".doc", ".docx", ".ppt", ".pptx",
    ".jpg", ".jpeg", ".png",
}

MAX_FILE_SIZE = 15 * 1024 * 1024


class NoteSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()
    classroom_name = serializers.CharField(
        source="classroom.name",
        read_only=True,
    )
    attachment_url = serializers.SerializerMethodField()
    attachment_name = serializers.SerializerMethodField()

    class Meta:
        model = Note
        fields = [
            "id",
            "title",
            "subject",
            "content",
            "classroom",
            "classroom_name",
            "teacher_name",
            "attachment",
            "attachment_url",
            "attachment_name",
            "status",
            "created_at",
            "updated_at",
            "published_at",
        ]
        read_only_fields = [
            "id",
            "teacher_name",
            "classroom_name",
            "attachment_url",
            "attachment_name",
            "created_at",
            "updated_at",
            "published_at",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.get_full_name() or obj.teacher.username

    def get_attachment_url(self, obj):
        if not obj.attachment:
            return None

        request = self.context.get("request")
        url = obj.attachment.url

        return request.build_absolute_uri(url) if request else url

    def get_attachment_name(self, obj):
        if obj.attachment:
            return os.path.basename(obj.attachment.name)
        return None

    def validate_title(self, value):
        if not value.strip():
            raise serializers.ValidationError("Enter a note title.")
        return value.strip()

    def validate_content(self, value):
        return value.strip()

    def validate_attachment(self, value):
        if not value:
            return value

        extension = os.path.splitext(value.name)[1].lower()

        if extension not in ALLOWED_EXTENSIONS:
            raise serializers.ValidationError(
                "Allowed files: PDF, DOC, DOCX, PPT, PPTX, JPG and PNG."
            )

        if value.size > MAX_FILE_SIZE:
            raise serializers.ValidationError(
                "The maximum upload size is 15 MB."
            )

        return value

    def validate(self, attrs):
        content = attrs.get("content", getattr(self.instance, "content", ""))
        attachment = attrs.get(
            "attachment",
            getattr(self.instance, "attachment", None),
        )

        if not content and not attachment:
            raise serializers.ValidationError(
                "Write some note content or upload a file."
            )

        return attrs
