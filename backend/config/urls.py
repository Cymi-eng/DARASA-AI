
from django.contrib import admin
from django.urls import include, path
from django.conf import settings
from django.conf.urls.static import static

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
    AssignmentViewSet,
    AssignmentSubmissionViewSet,
    LearningStreakView,
)

from core.views.auth import CustomTokenObtainPairView

from core.views.staff_invitations import (
    StaffInvitationListCreateView,
    StaffInvitationActionView,
    TeacherActivationView,
)

from core.views.fee_allocations import FeeAllocationViewSet
from core.views.knowledge_documents import KnowledgeDocumentViewSet
from core.views.mpesa import mpesa_callback
from core.views.role_ai_assistant import RoleAIAssistantView

from core.views.student_registration import (
    StudentRegistrationView,
    StudentRegistrationClassroomsView,
)

router = DefaultRouter()

router.register(r"users", UserAccountViewSet, basename="user")
router.register(r"students", StudentViewSet)
router.register(r"competencies", CompetencyViewSet)
router.register(r"schools", SchoolViewSet)
router.register(r"classrooms", ClassRoomViewSet)
router.register(r"teachers", TeacherViewSet)
router.register(r"fee-payments", FeePaymentViewSet)

router.register(
    r"fee-allocations",
    FeeAllocationViewSet,
    basename="fee-allocation",
)

router.register(r"fee-ledger", FeeLedgerViewSet)
router.register(r"notifications", NotificationViewSet)

router.register(
    r"demo",
    DemoDataViewSet,
    basename="demo",
)

router.register(
    r"assignments",
    AssignmentViewSet,
    basename="assignments",
)

router.register(
    r"assignment-submissions",
    AssignmentSubmissionViewSet,
    basename="assignment-submissions",
)

router.register(
    r"knowledge-documents",
    KnowledgeDocumentViewSet,
    basename="knowledge-document",
)

urlpatterns = [
    path("admin/", admin.site.urls),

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

    path(
        "api/dashboard/",
        DashboardViewSet.as_view({"get": "list"}),
        name="dashboard",
    ),

    path(
        "api/learning-streak/",
        LearningStreakView.as_view(),
        name="learning-streak",
    ),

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

    path(
        "api/mpesa/callback/",
        mpesa_callback,
        name="mpesa_callback",
    ),

    path(
        "api/",
        include(router.urls),
    ),
]

# Serve uploaded lesson notes during local development.
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT,
    )
