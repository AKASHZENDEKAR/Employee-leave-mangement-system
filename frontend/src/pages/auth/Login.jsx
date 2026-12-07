import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../context/authContext";
import AuthLayout from "../../layouts/AuthLayout";
import { getApiErrorMessage } from "../../utils/helpers";
import "./AuthPages.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login } = useAuth();

  const [form, setForm] = useState({
    username: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const registrationSuccess = location.state?.registrationSuccess || "";

  if (user) {
    return (
      <Navigate
        to={
          user.role === "MANAGER" ? "/manager/dashboard" : "/employee/dashboard"
        }
        replace
      />
    );
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const trimmedUsername = form.username.trim();
    if (!trimmedUsername) {
      setError("Username is required.");
      return;
    }
    if (!form.password) {
      setError("Password is required.");
      return;
    }

    try {
      setLoading(true);
      const loggedInUser = await login(trimmedUsername, form.password);
      navigate(
        loggedInUser.role === "MANAGER"
          ? "/manager/dashboard"
          : "/employee/dashboard",
        { replace: true }
      );
    } catch (errorResponse) {
      setError(
        getApiErrorMessage(errorResponse, "Invalid username or password.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card">
        <div className="auth-header">
          <h2>Welcome back</h2>
          <p>Sign in to manage your leave requests.</p>
        </div>

        {registrationSuccess && (
          <div className="auth-success">{registrationSuccess}</div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              placeholder="Enter your username"
              value={form.username}
              onChange={handleChange}
              autoComplete="username"
            />
          </div>

          <div className="form-field">
            <div className="field-header">
              <label htmlFor="password">Password</label>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>

            <div className="password-wrapper">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
              />

              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((previous) => !previous)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="auth-footer">
          <span>New employee?</span>
          <Link to="/register">Create an account</Link>
        </div>
      </div>
    </AuthLayout>
  );
}

export default Login;
