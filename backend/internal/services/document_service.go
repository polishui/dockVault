package services

import (
	"context"
	"database/sql"
	"fmt"
	"io"
	"mime/multipart"
	"strings"
	"time"

	"dms-backend/internal/models"

	"github.com/google/uuid"
)

type DocumentService struct {
	db        *sql.DB
	s3Service *S3Service
}

func NewDocumentService(db *sql.DB, s3 *S3Service) *DocumentService {
	return &DocumentService{db: db, s3Service: s3}
}

func (s *DocumentService) UploadDocument(ctx context.Context, file multipart.File, header *multipart.FileHeader) (*models.DocumentVersion, error) {
	fileName := header.Filename
	contentType := header.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	// Find or create document
	doc, err := s.findOrCreateDocument(ctx, fileName)
	if err != nil {
		return nil, fmt.Errorf("document lookup failed: %w", err)
	}

	// Determine next version number
	nextVersion, err := s.nextVersionNumber(ctx, doc.ID)
	if err != nil {
		return nil, fmt.Errorf("version lookup failed: %w", err)
	}

	// Build S3 key
	s3Key := s.s3Service.BuildKey(doc.ID, nextVersion, fileName)

	// Upload to S3
	if err := s.s3Service.Upload(ctx, s3Key, file, contentType); err != nil {
		return nil, fmt.Errorf("s3 upload failed: %w", err)
	}

	// Save version metadata
	version := &models.DocumentVersion{
		ID:            uuid.NewString(),
		DocumentID:    doc.ID,
		VersionNumber: nextVersion,
		S3Key:         s3Key,
		UploadedAt:    time.Now(),
	}

	_, err = s.db.ExecContext(ctx,
		`INSERT INTO document_versions (id, document_id, version_number, s3_key, uploaded_at) VALUES ($1,$2,$3,$4,$5)`,
		version.ID, version.DocumentID, version.VersionNumber, version.S3Key, version.UploadedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("version insert failed: %w", err)
	}

	return version, nil
}

func (s *DocumentService) findOrCreateDocument(ctx context.Context, name string) (*models.Document, error) {
	var doc models.Document
	err := s.db.QueryRowContext(ctx, `SELECT id, name, created_at FROM documents WHERE name=$1`, name).
		Scan(&doc.ID, &doc.Name, &doc.CreatedAt)
	if err == nil {
		return &doc, nil
	}
	if err != sql.ErrNoRows {
		return nil, err
	}
	// Create new
	doc = models.Document{
		ID:        uuid.NewString(),
		Name:      name,
		CreatedAt: time.Now(),
	}
	_, err = s.db.ExecContext(ctx,
		`INSERT INTO documents (id, name, created_at) VALUES ($1,$2,$3)`,
		doc.ID, doc.Name, doc.CreatedAt,
	)
	return &doc, err
}

func (s *DocumentService) nextVersionNumber(ctx context.Context, docID string) (int, error) {
	var max sql.NullInt64
	err := s.db.QueryRowContext(ctx,
		`SELECT MAX(version_number) FROM document_versions WHERE document_id=$1`, docID,
	).Scan(&max)
	if err != nil {
		return 0, err
	}
	if !max.Valid {
		return 1, nil
	}
	return int(max.Int64) + 1, nil
}

func (s *DocumentService) ListDocuments(ctx context.Context) ([]models.Document, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, name, created_at FROM documents ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var docs []models.Document
	for rows.Next() {
		var d models.Document
		if err := rows.Scan(&d.ID, &d.Name, &d.CreatedAt); err != nil {
			return nil, err
		}
		docs = append(docs, d)
	}
	return docs, nil
}

func (s *DocumentService) GetDocument(ctx context.Context, id string) (*models.DocumentWithVersions, error) {
	var doc models.Document
	err := s.db.QueryRowContext(ctx, `SELECT id, name, created_at FROM documents WHERE id=$1`, id).
		Scan(&doc.ID, &doc.Name, &doc.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("document not found")
	}
	if err != nil {
		return nil, err
	}

	versions, err := s.GetVersions(ctx, id)
	if err != nil {
		return nil, err
	}

	return &models.DocumentWithVersions{Document: doc, Versions: versions}, nil
}

func (s *DocumentService) GetVersions(ctx context.Context, docID string) ([]models.DocumentVersion, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, document_id, version_number, s3_key, uploaded_at FROM document_versions WHERE document_id=$1 ORDER BY version_number ASC`,
		docID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var versions []models.DocumentVersion
	for rows.Next() {
		var v models.DocumentVersion
		if err := rows.Scan(&v.ID, &v.DocumentID, &v.VersionNumber, &v.S3Key, &v.UploadedAt); err != nil {
			return nil, err
		}
		versions = append(versions, v)
	}
	return versions, nil
}

func (s *DocumentService) GetVersionByNumber(ctx context.Context, docID string, versionNum int) (*models.DocumentVersion, error) {
	var v models.DocumentVersion
	err := s.db.QueryRowContext(ctx,
		`SELECT id, document_id, version_number, s3_key, uploaded_at FROM document_versions WHERE document_id=$1 AND version_number=$2`,
		docID, versionNum,
	).Scan(&v.ID, &v.DocumentID, &v.VersionNumber, &v.S3Key, &v.UploadedAt)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("version not found")
	}
	return &v, err
}

func (s *DocumentService) GetDownloadURL(ctx context.Context, docID string, versionNum int) (string, error) {
	version, err := s.GetVersionByNumber(ctx, docID, versionNum)
	if err != nil {
		return "", err
	}
	return s.s3Service.GetPresignedURL(ctx, version.S3Key)
}

// StreamVersion returns the S3 object body for direct proxy streaming.
// Caller must close the returned io.ReadCloser.
func (s *DocumentService) StreamVersion(ctx context.Context, docID string, versionNum int) (*models.DocumentVersion, io.ReadCloser, string, error) {
	version, err := s.GetVersionByNumber(ctx, docID, versionNum)
	if err != nil {
		return nil, nil, "", err
	}

	// Extract filename from S3 key (last segment)
	parts := strings.Split(version.S3Key, "/")
	fileName := parts[len(parts)-1]

	body, err := s.s3Service.Download(ctx, version.S3Key)
	if err != nil {
		return nil, nil, "", fmt.Errorf("s3 download failed: %w", err)
	}

	return version, body, fileName, nil
}

// GetViewURL returns a presigned URL with Content-Disposition: inline — for the browser viewer.
func (s *DocumentService) GetViewURL(ctx context.Context, docID string, versionNum int) (string, error) {
	version, err := s.GetVersionByNumber(ctx, docID, versionNum)
	if err != nil {
		return "", err
	}
	return s.s3Service.GetPresignedURL(ctx, version.S3Key) // already inline
}

// GetFileDownloadURL returns a presigned URL with Content-Disposition: attachment — forces Save dialog.
func (s *DocumentService) GetFileDownloadURL(ctx context.Context, docID string, versionNum int) (string, error) {
	version, err := s.GetVersionByNumber(ctx, docID, versionNum)
	if err != nil {
		return "", err
	}
	parts := strings.Split(version.S3Key, "/")
	filename := parts[len(parts)-1]
	return s.s3Service.GetPresignedDownloadURL(ctx, version.S3Key, filename)
}
