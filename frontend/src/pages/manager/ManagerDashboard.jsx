import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/useAuth";
import {
  getAllLeaves,
  getEmployeeLeaveStatistics,
  getManagerDashboard,
} from "../../services/managerService";
import {
  formatDate,
  getApiErrorMessage,
  getGreeting,
  getStatusBadgeClass,
  getUserFirstName,
} from "../../utils/helpers";
import "./ManagerDashboard.css";

const ANNUAL_QUOTA_DAYS = 20;
const CURRENT_YEAR = new Date().getFullYear();

function ManagerDashboard() {
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [recentLeaves, setRecentLeaves] = useState([]);
  const [teamStats, setTeamStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [leavesLoading, setLeavesLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState("");
  const [leavesError, setLeavesError] = useState("");
  const [statsError, setStatsError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      setLoading(true);
      setLeavesLoading(true);
      setStatsLoading(true);
      setError("");
      setLeavesError("");
      setStatsError("");

      const [dashboardResult, leavesResult, statsResult] =
        await Promise.allSettled([
          getManagerDashboard(),
          getAllLeaves({ page: 1, ordering: "-created_at" }),
          getEmployeeLeaveStatistics(),
        ]);

      if (!active) return;

      if (dashboardResult.status === "fulfilled") {
        setDashboard(dashboardResult.value);
      } else {
        setError(
          getApiErrorMessage(
            dashboardResult.reason,
            "Unable to load manager dashboard."
          )
        );
      }
      setLoading(false);

      if (leavesResult.status === "fulfilled") {
        setRecentLeaves((leavesResult.value.results || []).slice(0, 5));
      } else {
        setLeavesError(
          getApiErrorMessage(
            leavesResult.reason,
            "Unable to load recent requests."
          )
        );
      }
      setLeavesLoading(false);

      if (statsResult.status === "fulfilled") {
        setTeamStats(statsResult.value.results || []);
      } else {
        setStatsError(
          getApiErrorMessage(
            statsResult.reason,
            "Unable to load employee leave statistics."
          )
        );
      }
      setStatsLoading(false);
    };

    loadData();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  if (loading) {
    return (
      <div className="manager-dashboard">
        <AppHeader />
        <div className="manager-loading">
          <div className="dashboard-loader" />
          <p>Loading manager dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="manager-dashboard">
        <AppHeader />
        <div className="manager-error">
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>
          <div className="manager-error-actions">
            <button
              type="button"
              className="manager-retry-button"
              onClick={() => setReloadTick((tick) => tick + 1)}
            >
              Try Again
            </button>
            <Link to="/login" className="manager-error-button">
              Return to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="manager-dashboard">
      <AppHeader />

      <main className="manager-main">
        <section className="manager-hero">
          <div>
            <span className="manager-eyebrow">MANAGEMENT OVERVIEW</span>
            <h1>
              {getGreeting()}, {getUserFirstName(user, "Manager")}.
            </h1>
            <p>
              Monitor leave activity, review pending requests, and track team
              annual leave balances in one place.
            </p>
          </div>

          <Link to="/manager/leave-requests" className="manager-main-action">
            View Leave Requests
            <span>→</span>
          </Link>
        </section>

        <section className="manager-stat-grid">
          <article className="manager-stat-card pending-card">
            <div className="manager-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 14" />
              </svg>
            </div>
            <div className="manager-stat-content">
              <span>Pending Requests</span>
              <strong>{dashboard.pending_requests}</strong>
              <small>Waiting for review</small>
            </div>
          </article>

          <article className="manager-stat-card approved-card">
            <div className="manager-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="manager-stat-content">
              <span>Approved Today</span>
              <strong>{dashboard.approved_today}</strong>
              <small>Requests approved today</small>
            </div>
          </article>

          <article className="manager-stat-card employees-card">
            <div className="manager-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div className="manager-stat-content">
              <span>Total Employees</span>
              <strong>{dashboard.total_employees}</strong>
              <small>Active team members</small>
            </div>
          </article>
        </section>

        <section className="manager-content-grid">
          <div className="manager-panel manager-recent-panel">
            <div className="manager-panel-header">
              <div>
                <h2>Recent Leave Requests</h2>
                <p>Latest activity from your employees.</p>
              </div>
              <Link
                to="/manager/leave-requests"
                className="manager-panel-link"
              >
                View all →
              </Link>
            </div>

            {leavesLoading ? (
              <div className="manager-panel-state">
                <div className="small-loader" />
                Loading recent requests...
              </div>
            ) : leavesError ? (
              <div className="manager-panel-state error">{leavesError}</div>
            ) : recentLeaves.length === 0 ? (
              <div className="manager-panel-state">
                <strong>No leave requests yet</strong>
                <span>Employee requests will appear here.</span>
              </div>
            ) : (
              <div className="manager-recent-table-wrapper">
                <table className="manager-recent-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Dates</th>
                      <th>Days</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLeaves.map((leave) => (
                      <tr key={leave.id}>
                        <td>
                          <div className="employee-cell">
                            <div className="employee-mini-avatar">
                              {(
                                leave.employee_name?.[0] || "E"
                              ).toUpperCase()}
                            </div>
                            <div>
                              <strong>{leave.employee_name}</strong>
                              <span>{leave.leave_type}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="dates-cell">
                            <strong>{formatDate(leave.start_date)}</strong>
                            <span>to {formatDate(leave.end_date)}</span>
                          </div>
                        </td>
                        <td>
                          {leave.total_days}{" "}
                          {leave.total_days === 1 ? "day" : "days"}
                        </td>
                        <td>
                          <span className={getStatusBadgeClass(leave.status)}>
                            {leave.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <aside className="manager-panel manager-actions-panel">
            <div className="manager-panel-header">
              <div>
                <h2>Quick Actions</h2>
                <p>Common manager workflows.</p>
              </div>
            </div>

            <div className="manager-action-list">
              <Link
                to="/manager/leave-requests?status=PENDING"
                className="manager-action-item"
              >
                <div className="manager-action-icon">✓</div>
                <div>
                  <strong>Review Pending Requests</strong>
                  <span>Approve or reject pending leave</span>
                </div>
                <span className="manager-action-arrow">→</span>
              </Link>

              <Link
                to="/manager/leave-requests"
                className="manager-action-item"
              >
                <div className="manager-action-icon">⌕</div>
                <div>
                  <strong>Search All Requests</strong>
                  <span>Find requests by employee, type, or status</span>
                </div>
                <span className="manager-action-arrow">→</span>
              </Link>
            </div>
          </aside>
        </section>

        <section className="manager-panel">
          <div className="manager-panel-header">
            <div>
              <h2>Employee Leave Statistics ({CURRENT_YEAR})</h2>
              <p>
                Annual leave usage (out of {ANNUAL_QUOTA_DAYS} days) and request
                breakdown by employee.
              </p>
            </div>
            <span className="manager-count-pill">
              {teamStats.length} employee{teamStats.length !== 1 ? "s" : ""}
            </span>
          </div>

          {statsLoading ? (
            <div className="manager-panel-state">
              <div className="small-loader" />
              Loading employee statistics...
            </div>
          ) : statsError ? (
            <div className="manager-panel-state error">{statsError}</div>
          ) : teamStats.length === 0 ? (
            <div className="manager-panel-state">
              <strong>No active employees yet</strong>
              <span>
                Registered employees will appear here once they create accounts.
              </span>
            </div>
          ) : (
            <div className="manager-recent-table-wrapper">
              <table className="manager-recent-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Annual Leave Usage</th>
                    <th>Remaining</th>
                    <th>Approved</th>
                    <th>Pending</th>
                    <th>Rejected</th>
                    <th>Cancelled</th>
                  </tr>
                </thead>
                <tbody>
                  {teamStats.map((emp) => {
                    const pct = Math.min(
                      100,
                      Math.round((emp.used_leave_days / ANNUAL_QUOTA_DAYS) * 100)
                    );
                    return (
                      <tr key={emp.employee_id}>
                        <td>
                          <div className="employee-cell">
                            <div className="employee-mini-avatar">
                              {(emp.employee_name?.[0] || "E").toUpperCase()}
                            </div>
                            <div>
                              <strong>{emp.employee_name}</strong>
                              <span>{emp.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="team-quota-cell">
                          <div className="team-quota-label">
                            <strong>{emp.used_leave_days} used</strong>
                            <span>/ {ANNUAL_QUOTA_DAYS} days</span>
                          </div>
                          <div className="team-quota-track">
                            <div
                              className="team-quota-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td>
                          <strong>{emp.remaining_leave_days}</strong> days
                        </td>
                        <td>
                          <span className="stat-chip approved">
                            {emp.approved_requests}
                          </span>
                        </td>
                        <td>
                          <span className="stat-chip pending">
                            {emp.pending_requests}
                          </span>
                        </td>
                        <td>
                          <span className="stat-chip rejected">
                            {emp.rejected_requests}
                          </span>
                        </td>
                        <td>
                          <span className="stat-chip cancelled">
                            {emp.cancelled_requests}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default ManagerDashboard;
