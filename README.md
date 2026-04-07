# DocVault — Document Management System

A full-stack DMS with versioning, built with Go (backend) + React (frontend) + AWS S3 + PostgreSQL.

---

## Prerequisites

- Go 1.21+
- Node.js 18+
- PostgreSQL (database: `dms`, already set up)
- AWS CLI configured (`aws configure` — you've done this)
- S3 bucket: `docmansys`

---

## Quick Start

### 1. Backend

```bash
cd backend

# Install dependencies
go mod tidy

# Configure environment (edit .env as needed)
# Default assumes: DB_USER=postgres, DB_PASSWORD=, DB_NAME=dms
# S3_BUCKET=docmansys, AWS_REGION=us-east-1

# Load env and run
export $(cat .env | xargs) && go run cmd/main.go
```

Backend starts on **http://localhost:8080**

### 2. Frontend

```bash
cd frontend
npm install
npm start
```

Frontend starts on **http://localhost:3000**

---

## Login

Default credentials (from your DB insert):
- **Username:** `admin`
- **Password:** `admin`

---

## Environment Variables (backend/.env)

| Variable      | Default       | Description                    |
|---------------|---------------|--------------------------------|
| `DB_HOST`     | `localhost`   | PostgreSQL host                |
| `DB_PORT`     | `5432`        | PostgreSQL port                |
| `DB_USER`     | `postgres`    | PostgreSQL user                |
| `DB_PASSWORD` | *(empty)*     | PostgreSQL password            |
| `DB_NAME`     | `dms`         | PostgreSQL database name       |
| `S3_BUCKET`   | `docmansys`   | Your S3 bucket name            |
| `AWS_REGION`  | `us-east-1`   | AWS region                     |
| `PORT`        | `8080`        | Backend port                   |
| `JWT_SECRET`  | *(set it)*    | Secret for token generation    |

---

## API Endpoints

| Method | Path                                           | Auth | Description                   |
|--------|------------------------------------------------|------|-------------------------------|
| POST   | `/auth/login`                                  | ❌   | Login → returns token         |
| POST   | `/upload`                                      | ✅   | Upload file (new or version)  |
| GET    | `/documents`                                   | ✅   | List all documents            |
| GET    | `/documents/{id}`                              | ✅   | Get doc + all versions        |
| GET    | `/documents/{id}/versions`                     | ✅   | List versions for a document  |
| GET    | `/documents/{id}/versions/{version}/download`  | ✅   | Get presigned S3 download URL |

---

## Project Structure

```
dms/
├── backend/
│   ├── cmd/
│   │   └── main.go              # Entry point, router setup
│   ├── config/
│   │   └── config.go            # Env config + DB connection
│   ├── internal/
│   │   ├── models/
│   │   │   └── models.go        # Document, DocumentVersion, User structs
│   │   ├── services/
│   │   │   ├── s3_service.go    # AWS S3 upload/download/presign
│   │   │   ├── document_service.go  # Business logic, versioning
│   │   │   └── auth_service.go  # Login logic
│   │   ├── controllers/
│   │   │   ├── document_controller.go  # HTTP handlers
│   │   │   └── auth_controller.go
│   │   └── middleware/
│   │       └── auth.go          # Token validation middleware
│   ├── .env                     # Environment variables
│   └── go.mod
│
└── frontend/
    ├── public/
    │   └── index.html
    └── src/
        ├── App.js               # Router + layout
        ├── index.js
        ├── index.css            # Global design system
        ├── context/
        │   └── AuthContext.js   # Login state
        ├── services/
        │   └── api.js           # Axios API client
        ├── components/
        │   └── Navbar.js
        └── pages/
            ├── LoginPage.js
            ├── DocumentsPage.js
            ├── DocumentDetailPage.js
            └── UploadPage.js
```

---

## How Versioning Works

1. User uploads `report.pdf` → stored as **v1** under S3 key `documents/{docID}/v1/report.pdf`
2. User uploads `report.pdf` again → system detects same filename → stored as **v2**
3. All versions are independently downloadable via presigned S3 URLs (valid 15 min)

---

## Troubleshooting

**DB connection fails:**
```bash
# Check your DB_PASSWORD in .env matches your postgres setup
psql -U postgres -d dms -c "SELECT 1"
```

**AWS credentials not found:**
```bash
aws sts get-caller-identity   # Should return your account info
```

**CORS error in browser:**
Make sure the backend is running on port 8080 and frontend on 3000.
