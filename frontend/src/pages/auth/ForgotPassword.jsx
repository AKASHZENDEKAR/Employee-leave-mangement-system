import { Link } from "react-router-dom";

import AuthLayout from "../../layouts/AuthLayout";
import "./AuthPages.css";

function ForgotPassword() {
  return (
    <AuthLayout>
      <div className="auth-card">
        <div className="auth-header">
          <h2>Reset your password</h2>
          <p>Password recovery is managed by your administrator.</p>
        </div>

        <div className="auth-info">
          Self-service email password reset is not configured for this
          workspace. Please contact your manager or system administrator to
          update your account password.
        </div>

        <Link to="/login" className="primary-button">
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}

export default ForgotPassword;
