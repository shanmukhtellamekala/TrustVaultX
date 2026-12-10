import API from "./api";

const extractBlobErrorMessage = async (error, fallbackMessage) => {
  const blob = error.response?.data;

  if (blob instanceof Blob) {
    try {
      const text = await blob.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) {
        return parsed.message;
      }
    } catch {
      // Ignore non-JSON error payloads
    }
  }

  return error.response?.data?.message || error.message || fallbackMessage;
};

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
  return `${API.defaults.baseURL}/documents/${id}/view`;
};

// View document via authenticated request
const viewDocument = async (id) => {
  const previewWindow = window.open("", "_blank");

  try {
    const response = await API.get(`/documents/${id}/view`, {
      responseType: "blob",
    });

    const contentType =
      response.headers["content-type"] || "application/octet-stream";
    const blob = new Blob([response.data], { type: contentType });
    const blobUrl = URL.createObjectURL(blob);

    if (previewWindow) {
      previewWindow.opener = null;
      previewWindow.location.href = blobUrl;
    } else {
      const link = document.createElement("a");
      link.href = blobUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }

    setTimeout(() => URL.revokeObjectURL(blobUrl), 60 * 1000);
  } catch (error) {
    if (previewWindow) {
      previewWindow.close();
    }

    throw new Error(
      await extractBlobErrorMessage(error, "Unable to view document"),
      { cause: error }
    );
  }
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
  return `${API.defaults.baseURL}/documents/${id}/download`;
};

// Download document via authenticated request
const downloadDocument = async (id, filename = "document") => {
  try {
    const response = await API.get(`/documents/${id}/download`, {
      responseType: "blob",
    });

    const blobUrl = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch (error) {
    throw new Error(
      await extractBlobErrorMessage(error, "Unable to download document"),
      { cause: error }
    );
  }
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
  viewDocument,
  shareDocument,
  getSharedWithMe,
  getDocumentDownloadUrl,
  downloadDocument,
  getDocumentShares,
  revokeDocumentShare,
};
