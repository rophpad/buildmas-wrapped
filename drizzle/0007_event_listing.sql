CREATE TABLE "business_passes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"payment_id" uuid,
	"source" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"end_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "business_passes_payment_id_unique" UNIQUE("payment_id")
);
--> statement-breakpoint
ALTER TABLE "links" ADD COLUMN "listed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "business_passes" ADD CONSTRAINT "business_passes_user_id_business_accounts_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."business_accounts"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_passes" ADD CONSTRAINT "business_passes_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "business_passes_user_idx" ON "business_passes" USING btree ("user_id");--> statement-breakpoint
-- Passes bought before the ledger: one stretch each, ending where the pass ends, so plan_until stays the same.
INSERT INTO "business_passes" ("user_id", "source", "starts_at", "ends_at") SELECT "user_id", 'before-ledger', least(now(), "plan_until"), "plan_until" FROM "business_accounts" WHERE "plan_until" IS NOT NULL;
