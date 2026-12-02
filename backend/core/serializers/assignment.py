from rest_framework import serializers

from core.models import Assignment, AssignmentSubmission


class AssignmentSerializer(serializers.ModelSerializer):
    teacher_name = serializers.CharField(
        source="teacher.get_full_name",
        read_only=True,
    )
    classroom_name = serializers.CharField(
        source="classroom.name",
        read_only=True,
    )
    grade = serializers.CharField(
        source="classroom.grade",
        read_only=True,
    )
    submission_count = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = [
            "id",
            "school",
            "classroom",
            "classroom_name",
            "grade",
            "teacher",
            "teacher_name",
            "title",
            "instructions",
            "questions",
            "total_marks",
            "due_date",
            "allow_late_submission",
            "status",
            "submission_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "school",
            "teacher",
            "created_at",
            "updated_at",
        ]

    def get_submission_count(self, obj):
        return obj.submissions.count()

    def validate_questions(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError(
                "Questions must be provided as a list."
            )

        for index, question in enumerate(value):
            if not isinstance(question, dict):
                raise serializers.ValidationError(
                    f"Question {index + 1} must be an object."
                )

            if not question.get("question"):
                raise serializers.ValidationError(
                    f"Question {index + 1} must have question text."
                )

        return value


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(
        source="student.admission_number",
        read_only=True,
    )
    assignment_title = serializers.CharField(
        source="assignment.title",
        read_only=True,
    )

    class Meta:
        model = AssignmentSubmission
        fields = [
            "id",
            "assignment",
            "assignment_title",
            "student",
            "student_name",
            "admission_number",
            "answers",
            "submitted_at",
            "status",
            "marks_awarded",
            "feedback",
            "graded_by",
            "graded_at",
        ]
        read_only_fields = [
            "assignment",
            "student",
            "submitted_at",
            "status",
            "marks_awarded",
            "feedback",
            "graded_by",
            "graded_at",
        ]

    def get_student_name(self, obj):
        return (
            f"{obj.student.first_name} "
            f"{obj.student.last_name}"
        ).strip()


class AssignmentGradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentSubmission
        fields = [
            "marks_awarded",
            "feedback",
        ]

    def validate_marks_awarded(self, value):
        assignment = self.instance.assignment

        if value > assignment.total_marks:
            raise serializers.ValidationError(
                f"Marks cannot exceed {assignment.total_marks}."
            )

        return value