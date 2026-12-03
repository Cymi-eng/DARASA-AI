from django.db import transaction
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from django.utils import timezone

from .inapp_notifications import approved_students, notify_students
from .models import Assignment


@receiver(pre_save, sender=Assignment)
def remember_previous_status(sender, instance, **kwargs):
    """Remember the status before saving, so we can tell whether this
    save is the moment the assignment became published."""
    if instance.pk:
        instance._previous_status = (
            Assignment.objects.filter(pk=instance.pk)
            .values_list("status", flat=True)
            .first()
        )
    else:
        instance._previous_status = None


@receiver(post_save, sender=Assignment)
def notify_on_publish(sender, instance, **kwargs):
    """Notify the classroom once, when an assignment becomes PUBLISHED
    (created as published, or switched from draft)."""
    if instance.status != "PUBLISHED":
        return

    if getattr(instance, "_previous_status", None) == "PUBLISHED":
        return

    assignment_id = instance.pk

    def send():
        assignment = Assignment.objects.select_related("classroom").get(
            pk=assignment_id
        )

        due = ""
        if assignment.due_date:
            due_local = timezone.localtime(assignment.due_date)
            due = f" Due {due_local:%d %b %Y, %H:%M}."

        notify_students(
            approved_students(classroom=assignment.classroom),
            subject=f"New assignment: {assignment.title}",
            message=(
                "Your teacher published a new assignment for your class. "
                f"Total marks: {assignment.total_marks}.{due}"
            ),
        )

    # Runs only after the assignment is committed. robust=True means a
    # failure while notifying can never break saving the assignment.
    transaction.on_commit(send, robust=True)