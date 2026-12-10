
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  uploadDocument,
  getMyDocuments,
  deleteDocument,
  viewDocument,
  shareDocument,
  getSharedWithMe,
  downloadDocument,
  getDocumentShares,
  revokeDocumentShare,
} from "../services/documentService";

function Documents() {
  const navigate = useNavigate();

  const [documents, setDocuments] = useState([]);
  const [sharedDocuments, setSharedDocuments] = useState([]);
  const [documentShares, setDocumentShares] = useState({});
  const [file, setFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  const [shareEmail, setShareEmail] = useState({});
  const [permissions, setPermissions] = useState({});
  const [sharingId, setSharingId] = useState(null);
  const [revokingId, setRevokingId] = useState(null);

  // Load owned documents, received shares, and outgoing shares
  const loadDocuments = async () => {
    try {
      const [myData, sharedData] = await Promise.all([
        getMyDocuments(),
        getSharedWithMe(),
      ]);

      const myDocuments = myData.documents || [];

      setDocuments(myDocuments);
      setSharedDocuments(sharedData.shares || []);

      // Load recipients for every owned document
      const shareResults = await Promise.all(
        myDocuments.map(async (doc) => {
          try {
            const result = await getDocumentShares(doc._id);
            return [doc._id, result.shares || []];
          } catch (error) {
            console.error(
              `Unable to load shares for ${doc.originalName}:`,
              error
            );

            return [doc._id, []];
          }
        })
      );

      setDocumentShares(Object.fromEntries(shareResults));
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to load documents"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  // Upload document
  const handleUpload = async (e) => {
    e.preventDefault();

    if (!file) {
      setMessage("Please select a document");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setMessage("File size must be below 10MB");
      return;
    }

    try {
      setUploading(true);
      setMessage("");

      await uploadDocument(file);

      setFile(null);
      e.target.reset();

      setMessage("Document uploaded successfully!");
      await loadDocuments();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Document upload failed"
      );
    } finally {
      setUploading(false);
    }
  };

  // Delete document
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this document?")) {
      return;
    }

    try {
      await deleteDocument(id);
      setMessage("Document deleted successfully!");
      await loadDocuments();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to delete document"
      );
    }
  };

  // Share document
  const handleShare = async (e, docId) => {
    e.preventDefault();

    const email = shareEmail[docId]?.trim();
    const permission = permissions[docId] || "view";

    if (!email) {
      setMessage("Please enter the recipient's email");
      return;
    }

    try {
      setSharingId(docId);
      setMessage("");

      await shareDocument(docId, email, permission);

      setMessage("Document shared successfully!");

      setShareEmail((previous) => ({
        ...previous,
        [docId]: "",
      }));

      await loadDocuments();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to share document"
      );
    } finally {
      setSharingId(null);
    }
  };

  // View document with authenticated request
  const handleView = async (docId) => {
    try {
      setMessage("");
      await viewDocument(docId);
    } catch (error) {
      setMessage(error.message || "Unable to view document");
    }
  };

  // Download document with authenticated request
  const handleDownload = async (docId, filename) => {
    try {
      setMessage("");
      await downloadDocument(docId, filename);
    } catch (error) {
      setMessage(error.message || "Unable to download document");
    }
  };

  // Revoke access to a shared document
  const handleRevoke = async (
    documentId,
    shareId,
    recipientEmail
  ) => {
    const confirmed = window.confirm(
      `Are you sure you want to revoke access for ${recipientEmail}?`
    );

    if (!confirmed) return;

    try {
      setRevokingId(shareId);
      setMessage("");

      const result = await revokeDocumentShare(documentId, shareId);

      setMessage(
        result.message || "Document access revoked successfully!"
      );

      await loadDocuments();
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Unable to revoke document access"
      );
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h2>🔐 TrustVaultX - Document Vault</h2>

        <button
          style={styles.backButton}
          onClick={() => navigate("/dashboard")}
        >
          Back to Dashboard
        </button>
      </header>

      <main style={styles.container}>
        <h1>My Documents</h1>
        <p>Securely manage and share your personal documents.</p>

        {/* Upload Section */}
        <form onSubmit={handleUpload} style={styles.uploadBox}>
          <h3>Upload New Document</h3>

          <input
            type="file"
            accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
            onChange={(e) => setFile(e.target.files[0])}
          />

          <p style={styles.note}>
            Allowed: PDF, DOCX, TXT, PNG, JPG, JPEG.
            Maximum size: 10MB.
          </p>

          <button
            type="submit"
            disabled={uploading}
            style={styles.uploadButton}
          >
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </form>

        {message && <p style={styles.message}>{message}</p>}

        {/* My Documents */}
        <h2>Saved Documents ({documents.length})</h2>

        {loading ? (
          <p>Loading documents...</p>
        ) : documents.length === 0 ? (
          <p>No documents uploaded yet.</p>
        ) : (
          <div style={styles.list}>
            {documents.map((doc) => (
              <div key={doc._id} style={styles.document}>
                <div style={styles.documentInfo}>
                  <strong>{doc.originalName}</strong>

                  <p style={styles.details}>
                    {(doc.size / 1024).toFixed(1)} KB
                    {" • "}
                    {new Date(doc.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div style={styles.actions}>
                  <button
                    type="button"
                    onClick={() => handleView(doc._id)}
                    style={styles.viewButton}
                  >
                    View
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(doc._id)}
                    style={styles.deleteButton}
                  >
                    Delete
                  </button>
                </div>

                {/* Share Form */}
                <form
                  onSubmit={(e) => handleShare(e, doc._id)}
                  style={styles.shareBox}
                >
                  <h4>Share This Document</h4>

                  <input
                    type="email"
                    placeholder="Recipient's registered email"
                    value={shareEmail[doc._id] || ""}
                    onChange={(e) =>
                      setShareEmail((previous) => ({
                        ...previous,
                        [doc._id]: e.target.value,
                      }))
                    }
                    style={styles.input}
                    required
                  />

                  <select
                    value={permissions[doc._id] || "view"}
                    onChange={(e) =>
                      setPermissions((previous) => ({
                        ...previous,
                        [doc._id]: e.target.value,
                      }))
                    }
                    style={styles.select}
                  >
                    <option value="view">View Permission</option>
                    <option value="download">Download Permission</option>
                  </select>

                  <button
                    type="submit"
                    disabled={sharingId === doc._id}
                    style={styles.shareButton}
                  >
                    {sharingId === doc._id
                      ? "Sharing..."
                      : "Share Document"}
                  </button>
                </form>

                {/* Users who have access to this document */}
                <div style={styles.accessBox}>
                  <h4>Shared With</h4>

                  {!documentShares[doc._id] ||
                  documentShares[doc._id].length === 0 ? (
                    <p style={styles.details}>
                      This document has not been shared with anyone.
                    </p>
                  ) : (
                    documentShares[doc._id].map((share) => (
                      <div
                        key={share._id}
                        style={styles.recipientRow}
                      >
                        <div>
                          <strong>
                            {share.recipient?.name || "Unknown User"}
                          </strong>

                          <p style={styles.details}>
                            {share.recipient?.email || "Email unavailable"}
                          </p>

                          <p style={styles.details}>
                            Permission: {share.permission}
                          </p>
                        </div>

                        <button
                          onClick={() =>
                            handleRevoke(
                              doc._id,
                              share._id,
                              share.recipient?.email || "this user"
                            )
                          }
                          disabled={revokingId === share._id}
                          style={styles.revokeButton}
                        >
                          {revokingId === share._id
                            ? "Revoking..."
                            : "Revoke Access"}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Shared With Me */}
        <section style={styles.sharedSection}>
          <h2>
            Documents Shared With Me ({sharedDocuments.length})
          </h2>

          {loading ? (
            <p>Loading shared documents...</p>
          ) : sharedDocuments.length === 0 ? (
            <p>No documents have been shared with you yet.</p>
          ) : (
            <div style={styles.list}>
              {sharedDocuments.map((share) => {
                const doc = share.document;

                if (!doc) return null;

                return (
                  <div key={share._id} style={styles.document}>
                    <div style={styles.documentInfo}>
                      <strong>{doc.originalName}</strong>

                      <p style={styles.details}>
                        Shared by:{" "}
                        {share.owner?.name ||
                          share.owner?.email ||
                          "Unknown"}
                      </p>

                      <p style={styles.details}>
                        Permission: {share.permission}
                      </p>
                    </div>

                    <div style={styles.actions}>
                      {share.permission === "view" && (
                        <button
                          type="button"
                          onClick={() => handleView(doc._id)}
                          style={styles.viewButton}
                        >
                          View
                        </button>
                      )}

                      {share.permission === "download" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownload(doc._id, doc.originalName)
                          }
                          style={styles.shareButton}
                        >
                          Download
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f1f5f9",
    color: "#172033",
  },

  header: {
    background: "#101a30",
    color: "white",
    padding: "20px 5%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
  },

  backButton: {
    padding: "10px 18px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  container: {
    maxWidth: "950px",
    margin: "35px auto",
    padding: "25px",
  },

  uploadBox: {
    background: "white",
    padding: "25px",
    borderRadius: "12px",
    margin: "25px 0",
    boxShadow: "0 3px 12px rgba(0,0,0,0.06)",
  },

  note: {
    color: "#64748b",
    fontSize: "13px",
  },

  uploadButton: {
    marginTop: "12px",
    padding: "11px 20px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  message: {
    color: "#2563eb",
    fontWeight: "bold",
  },

  list: {
    display: "grid",
    gap: "15px",
    marginTop: "20px",
  },

  document: {
    background: "white",
    padding: "20px",
    borderRadius: "10px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "15px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
  },

  documentInfo: {
    flex: "1 1 220px",
    minWidth: 0,
  },

  details: {
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "4px",
  },

  actions: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap",
  },

  viewButton: {
    background: "#2563eb",
    color: "white",
    padding: "8px 15px",
    border: "none",
    borderRadius: "5px",
    textDecoration: "none",
    cursor: "pointer",
  },

  deleteButton: {
    background: "#dc2626",
    color: "white",
    padding: "8px 15px",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
  },

  shareBox: {
    width: "100%",
    borderTop: "1px solid #e2e8f0",
    paddingTop: "15px",
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    alignItems: "center",
  },

  input: {
    flex: "1 1 220px",
    padding: "10px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
  },

  select: {
    padding: "10px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
  },

  shareButton: {
    background: "#059669",
    color: "white",
    padding: "9px 15px",
    border: "none",
    borderRadius: "6px",
    textDecoration: "none",
    cursor: "pointer",
  },

  sharedSection: {
    marginTop: "40px",
  },

  // Shared recipients section
  accessBox: {
    width: "100%",
    borderTop: "1px solid #e2e8f0",
    paddingTop: "15px",
    marginTop: "10px",
  },

  recipientRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    background: "#f8fafc",
    padding: "12px",
    borderRadius: "8px",
    marginTop: "10px",
  },

  revokeButton: {
    background: "#dc2626",
    color: "white",
    padding: "9px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },
};

export default Documents;
