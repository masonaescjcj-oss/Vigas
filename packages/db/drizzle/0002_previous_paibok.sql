CREATE TABLE "vigas"."content_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"model_id" text,
	"reason" text NOT NULL,
	"comment" text,
	"prompt" text,
	"answer" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vigas"."content_reports" ADD CONSTRAINT "content_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "vigas"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_reports_created_idx" ON "vigas"."content_reports" USING btree ("created_at");