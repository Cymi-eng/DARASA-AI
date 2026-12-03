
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
    DashboardView,
    DemoDataViewSet,
    AIAssistantView,
    AssignmentViewSet,
    AssignmentSubmissionViewSet,
    NoteViewSet,
)

from core.views.auth import CustomTokenObtainPairView
from core.views.fee_allocations import FeeAllocationViewSet
from core.views.mpesa import mpesa_callback
from core.views.role_assistant import RoleAIAssistantView
from core.views.student_registration import (
    StudentRegistrationView,
    StudentRegistrationClassroomsView,
)
from core.views.knowledge_documents import KnowledgeDocumentViewSet

router = DefaultRouter()

router.register(r"users", UserAccountViewSet, basename="users")
router.register(r"students", StudentViewSet, basename="students")
router.register(r"competencies", CompetencyViewSet, basename="competencies")
router.register(r"schools", SchoolViewSet, basename="schools")
router.register(r"classrooms", ClassRoomViewSet, basename="classrooms")
router.register(r"teachers", TeacherViewSet, basename="teachers")
router.register(r"fee-payments", FeePaymentViewSet, basename="fee-payments")
router.register(
    r"fee-allocations",
    FeeAllocationViewSet,
    basename="fee-allocations",
)
router.register(r"fee-ledger", FeeLedgerViewSet, basename="fee-ledger")
router.register(
    r"notifications",
    NotificationViewSet,
    basename="notifications",
)
router.register(r"demo", DemoDataViewSet, basename="demo")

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
router.register(
    r"notes",
    NoteViewSet,
    basename="notes",
)


urlpatterns = [
    path("admin/", admin.site.urls),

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
        "api/auth/student-register/",
        StudentRegistrationView.as_view(),
        name="student-register",
    ),
    path(
        "api/auth/registration-classrooms/",
        StudentRegistrationClassroomsView.as_view(),
        name="registration-classrooms",
    ),
    path(
        "api/auth/register/student/",
        StudentRegistrationView.as_view(),
        name="legacy-student-register",
    ),

    path(
        "api/dashboard/",
        DashboardView.as_view(),
        name="dashboard",
    ),

    path(
        "api/ai/assistant/",
        AIAssistantView.as_view(),
        name="ai-assistant",
    ),
    path(
        "api/ai/role-assistant/",
        RoleAIAssistantView.as_view(),
        name="role-ai-assistant",
    ),

    path(
        "api/mpesa/callback/",
        mpesa_callback,
        name="mpesa-callback",
    ),

    path("api/", include(router.urls)),
]