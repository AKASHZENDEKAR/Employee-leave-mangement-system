import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/useAuth";
import { getEmployeeDashboard, getLeaves } from "../../services/leaveService";
import {
  formatDate,
  getApiErrorMessage,
  getGreeting,
  getStatusBadgeClass,
  getUserFirstName,
} from "../../utils/helpers";
import "./EmployeeDashboard.css";

const ANNUAL_QUOTA_DAYS = 20;
const CURRENT_YEAR = new Date().getFullYear();

function EmployeeDashboard() {
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [recentLeaves, setRecentLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [leavesLoading, setLeavesLoading] = useState(true);
  const [error, setError] = useState("");
  const [leavesError, setLeavesError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      setLoading(true);
      setLeavesLoading(true);
      setError("");
      setLeavesError("");

      const [dashboardResult, leavesResult] = await Promise.allSettled([
        getEmployeeDashboard(),
        getLeaves({ page: 1, ordering: "-created_at" }),
      ]);

      if (!active) return;

      if (dashboardResult.status === "fulfilled") {
        setDashboard(dashboardResult.value);
      } else {
        setError(
          getApiErrorMessage(
            dashboardResult.reason,
            "Unable to load employee dashboard."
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
            "Unable to load recent leave requests."
          )
        );
      }
      setLeavesLoading(false);
    };

    loadData();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  if (loading) {
    return (
      <div className="employee-dashboard">
        <AppHeader />
        <div className="employee-loading">
          <div className="employee-loader" />
          <p>Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="employee-dashboard">
        <AppHeader />
        <div className="employee-error">
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>
          <div className="employee-error-actions">
            <button
              type="button"
              className="employee-retry-button"
              onClick={() => setReloadTick((tick) => tick + 1)}
            >
              Try Again
            </button>
            <Link to="/login" className="employee-error-button">
              Return to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const usedPct = Math.min(
    100,
    Math.round((dashboard.used_annual_leave_days / ANNUAL_QUOTA_DAYS) * 100)
  );

  return (
    <div className="employee-dashboard">
      <AppHeader />

      <main className="employee-main">
        <section className="employee-hero">
          <div>
            <span className="employee-eyebrow">EMPLOYEE OVERVIEW</span>
            <h1>
              {getGreeting()}, {getUserFirstName(user, "Employee")}.
            </h1>
            <p>
              Manage your annual leave balance, submit requests, and track
              approvals in real time.
            </p>

            <div className="employee-hero-quota">
              <div className="employee-quota-meta">
                <span>
                  Annual Leave Balance ({CURRENT_YEAR})
                </span>
                <span>
                  {dashboard.used_annual_leave_days} / {ANNUAL_QUOTA_DAYS} days
                  used
                </span>
              </div>
              <div className="employee-quota-track">
                <div
                  className="employee-quota-fill"
                  style={{ width: `${usedPct}%` }}
                />
              </div>
            </div>
          </div>

          <Link to="/employee/apply-leave" className="employee-main-action">
            Apply Leave
            <span>→</span>
          </Link>
        </section>

        <section className="employee-stat-grid">
          <article className="employee-stat-card remaining-card">
            <div className="employee-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 14" />
              </svg>
            </div>
            <div className="employee-stat-content">
              <span>Remaining Leave</span>
              <strong>{dashboard.remaining_annual_leave_days}</strong>
              <small>Annual leave days left</small>
            </div>
          </article>

          <article className="employee-stat-card used-card">
            <div className="employee-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <div className="employee-stat-content">
              <span>Used Leave</span>
              <strong>{dashboard.used_annual_leave_days}</strong>
              <small>Approved annual days</small>
            </div>
          </article>

          <article className="employee-stat-card approved-card">
            <div className="employee-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="employee-stat-content">
              <span>Approved</span>
              <strong>{dashboard.approved_leave_requests}</strong>
              <small>Total approved requests</small>
            </div>
          </article>

          <article className="employee-stat-card pending-card">
            <div className="employee-stat-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            </div>
            <div className="employee-stat-content">
              <span>Pending</span>
              <strong>{dashboard.pending_leave_requests}</strong>
              <small>Waiting for review</small>
            </div>
          </article>
        </section>

        <section className="employee-content-grid">
          <div className="employee-panel">
            <div className="employee-panel-header">
              <div>
                <h2>Recent Leave Requests</h2>
                <p>Your latest 5 leave applications.</p>
              </div>
              <Link to="/employee/leave-history" className="employee-panel-link">
                View all →
              </Link>
            </div>

            {leavesLoading ? (
              <div className="employee-panel-state">
                <div className="small-loader" />
                Loading requests...
              </div>
            ) : leavesError ? (
              <div className="employee-panel-state error">{leavesError}</div>
            ) : recentLeaves.length === 0 ? (
              <div className="employee-panel-state">
                <strong>No leave requests yet</strong>
                <span>Your leave applications will appear here.</span>
                <Link
                  to="/employee/apply-leave"
                  className="employee-empty-action"
                >
                  Apply for Leave
                </Link>
              </div>
            ) : (
              <div className="employee-table-wrapper">
                <table className="employee-table">
                  <thead>
                    <tr>
                      <th>Leave Type</th>
                      <th>Dates</th>
                      <th>Days</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLeaves.map((leave) => (
                      <tr key={leave.id}>
                        <td>
                          <span className="leave-type-pill">
                            {leave.leave_type}
                          </span>
                        </td>
                        <td>
                          <div className="employee-dates">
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

          <aside className="employee-panel employee-actions-panel">
            <div className="employee-panel-header">
              <div>
                <h2>Quick Actions</h2>
                <p>Manage your leave easily.</p>
              </div>
            </div>

            <div className="employee-action-list">
              <Link to="/employee/apply-leave" className="employee-action-item">
                <div className="employee-action-icon">+</div>
                <div>
                  <strong>Apply for Leave</strong>
                  <span>Submit a new leave request</span>
                </div>
                <span className="employee-action-arrow">→</span>
              </Link>

              <Link
                to="/employee/leave-history"
                className="employee-action-item"
              >
                <div className="employee-action-icon">≡</div>
                <div>
                  <strong>Leave History</strong>
                  <span>Filter, track, or cancel pending requests</span>
                </div>
                <span className="employee-action-arrow">→</span>
              </Link>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default EmployeeDashboard;
