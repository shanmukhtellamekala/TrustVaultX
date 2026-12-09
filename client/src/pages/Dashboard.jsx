
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import {
  createVaultKey,
  unlockVaultKey,
  encryptPasswords,
  decryptPasswords
} from "../services/passwordCrypto";

const LEGACY_KEY = "trustvault_passwords";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout, verifyPassword } = useAuth();

  const [passwords, setPasswords] = useState([]);
  const [vaultKey, setVaultKey] = useState(null);
  const [vaultSalt, setVaultSalt] = useState(null);

  const [masterPassword, setMasterPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [message, setMessage] = useState("");

  const [showSavedPasswords, setShowSavedPasswords] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [visible, setVisible] = useState({});
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    website: "",
    username: "",
    password: ""
  });

  // Each account has its own encrypted vault
  const storageKey = user?.id
    ? `trustvault_encrypted_passwords_${user.id}`
    : null;

  // Unlock the vault and migrate old records if necessary
  const unlockVault = async (e) => {
    e.preventDefault();

    if (!masterPassword) {
      setMessage("Please enter your login password.");
      return;
    }

    if (!storageKey) {
      setMessage("User account information is unavailable.");
      return;
    }

    setUnlocking(true);
    setMessage("");

    try {
      // Verify password against the backend first
      await verifyPassword(masterPassword);

      const encryptedRaw = localStorage.getItem(storageKey);

      // Existing encrypted vault
      if (encryptedRaw) {
        const encryptedRecord = JSON.parse(encryptedRaw);

        const key = await unlockVaultKey(
          masterPassword,
          encryptedRecord.salt
        );

        const decrypted = await decryptPasswords(
          encryptedRecord,
          key
        );

        if (!Array.isArray(decrypted)) {
          throw new Error("Invalid vault data.");
        }

        setPasswords(decrypted);
        setVaultKey(key);
        setVaultSalt(encryptedRecord.salt);
        setMasterPassword("");
        setMessage("Vault unlocked successfully.");
        return;
      }

      // First-time setup or migration
      const legacyRaw = localStorage.getItem(LEGACY_KEY);

      let oldPasswords = [];

      if (legacyRaw !== null) {
        oldPasswords = JSON.parse(legacyRaw);

        if (!Array.isArray(oldPasswords)) {
          throw new Error(
            "Existing password data is invalid. Original data has been preserved."
          );
        }
      }

      const { key, salt } = await createVaultKey(masterPassword);

      const encryptedRecord = await encryptPasswords(
        oldPasswords,
        key,
        salt
      );

      // Write encrypted data first
      localStorage.setItem(
        storageKey,
        JSON.stringify(encryptedRecord)
      );

      // Read back and verify the encrypted data
      const savedRaw = localStorage.getItem(storageKey);

      if (!savedRaw) {
        throw new Error("Encrypted vault could not be saved.");
      }

      const savedRecord = JSON.parse(savedRaw);

      const verification = await decryptPasswords(
        savedRecord,
        key
      );

      if (
        JSON.stringify(verification) !==
        JSON.stringify(oldPasswords)
      ) {
        throw new Error(
          "Vault verification failed. Original passwords have been preserved."
        );
      }

      // Remove legacy plaintext only after successful verification
      if (legacyRaw !== null) {
        localStorage.removeItem(LEGACY_KEY);
      }

      setPasswords(verification);
      setVaultKey(key);
      setVaultSalt(salt);
      setMasterPassword("");

      setMessage(
        oldPasswords.length > 0
          ? "Existing passwords successfully migrated and encrypted."
          : "Your encrypted password vault is ready."
      );

    } catch (error) {
      console.error("Vault unlock error:", error);

      setMessage(
        error.response?.data?.message ||
        error.message ||
        "Unable to unlock the vault."
      );
    } finally {
      setUnlocking(false);
    }
  };

  // Save encrypted password records
  const savePasswords = async (updatedPasswords) => {
    if (!vaultKey || !vaultSalt || !storageKey) {
      alert("Please unlock your vault first.");
      return false;
    }

    try {
      const encryptedRecord = await encryptPasswords(
        updatedPasswords,
        vaultKey,
        vaultSalt
      );

      localStorage.setItem(
        storageKey,
        JSON.stringify(encryptedRecord)
      );

      setPasswords(updatedPasswords);
      return true;

    } catch (error) {
      console.error("Password save error:", error);
      alert("Unable to save encrypted passwords.");
      return false;
    }
  };

  // Add a new password
  const addPassword = async (e) => {
    e.preventDefault();

    if (!form.website || !form.username || !form.password) {
      alert("Please fill in all fields.");
      return;
    }

    const newPassword = {
      id: Date.now(),
      ...form
    };

    const success = await savePasswords([
      ...passwords,
      newPassword
    ]);

    if (success) {
      setForm({
        website: "",
        username: "",
        password: ""
      });

      setShowForm(false);
      alert("Password added and encrypted successfully.");
    }
  };

  // Delete a saved password
  const deletePassword = async (id) => {
    if (!window.confirm("Delete this saved password?")) {
      return;
    }

    await savePasswords(
      passwords.filter((item) => item.id !== id)
    );
  };

  // Show or hide password
  const togglePassword = (id) => {
    setVisible((previous) => ({
      ...previous,
      [id]: !previous[id]
    }));
  };

  const openSavedPasswords = () => {
    setShowSavedPasswords(true);
    setShowForm(false);
    setSearch("");
  };

  // Lock vault and logout
  const handleLogout = async () => {
    try {
      setVaultKey(null);
      setVaultSalt(null);
      setPasswords([]);
      setVisible({});

      await logout();
      navigate("/login");

    } catch (error) {
      alert("Unable to logout. Please try again.");
    }
  };

  // Manually lock vault
  const lockVault = () => {
    setVaultKey(null);
    setVaultSalt(null);
    setPasswords([]);
    setVisible({});
    setShowSavedPasswords(false);
    setShowForm(false);
    setSearch("");
    setMessage("Your vault is locked.");
  };

  const filteredPasswords = passwords.filter((item) =>
    `${item.website} ${item.username}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h2 style={styles.logo}>🔐 TrustVault</h2>

        <button
          style={styles.logoutButton}
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>

      <main style={styles.container}>

        {/* VAULT LOCK SCREEN */}
        {!vaultKey ? (
          <div style={styles.lockCard}>
            <div style={styles.lockIcon}>🔐</div>

            <h1 style={styles.heading}>
              Unlock Your Password Vault
            </h1>

            <p style={styles.subtitle}>
              Verify your TrustVaultX login password
              to access your encrypted passwords.
            </p>

            <form
              style={styles.form}
              onSubmit={unlockVault}
            >
              <input
                style={styles.input}
                type="password"
                placeholder="Enter your login password"
                value={masterPassword}
                onChange={(e) =>
                  setMasterPassword(e.target.value)
                }
                required
                autoComplete="current-password"
              />

              <button
                style={styles.primaryButton}
                type="submit"
                disabled={unlocking}
              >
                {unlocking
                  ? "Unlocking..."
                  : "Unlock Password Vault"}
              </button>
            </form>

            {message && (
              <p style={styles.message}>{message}</p>
            )}

            <p style={styles.securityNote}>
              Your encryption key stays in application
              memory and is not saved in localStorage.
            </p>
          </div>
        ) : (
          <>
            {message && (
              <p style={styles.message}>{message}</p>
            )}

            {/* SAVED PASSWORDS */}
            {showSavedPasswords ? (
              <>
                <button
                  style={styles.backButton}
                  onClick={() => setShowSavedPasswords(false)}
                >
                  ← Back to Dashboard
                </button>

                <button
                  style={styles.lockButton}
                  onClick={lockVault}
                >
                  🔒 Lock Vault
                </button>

                <h1 style={styles.heading}>
                  My Saved Passwords
                </h1>

                <button
                  style={styles.primaryButton}
                  onClick={() => setShowForm(!showForm)}
                >
                  {showForm
                    ? "Close Form"
                    : "+ Add New Password"}
                </button>

                {showForm && (
                  <form
                    style={styles.form}
                    onSubmit={addPassword}
                  >
                    <input
                      style={styles.input}
                      placeholder="Website / Application"
                      value={form.website}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          website: e.target.value
                        })
                      }
                    />

                    <input
                      style={styles.input}
                      placeholder="Username / Email"
                      value={form.username}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          username: e.target.value
                        })
                      }
                    />

                    <input
                      style={styles.input}
                      type="password"
                      placeholder="Password"
                      value={form.password}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          password: e.target.value
                        })
                      }
                    />

                    <button
                      style={styles.primaryButton}
                      type="submit"
                    >
                      Save Password
                    </button>
                  </form>
                )}

                <input
                  style={styles.search}
                  placeholder="Search saved passwords..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                {filteredPasswords.length === 0 ? (
                  <p style={styles.empty}>
                    No saved passwords found.
                  </p>
                ) : (
                  <div style={styles.passwordGrid}>
                    {filteredPasswords.map((item) => (
                      <div
                        style={styles.passwordCard}
                        key={item.id}
                      >
                        <h3>{item.website}</h3>

                        <p>
                          <strong>Username:</strong>{" "}
                          {item.username}
                        </p>

                        <p>
                          <strong>Password:</strong>{" "}
                          {visible[item.id]
                            ? item.password
                            : "••••••••"}
                        </p>

                        <button
                          style={styles.smallButton}
                          onClick={() => togglePassword(item.id)}
                        >
                          {visible[item.id] ? "Hide" : "Show"}
                        </button>

                        <button
                          style={styles.deleteButton}
                          onClick={() => deletePassword(item.id)}
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h1 style={styles.welcome}>
                  Welcome to TrustVault
                </h1>

                <p style={styles.subtitle}>
                  Your personal secure password and document manager
                </p>

                <div style={styles.cardGrid}>
                  <div style={styles.card}>
                    <div style={styles.cardIcon}>🔑</div>
                    <h3>Saved Passwords</h3>
                    <p>{passwords.length} passwords saved</p>

                    <button
                      style={styles.cardButton}
                      onClick={openSavedPasswords}
                    >
                      View Saved Passwords →
                    </button>
                  </div>

                  <div style={styles.card}>
                    <div style={styles.cardIcon}>➕</div>
                    <h3>Add New Password</h3>
                    <p>Store a new account password</p>

                    <button
                      style={styles.cardButton}
                      onClick={() => {
                        setShowSavedPasswords(true);
                        setShowForm(true);
                      }}
                    >
                      Add Password →
                    </button>
                  </div>

                  <div style={styles.card}>
                    <div style={styles.cardIcon}>🔒</div>
                    <h3>Privacy Dashboard</h3>
                    <p>View your security details</p>

                    <button
                      style={styles.cardButton}
                      onClick={() =>
                        navigate("/privacy-dashboard")
                      }
                    >
                      View Security Details →
                    </button>
                  </div>

                  <div style={styles.card}>
                    <div style={styles.cardIcon}>📁</div>
                    <h3>My Documents</h3>
                    <p>Securely manage your personal documents</p>

                    <button
                      style={styles.cardButton}
                      onClick={() => navigate("/documents")}
                    >
                      Manage Documents →
                    </button>
                  </div>
                </div>

                <button
                  style={styles.lockButton}
                  onClick={lockVault}
                >
                  🔒 Lock Password Vault
                </button>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f1f5f9",
    fontFamily: "Arial, sans-serif"
  },

  header: {
    background: "#101a30",
    color: "white",
    padding: "20px 6%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },

  logo: {
    color: "#38bdf8",
    margin: 0
  },

  logoutButton: {
    background: "#ef4444",
    color: "white",
    border: "none",
    padding: "12px 25px",
    borderRadius: "8px",
    cursor: "pointer"
  },

  container: {
    maxWidth: "1250px",
    margin: "auto",
    padding: "55px 25px"
  },

  welcome: {
    textAlign: "center",
    fontSize: "48px",
    color: "#111827",
    marginBottom: "5px"
  },

  subtitle: {
    textAlign: "center",
    color: "#64748b",
    fontSize: "17px",
    marginBottom: "30px"
  },

  heading: {
    color: "#111827",
    marginTop: "25px"
  },

  lockCard: {
    background: "white",
    maxWidth: "520px",
    margin: "35px auto",
    padding: "35px",
    borderRadius: "15px",
    textAlign: "center",
    boxShadow: "0 3px 12px rgba(0,0,0,0.08)"
  },

  lockIcon: {
    fontSize: "55px"
  },

  securityNote: {
    color: "#64748b",
    fontSize: "13px",
    marginTop: "20px"
  },

  message: {
    color: "#2563eb",
    marginTop: "15px"
  },

  cardGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "22px"
  },

  card: {
    background: "white",
    padding: "35px 20px",
    borderRadius: "15px",
    textAlign: "center",
    minHeight: "190px",
    boxShadow: "0 3px 12px rgba(0,0,0,0.08)"
  },

  cardIcon: {
    fontSize: "32px",
    marginBottom: "12px"
  },

  cardButton: {
    background: "none",
    border: "none",
    color: "#2563eb",
    fontWeight: "bold",
    fontSize: "16px",
    cursor: "pointer",
    marginTop: "10px"
  },

  backButton: {
    border: "none",
    background: "none",
    color: "#2563eb",
    cursor: "pointer",
    fontSize: "16px"
  },

  primaryButton: {
    background: "#2563eb",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: "7px",
    cursor: "pointer",
    margin: "10px 0"
  },

  lockButton: {
    background: "#334155",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: "7px",
    cursor: "pointer",
    margin: "20px 0"
  },

  form: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    margin: "15px auto",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    maxWidth: "500px"
  },

  input: {
    padding: "12px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    fontSize: "15px"
  },

  search: {
    display: "block",
    width: "100%",
    maxWidth: "500px",
    padding: "12px",
    margin: "20px 0",
    border: "1px solid #cbd5e1",
    borderRadius: "7px"
  },

  passwordGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
    gap: "18px"
  },

  passwordCard: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
    overflowWrap: "anywhere"
  },

  smallButton: {
    background: "#2563eb",
    color: "white",
    border: "none",
    padding: "8px 15px",
    borderRadius: "5px",
    cursor: "pointer",
    marginRight: "10px"
  },

  deleteButton: {
    background: "#ef4444",
    color: "white",
    border: "none",
    padding: "8px 15px",
    borderRadius: "5px",
    cursor: "pointer"
  },

  empty: {
    color: "#64748b",
    marginTop: "25px"
  }
};

export default Dashboard;
