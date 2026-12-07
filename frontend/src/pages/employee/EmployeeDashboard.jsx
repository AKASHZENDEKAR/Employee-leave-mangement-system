import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/authContext";
import { getEmployeeDashboard, getLeaves } from "../../services/leaveService";
import {
  formatDate,
  getApiErrorMessage,
  getGreeting,
  getStatusBadgeClass,
  getUserFirstName,
} from "../../utils/helpers";
import "./EmployeeDashboard.css";

function EmployeeDashboard() {
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [recentLeaves, setRecentLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [leavesLoading, setLeavesLoading] = useState(true);
  const [error, setError] = useState("");
  const [leavesError, setLeavesError] = useState("");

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
  }, []);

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
          <Link to="/login" className="employee-error-button">
            Return to Login
          </Link>
        </div>
      </div>
    );
  }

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
              Manage your leave balance, submit requests, and track your leave
              activity.
            </p>
          </div>

          <Link to="/employee/apply-leave" className="employee-main-action">
            Apply Leave
            <span>→</span>
          </Link>
        </section>

        <section className="employee-stat-grid">
          <article className="employee-stat-card remaining-card">
            <div className="employee-stat-icon">◷</div>
            <div className="employee-stat-content">
              <span>Remaining Leave</span>
              <strong>{dashboard.remaining_annual_leave_days}</strong>
              <small>Annual leave days</small>
            </div>
          </article>

          <article className="employee-stat-card used-card">
            <div className="employee-stat-icon">↗</div>
            <div className="employee-stat-content">
              <span>Used Leave</span>
              <strong>{dashboard.used_annual_leave_days}</strong>
              <small>Annual leave days</small>
            </div>
          </article>

          <article className="employee-stat-card approved-card">
            <div className="employee-stat-icon">✓</div>
            <div className="employee-stat-content">
              <span>Approved</span>
              <strong>{dashboard.approved_leave_requests}</strong>
              <small>Leave requests</small>
            </div>
          </article>

          <article className="employee-stat-card pending-card">
            <div className="employee-stat-icon">⏳</div>
            <div className="employee-stat-content">
              <span>Pending</span>
              <strong>{dashboard.pending_leave_requests}</strong>
              <small>Waiting for approval</small>
            </div>
          </article>
        </section>

        <section className="employee-content-grid">
          <div className="employee-panel">
            <div className="employee-panel-header">
              <div>
                <h2>Recent Leave Requests</h2>
                <p>Your latest leave activity.</p>
              </div>
              <Link to="/employee/leave-history" className="employee-panel-link">
                View all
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
                          <strong>{leave.leave_type}</strong>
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
                  <span>View and manage your requests</span>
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
