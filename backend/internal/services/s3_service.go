package services

import (
	"context"
	"fmt"
	"io"
	"log"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

type S3Service struct {
	client *s3.Client
	bucket string
}

func NewS3Service(bucket, region string) *S3Service {
	cfg, err := awsconfig.LoadDefaultConfig(context.Background(),
		awsconfig.WithRegion(region),
	)
	if err != nil {
		log.Fatalf("Failed to load AWS config: %v", err)
	}
	return &S3Service{
		client: s3.NewFromConfig(cfg),
		bucket: bucket,
	}
}

func (s *S3Service) Upload(ctx context.Context, key string, body io.Reader, contentType string) error {
	_, err := s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(s.bucket),
		Key:         aws.String(key),
		Body:        body,
		ContentType: aws.String(contentType),
	})
	return err
}

// presign is the shared helper — disposition controls inline vs attachment behaviour.
func (s *S3Service) presign(ctx context.Context, key string, disposition string) (string, error) {
	presignClient := s3.NewPresignClient(s.client)
	req, err := presignClient.PresignGetObject(ctx, &s3.GetObjectInput{
		Bucket:                     aws.String(s.bucket),
		Key:                        aws.String(key),
		ResponseContentDisposition: aws.String(disposition),
	}, s3.WithPresignExpires(15*time.Minute))
	if err != nil {
		return "", fmt.Errorf("failed to presign: %w", err)
	}
	return req.URL, nil
}

// GetPresignedURL returns an inline URL (used by the viewer modal).
func (s *S3Service) GetPresignedURL(ctx context.Context, key string) (string, error) {
	return s.presign(ctx, key, "inline")
}

// GetPresignedDownloadURL returns an attachment URL (triggers browser Save dialog).
func (s *S3Service) GetPresignedDownloadURL(ctx context.Context, key string, filename string) (string, error) {
	return s.presign(ctx, key, fmt.Sprintf(`attachment; filename="%s"`, filename))
}

func (s *S3Service) Download(ctx context.Context, key string) (io.ReadCloser, error) {
	result, err := s.client.GetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return nil, err
	}
	return result.Body, nil
}

func (s *S3Service) BuildKey(docName string, version int, filename string) string {
	return fmt.Sprintf("documents/%s/v%d/%s", docName, version, filename)
}
