/**
 * Return today's local date as YYYY-MM-DD (avoids UTC day-shift from toISOString).
 */
export function getLocalTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(dateValue) {
  if (!dateValue) {
    return "-";
  }

  return new Date(`${dateValue}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function calculateTotalDays(startDate, endDate) {
  if (!startDate || !endDate || endDate < startDate) {
    return 0;
  }

  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function getUserDisplayName(user, fallback = "User") {
  if (!user) return fallback;
  const fullName = `${user.first_name || ""} ${user.last_name || ""}`.trim();
  return fullName || user.username || fallback;
}

export function getUserFirstName(user, fallback = "User") {
  if (!user) return fallback;
  return user.first_name?.trim() || user.username || fallback;
}

export function getUserInitial(user, fallback = "U") {
  const label = user?.first_name?.trim() || user?.username || fallback;
  return label[0].toUpperCase();
}

export function getStatusBadgeClass(status) {
  const normalized = (status || "PENDING").toLowerCase();
  return `status-badge status-${normalized}`;
}

export function extractFieldErrors(errorResponse) {
  const data = errorResponse?.response?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { fieldErrors: {}, generalError: "" };
  }

  const fieldErrors = {};
  const generalMessages = [];

  for (const [key, value] of Object.entries(data)) {
    const text = Array.isArray(value) ? value.join(" ") : String(value);
    if (key === "detail" || key === "non_field_errors") {
      generalMessages.push(text);
    } else {
      fieldErrors[key] = text;
    }
  }

  return {
    fieldErrors,
    generalError: generalMessages.join(" "),
  };
}

export function getApiErrorMessage(errorResponse, fallback = "Something went wrong.") {
  const status = errorResponse?.response?.status;
  const data = errorResponse?.response?.data;

  if (typeof data === "string") {
    const trimmed = data.trim();
    if (trimmed && !trimmed.startsWith("<")) {
      return trimmed;
    }
    if (status >= 500) {
      return "Server error. Please try again shortly.";
    }
    return fallback;
  }

  if (data && typeof data === "object") {
    if (typeof data.detail === "string" && data.detail.trim()) {
      return data.detail;
    }

    const parts = Object.entries(data).flatMap(([field, value]) => {
      const text = Array.isArray(value) ? value.join(" ") : String(value);
      return field === "non_field_errors" ? [text] : [`${field}: ${text}`];
    });

    if (parts.length > 0) {
      return parts.join(" ");
    }
  }

  if (status >= 500) {
    return "Server error. Please try again shortly.";
  }

  return fallback;
}
