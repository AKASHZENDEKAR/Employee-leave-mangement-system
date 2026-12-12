import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import AppHeader from "../../components/AppHeader";
import {
  approveLeave,
  getAllLeaves,
  rejectLeave,
} from "../../services/managerService";
import {
  formatDate,
  getApiErrorMessage,
  getStatusBadgeClass,
} from "../../utils/helpers";
import "./ManagerLeaveRequests.css";

const VALID_STATUSES = new Set([
  "ALL",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);

function ManagerLeaveRequests() {
  const [searchParams] = useSearchParams();
  const initialStatus = (searchParams.get("status") || "ALL").toUpperCase();

  const [leaves, setLeaves] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(
    VALID_STATUSES.has(initialStatus) ? initialStatus : "ALL"
  );
  const [typeFilter, setTypeFilter] = useState("ALL");

  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const [pagination, setPagination] = useState({
    count: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const [reviewModal, setReviewModal] = useState(null);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewError, setReviewError] = useState("");

  useEffect(() => {
    let active = true;

    const params = { page, ordering: "-created_at" };
    if (appliedSearch) {
      params.search = appliedSearch;
    }
    if (statusFilter !== "ALL") {
      params.status = statusFilter;
    }
    if (typeFilter !== "ALL") {
      params.leave_type = typeFilter;
    }

    getAllLeaves(params)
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
          getApiErrorMessage(errorResponse, "Unable to load leave requests.")
        );
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, appliedSearch, statusFilter, typeFilter, reloadTick]);

  useEffect(() => {
    if (!reviewModal) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !actionLoading) {
        setReviewModal(null);
        setReviewComment("");
        setReviewError("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [reviewModal, actionLoading]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed !== appliedSearch || page !== 1) {
      setLoading(true);
      setError("");
      setPage(1);
      setAppliedSearch(trimmed);
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    if (appliedSearch || page !== 1) {
      setLoading(true);
      setError("");
      setAppliedSearch("");
      setPage(1);
    }
  };

  const handleStatusChange = (event) => {
    setLoading(true);
    setError("");
    setStatusFilter(event.target.value);
    setPage(1);
  };

  const handleTypeChange = (event) => {
    setLoading(true);
    setError("");
    setTypeFilter(event.target.value);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    setLoading(true);
    setError("");
    setPage(nextPage);
  };

  const openReviewModal = (leave, mode) => {
    setReviewModal({ leave, mode });
    setReviewComment("");
    setReviewError("");
  };

  const closeReviewModal = () => {
    if (actionLoading) return;
    setReviewModal(null);
    setReviewComment("");
    setReviewError("");
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewModal) return;

    const trimmedComment = reviewComment.trim();
    if (reviewModal.mode === "REJECT" && !trimmedComment) {
      setReviewError(
        "A manager comment is required when rejecting a leave request."
      );
      return;
    }

    try {
      setActionLoading(true);
      setReviewError("");
      setError("");

      if (reviewModal.mode === "APPROVE") {
        await approveLeave(reviewModal.leave.id, trimmedComment);
      } else {
        await rejectLeave(reviewModal.leave.id, trimmedComment);
      }

      setReviewModal(null);
      setReviewComment("");
      setLoading(true);
      setReloadTick((tick) => tick + 1);
    } catch (errorResponse) {
      setReviewError(
        getApiErrorMessage(
          errorResponse,
          reviewModal.mode === "APPROVE"
            ? "Unable to approve this leave request."
            : "Unable to reject this leave request."
        )
      );
    } finally {
      setActionLoading(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(pagination.count / 10));

  return (
    <div className="manager-requests-shell">
      <AppHeader />

      <div className="manager-requests-page">
        <div className="manager-requests-container">
          <div className="manager-requests-header">
            <Link to="/manager/dashboard" className="back-link">
              ← Back to Dashboard
            </Link>
            <h1>Leave Requests</h1>
            <p>Search, filter, and review employee leave applications.</p>
          </div>

          <div className="manager-filters">
            <form className="search-form" onSubmit={handleSearchSubmit}>
              <input
                type="text"
                placeholder="Search by employee name, email, or reason..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <button type="submit">Search</button>
              {(searchInput || appliedSearch) && (
                <button
                  type="button"
                  className="clear-search-button"
                  onClick={handleClearSearch}
                >
                  Clear
                </button>
              )}
            </form>

            <div className="manager-dropdowns">
              <div className="status-filter">
                <label htmlFor="status-filter">Status</label>
                <select
                  id="status-filter"
                  value={statusFilter}
                  onChange={handleStatusChange}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div className="status-filter">
                <label htmlFor="type-filter">Leave Type</label>
                <select
                  id="type-filter"
                  value={typeFilter}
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
          </div>

          {error && (
            <div className="manager-request-error">
              <span>{error}</span>
              <button
                type="button"
                className="manager-inline-retry"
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
            <div className="manager-request-state">
              Loading leave requests...
            </div>
          ) : leaves.length === 0 ? (
            <div className="manager-request-state">
              <h2>No requests found</h2>
              <p>No leave requests match the selected filters.</p>
            </div>
          ) : (
            <div className="manager-table-wrapper">
              <table className="manager-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th>Start</th>
                    <th>End</th>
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
                        <strong>{leave.employee_name}</strong>
                      </td>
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
                      <td className="comment-cell">
                        {leave.manager_comment || "-"}
                      </td>
                      <td>
                        {leave.status === "PENDING" ? (
                          <div className="action-buttons">
                            <button
                              type="button"
                              className="approve-button"
                              onClick={() => openReviewModal(leave, "APPROVE")}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="reject-button"
                              onClick={() => openReviewModal(leave, "REJECT")}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="no-action">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && pagination.count > 0 && (
            <div className="pagination-bar">
              <button
                type="button"
                disabled={!pagination.hasPrevious}
                onClick={() => handlePageChange(page - 1)}
              >
                Previous
              </button>

              <span>
                Page {page} of {totalPages} ({pagination.count} total)
              </span>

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
      </div>

      {reviewModal && (
        <div
          className="review-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeReviewModal();
            }
          }}
        >
          <div className="review-modal">
            <h2 id="review-modal-title">
              {reviewModal.mode === "APPROVE"
                ? "Approve Leave Request"
                : "Reject Leave Request"}
            </h2>

            <div className="review-modal-summary">
              <div>
                <strong>{reviewModal.leave.employee_name}</strong> —{" "}
                {reviewModal.leave.leave_type} ({reviewModal.leave.total_days}{" "}
                {reviewModal.leave.total_days === 1 ? "day" : "days"})
              </div>
              <div>
                {formatDate(reviewModal.leave.start_date)} to{" "}
                {formatDate(reviewModal.leave.end_date)}
              </div>
              <div className="review-modal-reason">
                Reason: {reviewModal.leave.reason}
              </div>
            </div>

            <form onSubmit={handleReviewSubmit}>
              <div className="review-modal-field">
                <div className="review-modal-label-row">
                  <label htmlFor="manager-comment">
                    {reviewModal.mode === "APPROVE"
                      ? "Manager comment (optional)"
                      : "Rejection reason (required)"}
                  </label>
                  <span>{reviewComment.length}/500</span>
                </div>
                <textarea
                  id="manager-comment"
                  rows="3"
                  maxLength="500"
                  placeholder={
                    reviewModal.mode === "APPROVE"
                      ? "Add an optional note for the employee..."
                      : "Explain why this leave request cannot be approved..."
                  }
                  value={reviewComment}
                  onChange={(event) => {
                    setReviewComment(event.target.value);
                    setReviewError("");
                  }}
                />
              </div>

              {reviewError && (
                <div className="review-modal-error">{reviewError}</div>
              )}

              <div className="review-modal-actions">
                <button
                  type="button"
                  className="modal-cancel-button"
                  disabled={actionLoading}
                  onClick={closeReviewModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={
                    reviewModal.mode === "APPROVE"
                      ? "modal-approve-button"
                      : "modal-reject-button"
                  }
                  disabled={actionLoading}
                >
                  {actionLoading
                    ? "Saving..."
                    : reviewModal.mode === "APPROVE"
                    ? "Confirm Approval"
                    : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManagerLeaveRequests;
