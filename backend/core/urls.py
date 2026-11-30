
from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .views import (
    UserAccountViewSet,
    StudentViewSet,
    CompetencyViewSet,
    SchoolViewSet,
    ClassRoomViewSet,
    TeacherViewSet,
    FeePaymentViewSet,
    DashboardViewSet,
)

from .views.student_registration import (
    StudentRegistrationClassroomsView,
    StudentRegistrationView,
)

from .views.fee_allocations import FeeAllocationViewSet
from .views.role_ai_assistant import RoleAIAssistantView


# API Router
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


# API URL Patterns
urlpatterns = [
    # Authentication
    path(
        "auth/token/",
        TokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),

    path(
        "auth/token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),

    # Public student registration
    path(
        "auth/student-register/",
        StudentRegistrationView.as_view(),
        name="student_register",
    ),

    # Public classroom list for student registration
    path(
        "auth/registration-classrooms/",
        StudentRegistrationClassroomsView.as_view(),
        name="registration_classrooms",
    ),

    # Dashboard
    path(
        "dashboard/",
        DashboardViewSet.as_view({"get": "list"}),
        name="dashboard",
    ),

    # AI Assistant
    path(
        "ai/role-assistant/",
        RoleAIAssistantView.as_view(),
        name="role_ai_assistant",
    ),
]

# ViewSet routes
urlpatterns += router.urls
