
import hashlib
import html
import json
import logging
import os
import secrets
import urllib.error
import urllib.request

from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..models import (
    ClassRoom,
    School,
    StaffInvitation,
    Teacher,
    UserProfile,
)
from ..permissions import IsSchoolAdmin


User = get_user_model()
logger = logging.getLogger(__name__)


def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def make_username(email):
    base = slugify(email.split("@")[0]).replace("-", "")[:120] or "teacher"
    username = base
    suffix = 1

    while User.objects.filter(username__iexact=username).exists():
        username = f"{base}{suffix}"
        suffix += 1

    return username


def invitation_link(token):
    frontend = getattr(
        settings,
        "FRONTEND_URL",
        "http://localhost:5173",
    ).rstrip("/")

    return f"{frontend}/activate-teacher/{token}"


def send_invitation_email(invitation, token):
    """
    Send teacher invitations through the Brevo HTTPS transactional
    email API. This works on Render without SMTP ports.
    """

    api_key = os.getenv("BREVO_API_KEY", "").strip()
    from_email = os.getenv(
        "BREVO_FROM_EMAIL",
        "darasa.ai@gmail.com",
    ).strip()
    from_name = os.getenv(
        "BREVO_FROM_NAME",
        "Darasa-AI",
    ).strip()
    reply_to_email = os.getenv(
        "BREVO_REPLY_TO_EMAIL",
        "",
    ).strip()

    if not api_key:
        raise RuntimeError(
            "BREVO_API_KEY is missing from environment variables."
        )

    if not from_email:
        raise RuntimeError(
            "BREVO_FROM_EMAIL is empty."
        )

    link = invitation_link(token)

    safe_first_name = html.escape(invitation.first_name)
    safe_link = html.escape(link, quote=True)

    subject = "Activate your Darasa-AI teacher account"

    message = (
        f"Hello {invitation.first_name},\n\n"
        "Your school administrator has invited you to Darasa-AI.\n\n"
        f"Activate your account using this link:\n{link}\n\n"
        "This link expires in 24 hours and can only be used once.\n\n"
        "If you were not expecting this invitation, ignore this email."
    )

    html_message = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Darasa-AI Teacher Invitation</title>
    </head>

    <body style="margin:0;padding:30px 15px;background:#f5f5ed;
                 font-family:Arial,sans-serif;color:#26352b;">

        <div style="max-width:600px;margin:auto;background:#ffffff;
                    padding:35px;border-radius:12px;">

            <h2 style="color:#237347;">Welcome to Darasa-AI</h2>

            <p>Hello {safe_first_name},</p>

            <p>
                Your school administrator has invited you to join
                Darasa-AI as a teacher.
            </p>

            <p>
                Activate your teacher account by clicking the button below:
            </p>

            <div style="margin:30px 0;">
                <a href="{safe_link}"
                   style="display:inline-block;background:#237347;
                          color:#ffffff;padding:14px 24px;
                          text-decoration:none;border-radius:6px;
                          font-weight:bold;">
                    Activate Teacher Account
                </a>
            </div>

            <p>
                This invitation expires in 24 hours and can only be used once.
            </p>

            <p>
                If you were not expecting this invitation, you can ignore
                this email.
            </p>

            <p style="margin-top:30px;">
                Regards,<br>
                <strong>Darasa-AI Team</strong>
            </p>

        </div>
    </body>
    </html>
    """

    payload = {
        "sender": {
            "name": from_name,
            "email": from_email,
        },
        "to": [
            {
                "email": invitation.email,
                "name": (
                    f"{invitation.first_name} {invitation.last_name}"
                ).strip(),
            }
        ],
        "subject": subject,
        "textContent": message,
        "htmlContent": html_message,
    }

    if reply_to_email:
        payload["replyTo"] = {
            "email": reply_to_email,
            "name": from_name,
        }

    encoded_payload = json.dumps(payload).encode("utf-8")

    request = urllib.request.Request(
        url="https://api.brevo.com/v3/smtp/email",
        data=encoded_payload,
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Darasa-AI/1.0 (Teacher Invitation Service)",
        },
        method="POST",
    )

    try:
        logger.info(
            "Sending teacher invitation through Brevo: invitation_id=%s",
            invitation.id,
        )

        with urllib.request.urlopen(request, timeout=30) as response:
            response_body = response.read().decode(
                "utf-8",
                errors="replace",
            )

            try:
                result = json.loads(response_body)
            except json.JSONDecodeError:
                result = {"response": response_body}

            if response.status not in (200, 201, 202):
                raise RuntimeError(
                    f"Brevo returned unexpected status {response.status}: "
                    f"{response_body}"
                )

            logger.info(
                "BREVO EMAIL SUCCESS: invitation_id=%s status=%s",
                invitation.id,
                response.status,
            )

            return result

    except urllib.error.HTTPError as error:
        error_body = error.read().decode(
            "utf-8",
            errors="replace",
        )

        logger.error(
            "BREVO API HTTP ERROR: invitation_id=%s status=%s response=%s",
            invitation.id,
            error.code,
            error_body,
        )

        raise RuntimeError(
            f"Brevo API error ({error.code}): {error_body}"
        ) from error

    except urllib.error.URLError as error:
        logger.exception(
            "BREVO CONNECTION ERROR: %s",
            error.reason,
        )

        raise RuntimeError(
            f"Could not connect to Brevo: {error.reason}"
        ) from error

    except Exception:
        logger.exception(
            "UNEXPECTED BREVO EMAIL ERROR: invitation_id=%s",
            invitation.id,
        )
        raise


def get_admin_school(request):
    """
    Resolve the school for the current administrator.

    Platform superusers may supply a school ID.
    If there is exactly one school, it is selected automatically.
    Normal school administrators use their own school.
    """

    if request.user.is_superuser:
        school_id = (
            request.data.get("school")
            or request.query_params.get("school")
        )

        if school_id:
            return School.objects.filter(pk=school_id).first()

        if School.objects.count() == 1:
            return School.objects.first()

        return None

    profile = getattr(request.user, "profile", None)

    if profile and profile.role == UserProfile.ADMIN:
        return profile.school

    return None


class StaffInvitationListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsSchoolAdmin]

    def get(self, request):
        school = get_admin_school(request)

        if school is None:
            return Response(
                {"detail": "School not found. Select a school first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitations = (
            StaffInvitation.objects
            .filter(school=school)
            .prefetch_related("classrooms")
        )

        data = [
            {
                "id": invitation.id,
                "first_name": invitation.first_name,
                "last_name": invitation.last_name,
                "email": invitation.email,
                "phone": invitation.phone,
                "status": invitation.status,
                "expires_at": invitation.expires_at,
                "created_at": invitation.created_at,
                "classrooms": list(
                    invitation.classrooms.values_list("id", flat=True)
                ),
            }
            for invitation in invitations
        ]

        return Response(data)

    @transaction.atomic
    def post(self, request):
        school = get_admin_school(request)

        if school is None:
            return Response(
                {"detail": "School not found. Select a school first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        first_name = request.data.get("first_name", "").strip()
        last_name = request.data.get("last_name", "").strip()
        email = request.data.get("email", "").strip().lower()
        phone = request.data.get("phone", "").strip()
        classroom_ids = request.data.get("classrooms", [])

        if not first_name or not last_name or not email:
            return Response(
                {
                    "detail": (
                        "First name, last name and email are required."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"detail": "An account already exists with this email."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pending_exists = StaffInvitation.objects.filter(
            school=school,
            email__iexact=email,
            accepted_at__isnull=True,
            revoked_at__isnull=True,
            expires_at__gt=timezone.now(),
        ).exists()

        if pending_exists:
            return Response(
                {
                    "detail": (
                        "A pending invitation already exists for this email."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(classroom_ids, list):
            return Response(
                {"detail": "Classrooms must be a list of IDs."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        classrooms = ClassRoom.objects.filter(
            id__in=classroom_ids,
            school=school,
        )

        if classrooms.count() != len(set(classroom_ids)):
            return Response(
                {"detail": "One or more selected classrooms are invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token = secrets.token_urlsafe(32)

        invitation = StaffInvitation.objects.create(
            school=school,
            invited_by=request.user,
            first_name=first_name,
            last_name=last_name,
            email=email,
            phone=phone,
            token_hash=hash_token(token),
            expires_at=timezone.now() + timedelta(hours=24),
        )

        invitation.classrooms.set(classrooms)

        try:
            send_invitation_email(invitation, token)

        except Exception:
            logger.exception(
                "TEACHER INVITATION EMAIL FAILED: invitation_id=%s email=%s",
                invitation.id,
                invitation.email,
            )

            transaction.set_rollback(True)

            return Response(
                {
                    "detail": (
                        "Email could not be sent. "
                        "Check your Brevo configuration and Render logs."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "detail": f"Invitation sent to {email}.",
                "invitation_id": invitation.id,
            },
            status=status.HTTP_201_CREATED,
        )


class StaffInvitationActionView(APIView):
    permission_classes = [IsAuthenticated, IsSchoolAdmin]

    @transaction.atomic
    def post(self, request, pk, action):
        school = get_admin_school(request)

        if school is None:
            return Response(
                {"detail": "School not found."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitation = StaffInvitation.objects.select_for_update().filter(
            pk=pk,
            school=school,
        ).first()

        if not invitation:
            return Response(
                {"detail": "Invitation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if invitation.accepted_at:
            return Response(
                {"detail": "This invitation has already been accepted."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == "revoke":
            invitation.revoked_at = timezone.now()

            invitation.save(
                update_fields=["revoked_at", "updated_at"]
            )

            return Response(
                {"detail": "Invitation revoked successfully."}
            )

        if action == "resend":
            if invitation.revoked_at:
                return Response(
                    {"detail": "This invitation has been revoked."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            token = secrets.token_urlsafe(32)

            old_hash = invitation.token_hash
            old_expiry = invitation.expires_at

            invitation.token_hash = hash_token(token)
            invitation.expires_at = timezone.now() + timedelta(hours=24)

            invitation.save(
                update_fields=[
                    "token_hash",
                    "expires_at",
                    "updated_at",
                ]
            )

            try:
                send_invitation_email(invitation, token)

            except Exception:
                logger.exception(
                    "TEACHER INVITATION RESEND FAILED: invitation_id=%s",
                    invitation.id,
                )

                invitation.token_hash = old_hash
                invitation.expires_at = old_expiry

                invitation.save(
                    update_fields=[
                        "token_hash",
                        "expires_at",
                        "updated_at",
                    ]
                )

                return Response(
                    {"detail": "Unable to resend invitation email."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

            return Response(
                {"detail": "Invitation resent successfully."}
            )

        return Response(
            {"detail": "Invalid invitation action."},
            status=status.HTTP_400_BAD_REQUEST,
        )


class TeacherActivationView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @transaction.atomic
    def post(self, request, token):
        invitation = (
            StaffInvitation.objects
            .select_for_update()
            .filter(token_hash=hash_token(token))
            .first()
        )

        if not invitation or not invitation.is_pending:
            return Response(
                {
                    "detail": (
                        "This invitation is invalid, expired, "
                        "revoked or already used."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        password = request.data.get("password", "")
        confirm_password = request.data.get("confirm_password", "")

        if not password or password != confirm_password:
            return Response(
                {"detail": "Passwords are required and must match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(
            email__iexact=invitation.email
        ).exists():
            return Response(
                {"detail": "An account already exists with this email."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(password)

        except ValidationError as error:
            return Response(
                {"detail": list(error.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        username = make_username(invitation.email)

        user = User.objects.create_user(
            username=username,
            email=invitation.email,
            first_name=invitation.first_name,
            last_name=invitation.last_name,
            password=password,
            is_active=True,
        )

        UserProfile.objects.create(
            user=user,
            role=UserProfile.TEACHER,
            school=invitation.school,
        )

        teacher = Teacher.objects.create(
            user=user,
            school=invitation.school,
            phone=invitation.phone,
        )

        teacher.classrooms.set(invitation.classrooms.all())

        invitation.accepted_at = timezone.now()

        invitation.save(
            update_fields=["accepted_at", "updated_at"]
        )

        return Response(
            {
                "detail": "Your teacher account has been activated.",
                "username": username,
            },
            status=status.HTTP_201_CREATED,
        )
