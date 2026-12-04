ALTER TABLE "payments" DROP CONSTRAINT "payments_wrap_id_wraps_id_fk";
--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "wrap_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "subscribed_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_wrap_id_wraps_id_fk" FOREIGN KEY ("wrap_id") REFERENCES "public"."wraps"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wraps" DROP COLUMN "is_paid";--> statement-breakpoint
ALTER TABLE "wraps" DROP COLUMN "plan";