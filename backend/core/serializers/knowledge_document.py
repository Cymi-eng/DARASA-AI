from rest_framework import serializers

from ..models import KnowledgeDocument, School


class KnowledgeDocumentSerializer(serializers.ModelSerializer):
    school = serializers.PrimaryKeyRelatedField(
        queryset=School.objects.all(),
        required=False,
        allow_null=True,
    )

    chunk_count = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeDocument
        fields = [
            "id",
            "title",
            "description",
            "content",
            "school",
            "grade",
            "learning_area",
            "topic",
            "source",
            "is_published",
            "chunk_count",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "is_published",
            "chunk_count",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def get_chunk_count(self, obj):
        return obj.chunks.count()

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                "Document title is required."
            )
        return value

    def validate_content(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                "Document content is required."
            )
        return value

    def validate(self, attrs):
        title = attrs.get("title")
        content = attrs.get("content")

        if title is not None and len(title) > 255:
            raise serializers.ValidationError({
                "title": "Title cannot exceed 255 characters."
            })

        if content is not None and len(content) < 20:
            raise serializers.ValidationError({
                "content": (
                    "Provide at least 20 characters of learning content."
                )
            })

        return attrs