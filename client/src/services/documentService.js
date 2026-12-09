
import API from "./api";

// Upload a document
const uploadDocument = async (file) => {
  const formData = new FormData();
  formData.append("document", file);

  const response = await API.post("/documents/upload", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });

  return response.data;
};

// Get documents uploaded by the logged-in user
const getMyDocuments = async () => {
  const response = await API.get("/documents/my");
  return response.data;
};

// Delete an owned document
const deleteDocument = async (id) => {
  const response = await API.delete(`/documents/${id}`);
  return response.data;
};

// Get document view URL
const getDocumentViewUrl = (id) => {
  return `http://localhost:5000/api/documents/${id}/view`;
};

// Share a document
const shareDocument = async (id, email, permission) => {
  const response = await API.post(`/documents/${id}/share`, {
    email,
    permission,
  });

  return response.data;
};

// Get documents shared with the logged-in user
const getSharedWithMe = async () => {
  const response = await API.get("/documents/shared-with-me");
  return response.data;
};

// Get document download URL
const getDocumentDownloadUrl = (id) => {
  return `http://localhost:5000/api/documents/${id}/download`;
};

// Get users who have access to an owned document
const getDocumentShares = async (documentId) => {
  const response = await API.get(`/documents/${documentId}/shares`);
  return response.data;
};

// Revoke document sharing access
const revokeDocumentShare = async (documentId, shareId) => {
  const response = await API.delete(
    `/documents/${documentId}/share/${shareId}`
  );

  return response.data;
};

export {
  uploadDocument,
  getMyDocuments,
  deleteDocument,
  getDocumentViewUrl,
  shareDocument,
  getSharedWithMe,
  getDocumentDownloadUrl,
  getDocumentShares,
  revokeDocumentShare,
};
