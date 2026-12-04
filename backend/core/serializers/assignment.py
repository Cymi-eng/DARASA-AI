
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
            "auto_mark",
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

    def validate_questions(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError(
                "Questions must be provided as a list."
            )

        question_ids = []

        for index, question in enumerate(value):
            if not isinstance(question, dict):
                raise serializers.ValidationError(
                    f"Question {index + 1} must be an object."
                )

            if not question.get("id"):
                raise serializers.ValidationError(
                    f"Question {index + 1} needs an ID."
                )

            if not question.get("question"):
                raise serializers.ValidationError(
                    f"Question {index + 1} needs question text."
                )

            if question.get("id") in question_ids:
                raise serializers.ValidationError(
                    "Question IDs must be unique."
                )

            question_ids.append(question["id"])

            try:
                marks = int(question.get("marks", 0))
            except (TypeError, ValueError):
                raise serializers.ValidationError(
                    f"Question {index + 1} has invalid marks."
                )

            if marks <= 0:
                raise serializers.ValidationError(
                    f"Question {index + 1} must have marks greater than zero."
                )

            question_type = question.get("type", "LONG_ANSWER")

            if question_type == "MULTIPLE_CHOICE":
                options = question.get("options", [])

                if not isinstance(options, list) or len(options) < 2:
                    raise serializers.ValidationError(
                        f"Question {index + 1} needs at least two options."
                    )

                option_ids = [
                    str(option.get("id"))
                    for option in options
                    if isinstance(option, dict)
                    and option.get("id") is not None
                ]

                if len(option_ids) != len(options):
                    raise serializers.ValidationError(
                        f"Question {index + 1} has an invalid option."
                    )

                if str(question.get("correct_answer", "")) not in option_ids:
                    raise serializers.ValidationError(
                        f"Question {index + 1} needs a valid correct answer."
                    )

            elif question_type == "SHORT_ANSWER":
                if not str(question.get("accepted_answer", "")).strip():
                    raise serializers.ValidationError(
                        f"Question {index + 1} needs an accepted answer."
                    )

            elif question_type != "LONG_ANSWER":
                raise serializers.ValidationError(
                    f"Question {index + 1} has an unsupported question type."
                )

        return value

    def get_teacher_name(self, obj):
        return obj.teacher.get_full_name() or obj.teacher.username

    def get_submission_count(self, obj):
        # Uses the count calculated by the optimized queryset.
        if hasattr(obj, "_submission_count"):
            return obj._submission_count

        # Fallback for single-object queries.
        return obj.submissions.count()

    def get_my_submission(self, obj):
        request = self.context.get("request")

        if not request or not request.user.is_authenticated:
            return None

        # Student submissions are preloaded by AssignmentViewSet.
        if hasattr(obj, "current_student_submissions"):
            submissions = obj.current_student_submissions
            submission = submissions[0] if submissions else None
        else:
            # Fallback for queries that do not use the optimized queryset.
            from core.models import Student

            student = self.context.get("_assignment_student")

            if student is None:
                student = Student.objects.filter(
                    user=request.user
                ).first()
                self.context["_assignment_student"] = student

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
            "question_results",
            "auto_marks_awarded",
            "manual_marks_awarded",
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
            "answers",
            "question_results",
            "auto_marks_awarded",
            "manual_marks_awarded",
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
            "manual_marks_awarded",
            "feedback",
        ]

    def validate_manual_marks_awarded(self, value):
        submission = self.instance
        manual_max = 0

        if submission.question_results:
            for result in submission.question_results.values():
                if result.get("marking_status") == "MANUAL":
                    manual_max += int(result.get("max_marks", 0))
        else:
            manual_max = sum(
                int(question.get("marks", 0))
                for question in submission.assignment.questions
            )

        if value > manual_max:
            raise serializers.ValidationError(
                f"Manual marks cannot exceed {manual_max}."
            )

        return value
