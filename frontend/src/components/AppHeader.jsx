import { Link, NavLink } from "react-router-dom";

import { useAuth } from "../context/useAuth";
import { getUserDisplayName, getUserInitial } from "../utils/helpers";
import LogoutButton from "./LogoutButton";
import "./AppHeader.css";

const EMPLOYEE_LINKS = [
  { to: "/employee/dashboard", label: "Dashboard" },
  { to: "/employee/apply-leave", label: "Apply Leave" },
  { to: "/employee/leave-history", label: "Leave History" },
];

const MANAGER_LINKS = [
  { to: "/manager/dashboard", label: "Dashboard" },
  { to: "/manager/leave-requests", label: "Leave Requests" },
];

function AppHeader() {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";
  const dashboardPath = isManager
    ? "/manager/dashboard"
    : "/employee/dashboard";
  const navLinks = isManager ? MANAGER_LINKS : EMPLOYEE_LINKS;

  return (
    <header className="app-topbar">
      <Link to={dashboardPath} className="app-brand">
        <div className="app-brand-logo">LF</div>
        <div className="app-brand-text">
          <strong>LeaveFlow</strong>
          <span>Leave Management</span>
        </div>
      </Link>

      <nav className="app-nav" aria-label="Primary navigation">
        {navLinks.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              isActive ? "app-nav-link active" : "app-nav-link"
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="app-profile">
        <div className="app-avatar">
          {getUserInitial(user, isManager ? "M" : "E")}
        </div>

        <div className="app-profile-info">
          <strong>{getUserDisplayName(user, isManager ? "Manager" : "Employee")}</strong>
          <span className="app-role-badge">{isManager ? "Manager" : "Employee"}</span>
        </div>

        <LogoutButton />
      </div>
    </header>
  );
}

export default AppHeader;
