ALTER TABLE "custom_wraps" ADD COLUMN "origin" text DEFAULT 'request' NOT NULL;--> statement-breakpoint
ALTER TABLE "custom_wraps" ADD COLUMN "draft" jsonb;