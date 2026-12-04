ALTER TABLE "payments" ADD COLUMN "format" text;--> statement-breakpoint
ALTER TABLE "wraps" ADD COLUMN "unlocked" jsonb DEFAULT '[]'::jsonb NOT NULL;