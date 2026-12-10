import { useNavigate } from "react-router-dom";

function PrivacyDashboard() {
  const navigate = useNavigate();

  return (
    <div style={{
      padding: "40px",
      textAlign: "center",
      fontFamily: "Arial"
    }}>
      <h1>🔒 Privacy Dashboard</h1>
      <h3>Your Security Information</h3>

      <p>Account Security: Active</p>
      <p>Password Manager: Enabled</p>
      <p>Privacy Status: Protected</p>

      <button onClick={() => navigate("/dashboard")}>
        Back to Dashboard
      </button>
    </div>
  );
}

export default PrivacyDashboard;
