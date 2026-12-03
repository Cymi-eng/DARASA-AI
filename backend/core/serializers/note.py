from rest_framework import serializers
from core.models import Note


class NoteSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()
    classroom_name = serializers.CharField(
        source="classroom.name",
        read_only=True,
    )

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
            "status",
            "created_at",
            "updated_at",
            "published_at",
        ]
        read_only_fields = [
            "id",
            "teacher_name",
            "classroom_name",
            "created_at",
            "updated_at",
            "published_at",
        ]

    def get_teacher_name(self, obj):
        return (
            obj.teacher.get_full_name()
            or obj.teacher.username
        )

    def validate_title(self, value):
        if not value.strip():
            raise serializers.ValidationError("Enter a note title.")
        return value.strip()

    def validate_content(self, value):
        if not value.strip():
            raise serializers.ValidationError("Enter the note content.")
        return value.strip()