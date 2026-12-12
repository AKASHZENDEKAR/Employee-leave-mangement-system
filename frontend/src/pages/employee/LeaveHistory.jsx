import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AppHeader from "../../components/AppHeader";
import { cancelLeave, getLeaves } from "../../services/leaveService";
import {
  formatDate,
  getApiErrorMessage,
  getStatusBadgeClass,
} from "../../utils/helpers";
import "./LeaveHistory.css";

function LeaveHistory() {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [error, setError] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const [pagination, setPagination] = useState({
    count: 0,
    hasNext: false,
    hasPrevious: false,
  });

  useEffect(() => {
    let active = true;

    const params = { page, ordering: "-created_at" };
    if (filterStatus !== "ALL") {
      params.status = filterStatus;
    }
    if (filterType !== "ALL") {
      params.leave_type = filterType;
    }

    getLeaves(params)
      .then((data) => {
        if (!active) return;
        setLeaves(data.results || []);
        setPagination({
          count: data.count || 0,
          hasNext: Boolean(data.next),
          hasPrevious: Boolean(data.previous),
        });
        setError("");
      })
      .catch((errorResponse) => {
        if (!active) return;
        setError(
          getApiErrorMessage(errorResponse, "Unable to load leave history.")
        );
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, filterStatus, filterType, reloadTick]);

  const handleFilterChange = (event) => {
    setLoading(true);
    setError("");
    setFilterStatus(event.target.value);
    setPage(1);
    setConfirmCancelId(null);
  };

  const handleTypeChange = (event) => {
    setLoading(true);
    setError("");
    setFilterType(event.target.value);
    setPage(1);
    setConfirmCancelId(null);
  };

  const handlePageChange = (nextPage) => {
    setLoading(true);
    setError("");
    setPage(nextPage);
    setConfirmCancelId(null);
  };

  const handleConfirmCancel = async (leaveId) => {
    try {
      setActionLoading(leaveId);
      setError("");
      await cancelLeave(leaveId);
      setConfirmCancelId(null);
      setLoading(true);
      setReloadTick((tick) => tick + 1);
    } catch (errorResponse) {
      setError(
        getApiErrorMessage(
          errorResponse,
          "Unable to cancel the leave request."
        )
      );
    } finally {
      setActionLoading(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(pagination.count / 10));

  return (
    <div className="leave-history-shell">
      <AppHeader />

      <div className="leave-history-page">
        <div className="leave-history-container">
          <div className="leave-history-header">
            <div>
              <Link to="/employee/dashboard" className="back-link">
                ← Back to Dashboard
              </Link>
              <h1>Leave History</h1>
              <p>View, filter, and manage your leave requests.</p>
            </div>

            <Link to="/employee/apply-leave" className="apply-leave-button">
              + Apply Leave
            </Link>
          </div>

          <div className="leave-history-toolbar">
            <div className="history-filters-row">
              <div className="filter-group">
                <label htmlFor="status-filter">Status</label>
                <select
                  id="status-filter"
                  value={filterStatus}
                  onChange={handleFilterChange}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div className="filter-group">
                <label htmlFor="type-filter">Leave Type</label>
                <select
                  id="type-filter"
                  value={filterType}
                  onChange={handleTypeChange}
                >
                  <option value="ALL">All Types</option>
                  <option value="ANNUAL">Annual</option>
                  <option value="SICK">Sick</option>
                  <option value="CASUAL">Casual</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div className="request-count">
              {pagination.count} request{pagination.count !== 1 ? "s" : ""}
            </div>
          </div>

          {error && (
            <div className="history-error">
              <span>{error}</span>
              <button
                type="button"
                className="history-retry-button"
                onClick={() => {
                  setLoading(true);
                  setReloadTick((tick) => tick + 1);
                }}
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="history-state">Loading leave history...</div>
          ) : leaves.length === 0 ? (
            <div className="history-empty">
              <h2>No leave requests found</h2>
              <p>
                No leave requests match
                {filterStatus !== "ALL"
                  ? ` ${filterStatus.toLowerCase()} status`
                  : ""}
                {filterType !== "ALL"
                  ? `${filterStatus !== "ALL" ? " and" : ""} ${filterType.toLowerCase()} type`
                  : ""}
                .
              </p>
              <Link to="/employee/apply-leave" className="empty-action">
                Apply for Leave
              </Link>
            </div>
          ) : (
            <div className="leave-table-wrapper">
              <table className="leave-table">
                <thead>
                  <tr>
                    <th>Leave Type</th>
                    <th>Start Date</th>
                    <th>End Date</th>
                    <th>Days</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Manager Comment</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.map((leave) => (
                    <tr key={leave.id}>
                      <td>
                        <span className="leave-type-pill">
                          {leave.leave_type}
                        </span>
                      </td>
                      <td>{formatDate(leave.start_date)}</td>
                      <td>{formatDate(leave.end_date)}</td>
                      <td>{leave.total_days}</td>
                      <td className="reason-cell">{leave.reason}</td>
                      <td>
                        <span className={getStatusBadgeClass(leave.status)}>
                          {leave.status}
                        </span>
                      </td>
                      <td className="manager-comment-cell">
                        {leave.manager_comment || "-"}
                      </td>
                      <td>
                        {leave.status !== "PENDING" ? (
                          <span className="no-action">-</span>
                        ) : confirmCancelId === leave.id ? (
                          <div className="inline-confirm">
                            <button
                              type="button"
                              className="confirm-cancel-button"
                              disabled={actionLoading === leave.id}
                              onClick={() => handleConfirmCancel(leave.id)}
                            >
                              {actionLoading === leave.id
                                ? "Cancelling..."
                                : "Confirm"}
                            </button>
                            <button
                              type="button"
                              className="keep-button"
                              disabled={actionLoading === leave.id}
                              onClick={() => setConfirmCancelId(null)}
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="cancel-leave-button"
                            disabled={actionLoading === leave.id}
                            onClick={() => setConfirmCancelId(leave.id)}
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && pagination.count > 0 && (
            <div className="history-pagination">
              <span className="pagination-info">
                Showing {leaves.length} of {pagination.count} request
                {pagination.count !== 1 ? "s" : ""} (Page {page} of {totalPages}
                )
              </span>

              {(pagination.hasPrevious || pagination.hasNext) && (
                <div className="pagination-controls">
                  <button
                    type="button"
                    disabled={!pagination.hasPrevious}
                    onClick={() => handlePageChange(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!pagination.hasNext}
                    onClick={() => handlePageChange(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default LeaveHistory;
