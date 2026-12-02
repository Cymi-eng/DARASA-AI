
from django.contrib import admin
from django.urls import include, path

from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from core.views import (
    UserAccountViewSet,
    StudentViewSet,
    CompetencyViewSet,
    SchoolViewSet,
    ClassRoomViewSet,
    TeacherViewSet,
    FeePaymentViewSet,
    FeeLedgerViewSet,
    NotificationViewSet,
    DashboardViewSet,
    DemoDataViewSet,
    AIAssistantView,
)

from core.views.auth import CustomTokenObtainPairView

from core.views.staff_invitations import (
    StaffInvitationListCreateView,
    StaffInvitationActionView,
    TeacherActivationView,
)

from core.views.fee_allocations import FeeAllocationViewSet
from core.views.mpesa import mpesa_callback
from core.views.role_ai_assistant import RoleAIAssistantView

from core.views.student_registration import (
    StudentRegistrationView,
    StudentRegistrationClassroomsView,
)


# =====================================================
# API ROUTER
# =====================================================

router = DefaultRouter()

router.register(
    r"users",
    UserAccountViewSet,
    basename="user",
)

router.register(
    r"students",
    StudentViewSet,
)

router.register(
    r"competencies",
    CompetencyViewSet,
)

router.register(
    r"schools",
    SchoolViewSet,
)

router.register(
    r"classrooms",
    ClassRoomViewSet,
)

router.register(
    r"teachers",
    TeacherViewSet,
)

router.register(
    r"fee-payments",
    FeePaymentViewSet,
)

router.register(
    r"fee-allocations",
    FeeAllocationViewSet,
    basename="fee-allocation",
)

router.register(
    r"fee-ledger",
    FeeLedgerViewSet,
)

router.register(
    r"notifications",
    NotificationViewSet,
)

router.register(
    r"demo",
    DemoDataViewSet,
    basename="demo",
)


# =====================================================
# MAIN URL PATTERNS
# =====================================================

urlpatterns = [
    path(
        "admin/",
        admin.site.urls,
    ),

    # -------------------------------------------------
    # PUBLIC STUDENT REGISTRATION
    # -------------------------------------------------

    path(
        "api/auth/student-register/",
        StudentRegistrationView.as_view(),
        name="student_register",
    ),

    path(
        "api/auth/registration-classrooms/",
        StudentRegistrationClassroomsView.as_view(),
        name="registration_classrooms",
    ),

    path(
        "api/auth/register/student/",
        StudentRegistrationView.as_view(),
        name="student-registration",
    ),

    # -------------------------------------------------
    # TEACHER INVITATIONS AND ACTIVATION
    # -------------------------------------------------

    path(
        "api/teacher-invitations/",
        StaffInvitationListCreateView.as_view(),
        name="teacher-invitations",
    ),

    path(
        "api/teacher-invitations/<int:pk>/<str:action>/",
        StaffInvitationActionView.as_view(),
        name="teacher-invitation-action",
    ),

    path(
        "api/auth/teacher-activate/<str:token>/",
        TeacherActivationView.as_view(),
        name="teacher-activate",
    ),

    # -------------------------------------------------
    # JWT AUTHENTICATION
    # -------------------------------------------------

    path(
        "api/auth/token/",
        CustomTokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),

    path(
        "api/auth/token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),

    # -------------------------------------------------
    # DASHBOARD
    # -------------------------------------------------

    path(
        "api/dashboard/",
        DashboardViewSet.as_view({"get": "list"}),
        name="dashboard",
    ),

    # -------------------------------------------------
    # DARASA-AI ASSISTANT
    # -------------------------------------------------

    path(
        "api/ai/assistant/",
        AIAssistantView.as_view(),
        name="ai_assistant",
    ),

    path(
        "api/ai/role-assistant/",
        RoleAIAssistantView.as_view(),
        name="role_ai_assistant",
    ),

    # -------------------------------------------------
    # M-PESA CALLBACK
    # -------------------------------------------------

    path(
        "api/mpesa/callback/",
        mpesa_callback,
        name="mpesa_callback",
    ),

    # -------------------------------------------------
    # MAIN API ROUTES
    # -------------------------------------------------

    path(
        "api/",
        include(router.urls),
    ),
]
