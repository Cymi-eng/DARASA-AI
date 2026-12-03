from django.utils import timezone

from .models import Notification, Student


def approved_students(classroom=None, school=None):
    """Approved students who are in a classroom, optionally narrowed
    to one classroom and/or one school."""
    queryset = Student.objects.filter(
        approval_status="APPROVED",
        classroom__isnull=False,
    )

    if classroom is not None:
        queryset = queryset.filter(classroom=classroom)

    if school is not None:
        queryset = queryset.filter(school=school)

    return queryset


def notify_students(students, subject, message):
    """Create one in-app notification per student.

    Rows are created as SENT so any SMS/email sender that processes
    PENDING notifications never tries to deliver them.
    Returns how many notifications were created.
    """
    now = timezone.now()

    rows = [
        Notification(
            school_id=student.school_id,
            student=student,
            recipient_type="STUDENT",
            recipient=student.admission_number or str(student.pk),
            channel="IN_APP",
            status="SENT",
            sent_at=now,
            subject=(subject or "")[:255],
            message=message,
        )
        for student in students
    ]

    Notification.objects.bulk_create(rows, batch_size=500)

    return len(rows)