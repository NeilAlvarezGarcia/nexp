CREATE TABLE "user_data" (
	"user_id" uuid PRIMARY KEY,
	"data" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_data" ENABLE ROW LEVEL SECURITY;