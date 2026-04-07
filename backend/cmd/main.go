package main

import (
	"log"
	"net/http"

	"dms-backend/config"
	"dms-backend/internal/controllers"
	"dms-backend/internal/middleware"
	"dms-backend/internal/services"

	"github.com/gorilla/mux"
	"github.com/rs/cors"
)

func main() {
	cfg := config.Load()
	db := cfg.NewDB()
	defer db.Close()

	s3Svc := services.NewS3Service(cfg.S3Bucket, cfg.AWSRegion)
	docSvc := services.NewDocumentService(db, s3Svc)
	authSvc := services.NewAuthService(db, cfg.JWTSecret)

	docCtrl := controllers.NewDocumentController(docSvc)
	authCtrl := controllers.NewAuthController(authSvc)

	r := mux.NewRouter()

	// Public routes
	r.HandleFunc("/auth/login", authCtrl.Login).Methods("POST")

	// Protected routes
	api := r.PathPrefix("").Subrouter()
	api.Use(middleware.Auth)
	api.HandleFunc("/upload", docCtrl.Upload).Methods("POST")
	api.HandleFunc("/documents", docCtrl.ListDocuments).Methods("GET")
	api.HandleFunc("/documents/{id}", docCtrl.GetDocument).Methods("GET")
	api.HandleFunc("/documents/{id}/versions", docCtrl.GetVersions).Methods("GET")
	api.HandleFunc("/documents/{id}/versions/{version}/download", docCtrl.DownloadVersion).Methods("GET")
	api.HandleFunc("/documents/{id}/versions/{version}/proxy", docCtrl.ProxyDownload).Methods("GET")
	api.HandleFunc("/documents/{id}/versions/{version}/view", docCtrl.ViewVersion).Methods("GET")
	api.HandleFunc("/documents/{id}/versions/{version}/dl", docCtrl.FileDownloadVersion).Methods("GET")

	c := cors.New(cors.Options{
		AllowedOrigins:   []string{"http://localhost:3000"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Authorization", "Content-Type"},
		ExposedHeaders:   []string{"Content-Disposition", "Content-Type"},
		AllowCredentials: true,
	})

	handler := c.Handler(r)
	log.Printf("Server starting on :%s", cfg.Port)
	log.Fatal(http.ListenAndServe(":"+cfg.Port, handler))
}
