
from django.contrib import admin
from django.urls import include, path, re_path
from django.conf import settings
from django.views.static import serve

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
from core.views.notes import NoteViewSet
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

# TEACHER AND STUDENT LEARNING NOTES
router.register(
    r"notes",
    NoteViewSet,
    basename="note",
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

# RAG KNOWLEDGE DOCUMENTS
router.register(
    r"knowledge-documents",
    KnowledgeDocumentViewSet,
    basename="knowledge-document",
)


urlpatterns = [
    path("admin/", admin.site.urls),

    # PUBLIC STUDENT REGISTRATION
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

    # TEACHER INVITATIONS AND ACTIVATION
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

    # JWT AUTHENTICATION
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

    # DASHBOARD
    path(
        "api/dashboard/",
        DashboardViewSet.as_view({"get": "list"}),
        name="dashboard",
    ),

    # LEARNING STREAK
    path(
        "api/learning-streak/",
        LearningStreakView.as_view(),
        name="learning-streak",
    ),

    # AI ASSISTANTS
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

    # M-PESA CALLBACK
    path(
        "api/mpesa/callback/",
        mpesa_callback,
        name="mpesa_callback",
    ),

    # MAIN API ROUTES
    path(
        "api/",
        include(router.urls),
    ),
]


# SERVE UPLOADED MEDIA FILES IN BOTH DEVELOPMENT AND PRODUCTION
urlpatterns += [
    re_path(
        r"^media/(?P<path>.*)$",
        serve,
        {
            "document_root": settings.MEDIA_ROOT,
        },
    ),
]
