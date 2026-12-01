
from django.conf import settings
from django.db import models
from django.utils import timezone


class StaffInvitation(models.Model):
    """
    Secure, single-use invitation for a teacher to activate an account.

    The raw invitation token is never stored in the database.
    Only its SHA-256 hash is stored.
    """

    school = models.ForeignKey(
        "core.School",
        on_delete=models.CASCADE,
        related_name="staff_invitations",
    )

    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="staff_invitations_sent",
    )

    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    email = models.EmailField(max_length=254)
    phone = models.CharField(max_length=20, blank=True)

    classrooms = models.ManyToManyField(
        "core.ClassRoom",
        blank=True,
        related_name="staff_invitations",
    )

    token_hash = models.CharField(
        max_length=64,
        unique=True,
        db_index=True,
    )

    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(
        null=True,
        blank=True,
    )
    revoked_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["school", "email"],
                name="staff_inv_school_email_idx",
            ),
        ]

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    @property
    def is_accepted(self):
        return self.accepted_at is not None

    @property
    def is_revoked(self):
        return self.revoked_at is not None

    @property
    def is_expired(self):
        return timezone.now() >= self.expires_at

    @property
    def is_pending(self):
        return (
            not self.is_accepted
            and not self.is_revoked
            and not self.is_expired
        )

    @property
    def status(self):
        if self.is_accepted:
            return "ACCEPTED"

        if self.is_revoked:
            return "REVOKED"

        if self.is_expired:
            return "EXPIRED"

        return "PENDING"

    def __str__(self):
        return (
            f"Teacher invitation for {self.email} "
            f"({self.school})"
        )
