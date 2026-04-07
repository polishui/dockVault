package controllers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"strconv"

	"dms-backend/internal/models"
	"dms-backend/internal/services"

	"github.com/gorilla/mux"
)

type DocumentController struct {
	docService *services.DocumentService
}

func NewDocumentController(ds *services.DocumentService) *DocumentController {
	return &DocumentController{docService: ds}
}

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// POST /upload
func (c *DocumentController) Upload(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		writeError(w, http.StatusBadRequest, "failed to parse form")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "file field required")
		return
	}
	defer file.Close()

	version, err := c.docService.UploadDocument(r.Context(), file, header)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusCreated, version)
}

// GET /documents
func (c *DocumentController) ListDocuments(w http.ResponseWriter, r *http.Request) {
	docs, err := c.docService.ListDocuments(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if docs == nil {
		docs = []models.Document{}
	}
	writeJSON(w, http.StatusOK, docs)
}

// GET /documents/{id}
func (c *DocumentController) GetDocument(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	doc, err := c.docService.GetDocument(r.Context(), id)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, doc)
}

// GET /documents/{id}/versions
func (c *DocumentController) GetVersions(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	versions, err := c.docService.GetVersions(r.Context(), id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if versions == nil {
		versions = []models.DocumentVersion{}
	}
	writeJSON(w, http.StatusOK, versions)
}

// GET /documents/{id}/versions/{version}/download
// Returns a presigned S3 URL (used by the frontend viewer and download)
func (c *DocumentController) DownloadVersion(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id := vars["id"]
	vNum, err := strconv.Atoi(vars["version"])
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid version number")
		return
	}

	url, err := c.docService.GetDownloadURL(r.Context(), id, vNum)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"url": url})
}

// GET /documents/{id}/versions/{version}/proxy
// Streams the file directly through the backend with Content-Disposition: attachment
// Use this when you need a true forced download (bypasses S3 CORS for browsers)
func (c *DocumentController) ProxyDownload(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id := vars["id"]
	vNum, err := strconv.Atoi(vars["version"])
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid version number")
		return
	}

	version, body, fileName, err := c.docService.StreamVersion(r.Context(), id, vNum)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	defer body.Close()
	_ = version

	ext := filepath.Ext(fileName)
	contentType := extToMIME(ext)

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, fileName))
	w.Header().Set("Cache-Control", "no-cache")
	io.Copy(w, body)
}

func extToMIME(ext string) string {
	m := map[string]string{
		".pdf":  "application/pdf",
		".png":  "image/png",
		".jpg":  "image/jpeg",
		".jpeg": "image/jpeg",
		".gif":  "image/gif",
		".webp": "image/webp",
		".svg":  "image/svg+xml",
		".txt":  "text/plain",
		".md":   "text/markdown",
		".csv":  "text/csv",
		".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	}
	if ct, ok := m[ext]; ok {
		return ct
	}
	return "application/octet-stream"
}

// GET /documents/{id}/versions/{version}/view
// Returns a presigned URL with Content-Disposition: inline — browser renders the file.
func (c *DocumentController) ViewVersion(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id := vars["id"]
	vNum, err := strconv.Atoi(vars["version"])
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid version number")
		return
	}
	url, err := c.docService.GetViewURL(r.Context(), id, vNum)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"url": url})
}

// GET /documents/{id}/versions/{version}/dl
// Returns a presigned URL with Content-Disposition: attachment — forces Save dialog.
func (c *DocumentController) FileDownloadVersion(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id := vars["id"]
	vNum, err := strconv.Atoi(vars["version"])
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid version number")
		return
	}
	url, err := c.docService.GetFileDownloadURL(r.Context(), id, vNum)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"url": url})
}
