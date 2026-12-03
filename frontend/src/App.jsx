
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "./context/AuthContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import AppShell from "./components/AppShell.jsx";

// Lazy-load pages only when they are needed.
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const AIAssistant = lazy(() => import("./pages/AIAssistant.jsx"));
const Appearance = lazy(() => import("./pages/Appearance.jsx"));
const Classrooms = lazy(() => import("./pages/Classrooms.jsx"));
const Competencies = lazy(() => import("./pages/Competencies.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Finance = lazy(() => import("./pages/Finance.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const StudentRegister = lazy(() => import("./pages/StudentRegister.jsx"));
const StudentPortal = lazy(() => import("./pages/StudentPortal.jsx"));
const StudentSettings = lazy(() => import("./pages/StudentSettings.jsx"));
const Students = lazy(() => import("./pages/Students.jsx"));
const TeacherPortal = lazy(() => import("./pages/TeacherPortal.jsx"));
const TeacherSettings = lazy(() => import("./pages/TeacherSettings.jsx"));
const TeacherAssignmentsPage = lazy(
  () => import("./pages/TeacherAssignmentsPage.jsx")
);
const Teachers = lazy(() => import("./pages/Teachers.jsx"));
const ActivateTeacher = lazy(() => import("./pages/ActivateTeacher.jsx"));

// Shared loading screen (follows the chosen theme).
function PageLoader() {
  return (
    <div
      className="flex min-h-screen items-center justify-center"
      style={{ background: "var(--bg)" }}
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4"
          style={{ borderColor: "var(--line)", borderTopColor: "var(--p)" }}
        />

        <p className="text-sm font-medium" style={{ color: "var(--mute)" }}>
          Loading DARASA-AI...
        </p>
      </div>
    </div>
  );
}

function getRoleHome(role) {
  switch (role) {
    case "STUDENT":
      return "/student-portal";

    case "TEACHER":
      return "/teacher-portal";

    case "BURSAR":
      return "/finance";

    case "PLATFORM_ADMIN":
    case "ADMIN":
    default:
      return "/dashboard";
  }
}

// Mounts the theme once for the whole app, saved separately for each signed-in
// person. Signed out, it uses a shared "guest" choice so the login page and
// loader still get the default look.
function ThemeBridge({ children }) {
  const { user } = useAuth();

  return (
    <ThemeProvider storageKey={`darasa-theme:${user?.id ?? "guest"}`}>
      {children}
    </ThemeProvider>
  );
}

function RoleRoute({ allowedRoles, children }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!user) {
    return null;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  return <AppShell>{children}</AppShell>;
}

function LoginRoute() {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Login />;
  }

  if (!user) {
    return null;
  }

  return <Navigate to={getRoleHome(user.role)} replace />;
}

function StudentRoute({ section = "overview" }) {
  return (
    <RoleRoute allowedRoles={["STUDENT"]}>
      <StudentPortal section={section} />
    </RoleRoute>
  );
}

function App() {
  return (
    <ThemeBridge>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/login" element={<LoginRoute />} />

          <Route
            path="/student-register"
            element={<StudentRegister />}
          />

          <Route
            path="/activate-teacher/:token"
            element={<ActivateTeacher />}
          />

          {/* ADMIN */}
          <Route
            path="/dashboard"
            element={
              <RoleRoute allowedRoles={["ADMIN", "PLATFORM_ADMIN"]}>
                <Dashboard />
              </RoleRoute>
            }
          />

          <Route
            path="/students"
            element={
              <RoleRoute
                allowedRoles={["ADMIN", "PLATFORM_ADMIN", "TEACHER"]}
              >
                <Students />
              </RoleRoute>
            }
          />

          <Route
            path="/classrooms"
            element={
              <RoleRoute
                allowedRoles={["ADMIN", "PLATFORM_ADMIN", "TEACHER"]}
              >
                <Classrooms />
              </RoleRoute>
            }
          />

          <Route
            path="/teachers"
            element={
              <RoleRoute allowedRoles={["ADMIN", "PLATFORM_ADMIN"]}>
                <Teachers />
              </RoleRoute>
            }
          />

          <Route
            path="/competencies"
            element={
              <RoleRoute
                allowedRoles={["ADMIN", "PLATFORM_ADMIN", "TEACHER"]}
              >
                <Competencies />
              </RoleRoute>
            }
          />

          <Route
            path="/analytics"
            element={
              <RoleRoute allowedRoles={["ADMIN", "PLATFORM_ADMIN"]}>
                <Analytics />
              </RoleRoute>
            }
          />

          <Route
            path="/finance"
            element={
              <RoleRoute
                allowedRoles={["ADMIN", "PLATFORM_ADMIN", "BURSAR"]}
              >
                <Finance />
              </RoleRoute>
            }
          />

          {/* AI ASSISTANT */}
          <Route
            path="/ai-assistant"
            element={
              <RoleRoute
                allowedRoles={[
                  "ADMIN",
                  "PLATFORM_ADMIN",
                  "TEACHER",
                  "STUDENT",
                ]}
              >
                <AIAssistant />
              </RoleRoute>
            }
          />

          {/* APPEARANCE (every signed-in role) */}
          <Route
            path="/appearance"
            element={
              <RoleRoute
                allowedRoles={[
                  "ADMIN",
                  "PLATFORM_ADMIN",
                  "TEACHER",
                  "STUDENT",
                  "BURSAR",
                ]}
              >
                <Appearance />
              </RoleRoute>
            }
          />

          {/* TEACHER */}
          <Route
            path="/teacher-portal"
            element={
              <RoleRoute allowedRoles={["TEACHER"]}>
                <TeacherPortal />
              </RoleRoute>
            }
          />

          <Route
            path="/teacher-portal/assignments"
            element={
              <RoleRoute allowedRoles={["TEACHER"]}>
                <TeacherAssignmentsPage />
              </RoleRoute>
            }
          />

          <Route
            path="/teacher-portal/settings"
            element={
              <RoleRoute allowedRoles={["TEACHER"]}>
                <TeacherSettings />
              </RoleRoute>
            }
          />

          {/* STUDENT */}
          <Route
            path="/student-portal"
            element={<StudentRoute section="overview" />}
          />

          <Route
            path="/student-portal/progress"
            element={<StudentRoute section="progress" />}
          />

          <Route
            path="/student-portal/assessments"
            element={<StudentRoute section="assessments" />}
          />

          <Route
            path="/student-portal/assignments"
            element={<StudentRoute section="assignments" />}
          />

          <Route
            path="/student-portal/recommendations"
            element={<StudentRoute section="recommendations" />}
          />

          <Route
            path="/student-portal/fees"
            element={<StudentRoute section="fees" />}
          />

          <Route
            path="/student-portal/notifications"
            element={<StudentRoute section="notifications" />}
          />

          {/* CLASS NOTES */}
          <Route
            path="/student-portal/notes"
            element={<StudentRoute section="notes" />}
          />

          <Route
            path="/student-portal/settings"
            element={
              <RoleRoute allowedRoles={["STUDENT"]}>
                <StudentSettings />
              </RoleRoute>
            }
          />

          {/* FALLBACK */}
          <Route
            path="*"
            element={<Navigate to="/login" replace />}
          />
        </Routes>
      </Suspense>
    </ThemeBridge>
  );
}

export default App;