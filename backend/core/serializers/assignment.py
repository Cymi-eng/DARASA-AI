from rest_framework import serializers

from core.models import Assignment, AssignmentSubmission


class AssignmentSerializer(serializers.ModelSerializer):
    classroom_name = serializers.CharField(
        source="classroom.name",
        read_only=True,
    )
    classroom_grade = serializers.CharField(
        source="classroom.grade",
        read_only=True,
    )
    teacher_name = serializers.SerializerMethodField()
    submission_count = serializers.SerializerMethodField()
    my_submission = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = [
            "id",
            "school",
            "classroom",
            "classroom_name",
            "classroom_grade",
            "teacher",
            "teacher_name",
            "title",
            "instructions",
            "questions",
            "total_marks",
            "due_date",
            "allow_late_submission",
            "status",
            "created_at",
            "updated_at",
            "submission_count",
            "my_submission",
        ]
        read_only_fields = [
            "id",
            "school",
            "teacher",
            "created_at",
            "updated_at",
            "submission_count",
            "my_submission",
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.get_full_name() or obj.teacher.username

    def get_submission_count(self, obj):
        return obj.submissions.count()

    def get_my_submission(self, obj):
        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            return None

        from core.models import Student

        student = Student.objects.filter(
            user=request.user
        ).first()

        if not student:
            return None

        submission = obj.submissions.filter(
            student=student
        ).first()

        if not submission:
            return None

        return AssignmentSubmissionSerializer(
            submission,
            context=self.context,
        ).data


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
            "id",
            "assignment",
            "student",
            "student_name",
            "admission_number",
            "submitted_at",
            "status",
            "marks_awarded",
            "feedback",
            "graded_by",
            "graded_at",
        ]

    def get_student_name(self, obj):
        return (
            f"{obj.student.first_name} {obj.student.last_name}"
        ).strip()


class AssignmentGradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentSubmission
        fields = [
            "marks_awarded",
            "feedback",
        ]

    def validate_marks_awarded(self, value):
        if value > self.instance.assignment.total_marks:
            raise serializers.ValidationError(
                f"Marks cannot exceed "
                f"{self.instance.assignment.total_marks}."
            )

        return value