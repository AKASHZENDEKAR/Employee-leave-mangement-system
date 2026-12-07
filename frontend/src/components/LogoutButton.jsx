import { useAuth } from "../context/useAuth";
import "./LogoutButton.css";

function LogoutButton() {
  const { logout } = useAuth();

  return (
    <button
      type="button"
      className="logout-button"
      onClick={logout}
    >
      Logout
    </button>
  );
}

export default LogoutButton;
