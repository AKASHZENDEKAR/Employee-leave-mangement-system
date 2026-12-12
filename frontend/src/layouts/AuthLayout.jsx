import "./AuthLayout.css";

function AuthLayout({ children }) {
  return (
    <div className="auth-shell">
      <section className="auth-brand-panel">
        <div className="brand-content">
          <div className="brand-logo">LF</div>

          <h1>LeaveFlow</h1>

          <p className="brand-description">
            Employee Leave Management System built for clear workflows and
            instant balance visibility.
          </p>

          <div className="brand-features">
            <div className="brand-feature-item">
              <span className="brand-feature-check">✓</span>
              <span>Submit &amp; track leave requests in seconds</span>
            </div>

            <div className="brand-feature-item">
              <span className="brand-feature-check">✓</span>
              <span>Fast manager review with overlap protection</span>
            </div>

            <div className="brand-feature-item">
              <span className="brand-feature-check">✓</span>
              <span>Real-time 20-day annual leave balance tracking</span>
            </div>
          </div>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-mobile-brand">
          <div className="auth-mobile-logo">LF</div>
          <span>LeaveFlow</span>
        </div>
        {children}
      </section>
    </div>
  );
}

export default AuthLayout;
