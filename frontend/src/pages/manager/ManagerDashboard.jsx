import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/authContext";
import {
  getAllLeaves,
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

function ManagerDashboard() {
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
        getManagerDashboard(),
        getAllLeaves({ page: 1, ordering: "-created_at" }),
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
    };

    loadData();
    return () => {
      active = false;
    };
  }, []);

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
          <Link to="/login" className="manager-error-button">
            Return to Login
          </Link>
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
              Monitor leave activity, review requests, and keep your team moving
              smoothly.
            </p>
          </div>

          <Link to="/manager/leave-requests" className="manager-main-action">
            View Leave Requests
            <span>→</span>
          </Link>
        </section>

        <section className="manager-stat-grid">
          <article className="manager-stat-card pending-card">
            <div className="manager-stat-icon">⏳</div>
            <div className="manager-stat-content">
              <span>Pending Requests</span>
              <strong>{dashboard.pending_requests}</strong>
              <small>Waiting for review</small>
            </div>
          </article>

          <article className="manager-stat-card approved-card">
            <div className="manager-stat-icon">✓</div>
            <div className="manager-stat-content">
              <span>Approved Today</span>
              <strong>{dashboard.approved_today}</strong>
              <small>Requests approved today</small>
            </div>
          </article>

          <article className="manager-stat-card employees-card">
            <div className="manager-stat-icon">👥</div>
            <div className="manager-stat-content">
              <span>Total Employees</span>
              <strong>{dashboard.total_employees}</strong>
              <small>Active employees</small>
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
                View all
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
                <p>Common manager tasks.</p>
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
                  <span>Find requests by employee or status</span>
                </div>
                <span className="manager-action-arrow">→</span>
              </Link>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default ManagerDashboard;
