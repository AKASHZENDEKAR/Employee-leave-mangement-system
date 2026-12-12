import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { useAuth } from "../../context/useAuth";
import AuthLayout from "../../layouts/AuthLayout";
import { registerUser } from "../../services/authService";
import { extractFieldErrors, getApiErrorMessage } from "../../utils/helpers";
import "./AuthPages.css";

function Register() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    username: "",
    email: "",
    password: "",
    password_confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [loading, setLoading] = useState(false);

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
    setFormData((previous) => ({ ...previous, [name]: value }));
    setFieldErrors((previous) => ({ ...previous, [name]: "" }));
    setGeneralError("");
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.first_name.trim()) {
      errors.first_name = "First name is required.";
    }
    if (!formData.last_name.trim()) {
      errors.last_name = "Last name is required.";
    }
    if (!formData.username.trim()) {
      errors.username = "Username is required.";
    }
    if (!formData.email.trim()) {
      errors.email = "Email is required.";
    }
    if (formData.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }
    if (formData.password !== formData.password_confirm) {
      errors.password_confirm = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setGeneralError("");

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      const response = await registerUser({
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        username: formData.username.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        password_confirm: formData.password_confirm,
      });

      navigate("/login", {
        replace: true,
        state: {
          registrationSuccess:
            response?.detail ||
            "Account created successfully. Please sign in.",
        },
      });
    } catch (errorResponse) {
      const { fieldErrors: apiFieldErrors, generalError: apiGeneralError } =
        extractFieldErrors(errorResponse);

      if (Object.keys(apiFieldErrors).length > 0) {
        setFieldErrors(apiFieldErrors);
      }
      if (apiGeneralError || Object.keys(apiFieldErrors).length === 0) {
        setGeneralError(
          apiGeneralError ||
            getApiErrorMessage(errorResponse, "Registration failed.")
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card">
        <div className="auth-header">
          <h2>Create account</h2>
          <p>Register as an employee to submit and track leave requests.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="first_name">First name</label>
              <input
                id="first_name"
                name="first_name"
                type="text"
                placeholder="First name"
                value={formData.first_name}
                onChange={handleChange}
                autoComplete="given-name"
              />
              {fieldErrors.first_name && (
                <div className="auth-field-error">{fieldErrors.first_name}</div>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="last_name">Last name</label>
              <input
                id="last_name"
                name="last_name"
                type="text"
                placeholder="Last name"
                value={formData.last_name}
                onChange={handleChange}
                autoComplete="family-name"
              />
              {fieldErrors.last_name && (
                <div className="auth-field-error">{fieldErrors.last_name}</div>
              )}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="reg-username">Username</label>
            <input
              id="reg-username"
              name="username"
              type="text"
              placeholder="Choose a username"
              value={formData.username}
              onChange={handleChange}
              autoComplete="username"
            />
            {fieldErrors.username && (
              <div className="auth-field-error">{fieldErrors.username}</div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
            />
            {fieldErrors.email && (
              <div className="auth-field-error">{fieldErrors.email}</div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="reg-password">Password</label>
            <div className="password-wrapper">
              <input
                id="reg-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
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
            {fieldErrors.password ? (
              <div className="auth-field-error">{fieldErrors.password}</div>
            ) : (
              <div className="auth-field-hint">
                Use 8+ characters. Avoid common words, numbers only, or parts of
                your username/email.
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="password_confirm">Confirm password</label>
            <input
              id="password_confirm"
              name="password_confirm"
              type={showPassword ? "text" : "password"}
              placeholder="Re-enter your password"
              value={formData.password_confirm}
              onChange={handleChange}
              autoComplete="new-password"
            />
            {fieldErrors.password_confirm && (
              <div className="auth-field-error">
                {fieldErrors.password_confirm}
              </div>
            )}
          </div>

          {generalError && <div className="auth-error">{generalError}</div>}

          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <div className="auth-footer">
          <span>Already have an account?</span>
          <Link to="/login">Sign in</Link>
        </div>
      </div>
    </AuthLayout>
  );
}

export default Register;
