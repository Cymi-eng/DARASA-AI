
from datetime import timedelta

from django.utils import timezone

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import Student, LearningStreak, LearningActivity


class LearningStreakView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, "profile", None)
        role = getattr(profile, "role", None)

        if role != "STUDENT":
            return Response(
                {"detail": "This endpoint is for students only."},
                status=403,
            )

        student = Student.objects.filter(
            user=request.user,
            approval_status="APPROVED",
        ).first()

        if not student:
            return Response(
                {"detail": "Approved student profile not found."},
                status=404,
            )

        today = timezone.localdate()
        yesterday = today - timedelta(days=1)

        streak = LearningStreak.objects.filter(
            student=student,
        ).first()

        if streak:
            current_streak = streak.current_streak

            if (
                streak.last_activity_date is None
                or streak.last_activity_date < yesterday
            ):
                current_streak = 0

            longest_streak = streak.longest_streak
            last_activity_date = streak.last_activity_date
        else:
            current_streak = 0
            longest_streak = 0
            last_activity_date = None

        start_date = today - timedelta(days=29)

        activities = LearningActivity.objects.filter(
            student=student,
            activity_date__gte=start_date,
            activity_date__lte=today,
        ).order_by("activity_date")

        active_dates = [
            activity.activity_date.isoformat()
            for activity in activities
        ]

        return Response({
            "current_streak": current_streak,
            "longest_streak": longest_streak,
            "last_activity_date": (
                last_activity_date.isoformat()
                if last_activity_date
                else None
            ),
            "today_active": today.isoformat() in active_dates,
            "active_dates": active_dates,
            "activity_days_last_30_days": len(active_dates),
            "next_milestone": next(
                (
                    milestone
                    for milestone in [3, 7, 14, 30, 60, 100]
                    if milestone > current_streak
                ),
                None,
            ),
        })
