
import {
  BarChart3,
  Bell,
  BookOpenCheck,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  School,
  Settings,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";
import { ThemeContext, ThemeProvider } from "../context/ThemeContext.jsx";
import ThemeSettings from "./ThemeSettings.jsx";

/* =======================================================
   NAVIGATION
======================================================= */

const ADMIN_NAVIGATION = [
  { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
  { label: "Students", path: "/students", icon: GraduationCap },
  { label: "Classrooms", path: "/classrooms", icon: School },
  { label: "Teachers", path: "/teachers", icon: Users },
  { label: "CBC Assessment", path: "/competencies", icon: BookOpenCheck },
  { label: "Analytics", path: "/analytics", icon: BarChart3 },
  { label: "Finance", path: "/finance", icon: Wallet },
];

const STUDENT_NAVIGATION = [
  { label: "Overview", path: "/student-portal", icon: LayoutDashboard },
  { label: "My Progress", path: "/student-portal/progress", icon: GraduationCap },
  { label: "My Assessments", path: "/student-portal/assessments", icon: BookOpenCheck },
  { label: "Assignments", path: "/student-portal/assignments", icon: ClipboardList },
  { label: "Recommendations", path: "/student-portal/recommendations", icon: BarChart3 },
  { label: "Class Notes", path: "/student-portal/notes", icon: BookOpenCheck },
  { label: "Fees", path: "/student-portal/fees", icon: Wallet },
  { label: "Notifications", path: "/student-portal/notifications", icon: Bell },
  { label: "Settings", path: "/student-portal/settings", icon: Settings },
];

const TEACHER_NAVIGATION = [
  { label: "Overview", path: "/teacher-portal", icon: LayoutDashboard },
  { label: "Assignments", path: "/teacher-portal/assignments", icon: ClipboardList },
  { label: "Class Notes", path: "/teacher-portal", icon: BookOpenCheck },
  { label: "My Classes", path: "/classrooms", icon: School },
  { label: "My Students", path: "/students", icon: GraduationCap },
  { label: "CBC Assessment", path: "/competencies", icon: BookOpenCheck },
  { label: "Settings", path: "/teacher-portal/settings", icon: Settings },
];

const BURSAR_NAVIGATION = [
  { label: "Finance", path: "/finance", icon: Wallet },
];

function getNavigationForRole(role) {
  switch (role) {
    case "STUDENT":
      return STUDENT_NAVIGATION;
    case "TEACHER":
      return TEACHER_NAVIGATION;
    case "BURSAR":
      return BURSAR_NAVIGATION;
    case "ADMIN":
    case "PLATFORM_ADMIN":
    default:
      return ADMIN_NAVIGATION;
  }
}

function getRoleLabel(role) {
  switch (role) {
    case "STUDENT":
      return "Student";
    case "TEACHER":
      return "Teacher";
    case "BURSAR":
      return "Bursar";
    case "PLATFORM_ADMIN":
      return "Platform Admin";
    case "ADMIN":
    default:
      return "Administrator";
  }
}

function getRoleWorkspace(role) {
  switch (role) {
    case "STUDENT":
      return "Student workspace";
    case "TEACHER":
      return "Teacher workspace";
    case "BURSAR":
      return "Finance workspace";
    case "PLATFORM_ADMIN":
      return "Platform workspace";
    case "ADMIN":
    default:
      return "School workspace";
  }
}

function getRoleHome(role) {
  switch (role) {
    case "STUDENT":
      return "/student-portal";
    case "TEACHER":
      return "/teacher-portal";
    case "BURSAR":
      return "/finance";
    case "ADMIN":
    case "PLATFORM_ADMIN":
    default:
      return "/dashboard";
  }
}

function getDisplayName(user) {
  if (!user) return "User";
  if (user.full_name) return user.full_name;
  if (user.name) return user.name;

  if (user.first_name || user.last_name) {
    return `${user.first_name || ""} ${user.last_name || ""}`.trim();
  }

  return user.username || "User";
}

function getInitials(user) {
  const name = getDisplayName(user);
  if (!name || name === "User") return "DS";

  const parts = name.trim().split(/\s+/);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return parts[0].slice(0, 2).toUpperCase();
}

function getSchoolName(user) {
  if (!user) return "Darasa-AI";
  return user.school_name || user.school?.name || "Darasa-AI";
}

const EXACT_ONLY = ["/student-portal", "/teacher-portal"];

function isActivePath(path, currentPath) {
  if (currentPath === path) return true;
  if (EXACT_ONLY.includes(path)) return false;
  return currentPath.startsWith(`${path}/`);
}

/* =======================================================
   DESIGN TOKENS
======================================================= */

const CSS = `
.sp{
  font-family:var(--font-body);
  color:var(--ink);
  line-height:1.55;
}
.sp h1,.sp h2,.sp h3,.sp .sp-display{
  font-family:var(--font-display);
  letter-spacing:-0.02em;
  color:var(--ink);
}
.sp-surface{background:var(--surface)}
.sp *:focus-visible{
  outline:2px solid var(--a-ink);
  outline-offset:2px
}
.sp-mute{color:var(--mute)}
.sp-nav{
  display:flex;
  align-items:center;
  gap:12px;
  border-radius:12px;
  padding:10px 12px;
  font-size:14px;
  font-weight:500;
  color:var(--mute);
  transition:background .15s,color .15s
}
.sp-nav:hover{
  background:var(--bg);
  color:var(--ink)
}
.sp-nav[aria-current="page"]{
  background:var(--p-soft);
  color:var(--p-ink);
  font-weight:700
}
.sp-nav.is-collapsed{
  justify-content:center;
  padding:12px
}
.sp-iconbtn{
  display:flex;
  height:40px;
  width:40px;
  align-items:center;
  justify-content:center;
  border-radius:12px;
  border:1px solid var(--line);
  background:var(--surface);
  color:var(--mute);
  transition:color .15s,border-color .15s
}
.sp-iconbtn:hover{
  color:var(--a-ink);
  border-color:var(--a)
}
.sp-avatar{
  display:flex;
  height:40px;
  width:40px;
  flex-shrink:0;
  align-items:center;
  justify-content:center;
  border-radius:999px;
  background:var(--p);
  color:#fff;
  font-size:13px;
  font-weight:700
}
@media (prefers-reduced-motion:reduce){
  .sp *{transition:none!important}
}
`;

/* =======================================================
   APP SHELL
======================================================= */

function AppShellInner({ children }) {
  const { user, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef(null);

  const role = user?.role || "ADMIN";

  const navigation = useMemo(
    () => getNavigationForRole(role),
    [role]
  );

  const roleLabel = getRoleLabel(role);
  const workspaceLabel = getRoleWorkspace(role);
  const displayName = getDisplayName(user);
  const initials = getInitials(user);
  const schoolName = getSchoolName(user);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!themeOpen) return undefined;

    const handlePointerDown = (event) => {
      if (themeRef.current && !themeRef.current.contains(event.target)) {
        setThemeOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setThemeOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [themeOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleBrandClick = () => {
    navigate(getRoleHome(role));
  };

  return (
    <div className="sp min-h-screen" style={{ background: "var(--bg)" }}>
      <style>{CSS}</style>

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 flex flex-col transition-all duration-300",
          collapsed ? "w-[76px]" : "w-[264px]",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        ].join(" ")}
        style={{
          background: "var(--surface)",
          borderRight: "1px solid var(--line)",
        }}
      >
        {/* Brand */}
        <div
          className={[
            "flex h-[72px] shrink-0 items-center",
            collapsed ? "justify-center px-3" : "justify-between px-5",
          ].join(" ")}
        >
          <button
            type="button"
            onClick={handleBrandClick}
            className="flex items-center gap-3"
            aria-label="Go to home"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ background: "var(--p)" }}
            >
              <GraduationCap size={21} />
            </span>

            {!collapsed && (
              <span className="sp-display text-xl font-extrabold">
                Darasa-AI
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="sp-iconbtn lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav
          className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
          aria-label="Main navigation"
        >
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.path, location.pathname);

            return (
              <NavLink
                key={item.label}
                to={item.path}
                end
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`sp-nav ${collapsed ? "is-collapsed" : ""}`}
              >
                <Icon
                  size={19}
                  strokeWidth={active ? 2.4 : 2}
                  className="shrink-0"
                />

                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer */}
        <div
          className="shrink-0 space-y-2 p-3"
          style={{ borderTop: "1px solid var(--line)" }}
        >
          {!collapsed && (
            <div
              className="flex items-center gap-3 rounded-xl p-2.5"
              style={{ background: "var(--bg)" }}
            >
              <span className="sp-avatar">{initials}</span>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="sp-mute truncate text-xs">{roleLabel}</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? "Sign out" : undefined}
            className={`sp-nav w-full ${collapsed ? "is-collapsed" : ""}`}
            style={{ color: "var(--r)" }}
          >
            <LogOut size={19} />
            {!collapsed && <span>Sign out</span>}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="sp-nav is-collapsed hidden w-full lg:flex"
            style={{ border: "1px solid var(--line)" }}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight size={17} />
            ) : (
              <>
                <ChevronLeft size={17} />
                <span className="ml-1 text-xs font-semibold">Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      <div
        className={[
          "min-h-screen transition-all duration-300",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[264px]",
        ].join(" ")}
      >
        {/* Top bar */}
        <header
          className="sticky top-0 z-30 flex h-[72px] items-center justify-between px-4 backdrop-blur sm:px-6 lg:px-8"
          style={{
            background: "color-mix(in srgb, var(--surface) 92%, transparent)",
            borderBottom: "1px solid var(--line)",
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="sp-iconbtn shrink-0 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>

            <div className="min-w-0">
              <p className="truncate text-base font-bold sp-display">
                {schoolName}
              </p>
              <p className="sp-mute truncate text-xs">{workspaceLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div ref={themeRef} className="relative">
              <button
                type="button"
                onClick={() => setThemeOpen((open) => !open)}
                className="sp-iconbtn"
                aria-label="Appearance"
                aria-expanded={themeOpen}
              >
                <Palette size={18} />
              </button>

              {themeOpen && (
                <div
                  className="absolute right-0 top-12 z-50 max-h-[80vh] w-[340px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl p-4 shadow-xl"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                  }}
                >
                  <ThemeSettings compact />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (role === "STUDENT") {
                  navigate("/student-portal/notifications");
                }
              }}
              className="sp-iconbtn"
              aria-label="Notifications"
            >
              <Bell size={18} />
            </button>

            <div className="hidden text-right sm:block">
              <p className="max-w-[160px] truncate text-sm font-semibold">
                {displayName}
              </p>
              <p className="sp-mute text-xs">{roleLabel}</p>
            </div>

            <span className="sp-avatar">{initials}</span>
          </div>
        </header>

        <main className="min-h-[calc(100vh-72px)] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function AppShell(props) {
  const existing = useContext(ThemeContext);
  const { user } = useAuth();

  if (existing) return <AppShellInner {...props} />;

  return (
    <ThemeProvider storageKey={`darasa-theme:${user?.id ?? "guest"}`}>
      <AppShellInner {...props} />
    </ThemeProvider>
  );
}

export default AppShell;
