
import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..models import ClassRoom, StaffInvitation, Teacher, UserProfile
from ..permissions import IsSchoolAdmin


User = get_user_model()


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
    link = invitation_link(token)

    send_mail(
        subject="Activate your Darasa-AI teacher account",
        message=(
            f"Hello {invitation.first_name},\n\n"
            "Your school administrator has invited you to Darasa-AI.\n\n"
            f"Activate your account using this link:\n{link}\n\n"
            "This link expires in 24 hours and can only be used once.\n\n"
            "If you were not expecting this invitation, ignore this email."
        ),
        from_email=getattr(
            settings,
            "DEFAULT_FROM_EMAIL",
            "Darasa-AI <no-reply@darasa-ai.com>",
        ),
        recipient_list=[invitation.email],
        fail_silently=False,
    )


def get_admin_school(request):
    if request.user.is_superuser:
        school_id = request.data.get("school")
        if school_id:
            from ..models import School
            return School.objects.filter(pk=school_id).first()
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
                {"detail": "Your administrator account is not linked to a school."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitations = StaffInvitation.objects.filter(
            school=school
        ).prefetch_related("classrooms")

        data = [
            {
                "id": item.id,
                "first_name": item.first_name,
                "last_name": item.last_name,
                "email": item.email,
                "phone": item.phone,
                "status": item.status,
                "expires_at": item.expires_at,
                "created_at": item.created_at,
                "classrooms": list(
                    item.classrooms.values_list("id", flat=True)
                ),
            }
            for item in invitations
        ]

        return Response(data)

    @transaction.atomic
    def post(self, request):
        school = get_admin_school(request)

        if school is None:
            return Response(
                {"detail": "Your administrator account is not linked to a school."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        first_name = str(request.data.get("first_name", "")).strip()
        last_name = str(request.data.get("last_name", "")).strip()
        email = str(request.data.get("email", "")).strip().lower()
        phone = str(request.data.get("phone", "")).strip()
        classroom_ids = request.data.get("classrooms", [])

        if not first_name or not last_name or not email:
            return Response(
                {"detail": "First name, last name and email are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"detail": "An account already exists with this email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if StaffInvitation.objects.filter(
            school=school,
            email__iexact=email,
            accepted_at__isnull=True,
            revoked_at__isnull=True,
            expires_at__gt=timezone.now(),
        ).exists():
            return Response(
                {"detail": "A pending invitation already exists for this email."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        classrooms = list(
            ClassRoom.objects.filter(
                id__in=classroom_ids,
                school=school,
            )
        )

        if len(classrooms) != len(set(classroom_ids)):
            return Response(
                {"detail": "One or more selected classrooms do not belong to your school."},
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
            transaction.set_rollback(True)
            return Response(
                {"detail": "The invitation email could not be sent. Check email configuration."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {"detail": f"Invitation sent to {email}."},
            status=status.HTTP_201_CREATED,
        )


class StaffInvitationActionView(APIView):
    permission_classes = [IsAuthenticated, IsSchoolAdmin]

    def post(self, request, pk, action):
        school = get_admin_school(request)

        if school is None:
            return Response(
                {"detail": "Administrator school not found."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitation = StaffInvitation.objects.filter(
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
            invitation.save(update_fields=["revoked_at", "updated_at"])
            return Response({"detail": "Invitation revoked."})

        if action == "resend":
            if invitation.revoked_at:
                return Response(
                    {"detail": "A revoked invitation cannot be resent."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            token = secrets.token_urlsafe(32)
            invitation.token_hash = hash_token(token)
            invitation.expires_at = timezone.now() + timedelta(hours=24)
            invitation.save(
                update_fields=["token_hash", "expires_at", "updated_at"]
            )

            try:
                send_invitation_email(invitation, token)
            except Exception:
                return Response(
                    {"detail": "Email could not be sent. Check email configuration."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

            return Response({"detail": "Invitation email resent."})

        return Response(
            {"detail": "Unknown invitation action."},
            status=status.HTTP_400_BAD_REQUEST,
        )


class TeacherActivationView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @transaction.atomic
    def post(self, request, token):
        invitation = StaffInvitation.objects.select_for_update().filter(
            token_hash=hash_token(token)
        ).first()

        if not invitation:
            return Response(
                {"detail": "This activation link is invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if invitation.accepted_at:
            return Response(
                {"detail": "This invitation has already been used."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if invitation.revoked_at:
            return Response(
                {"detail": "This invitation has been revoked."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if invitation.is_expired:
            return Response(
                {"detail": "This activation link has expired. Ask your administrator to resend it."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        password = request.data.get("password")
        confirm_password = request.data.get("confirm_password")

        if not password or password != confirm_password:
            return Response(
                {"detail": "Passwords are required and must match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email__iexact=invitation.email).exists():
            return Response(
                {"detail": "An account already exists with this email. Contact your administrator."},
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

        validate_password(password, user=user)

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
        invitation.save(update_fields=["accepted_at", "updated_at"])

        return Response(
            {
                "detail": "Your teacher account has been activated. You can now sign in.",
                "username": username,
            },
            status=status.HTTP_201_CREATED,
        )
