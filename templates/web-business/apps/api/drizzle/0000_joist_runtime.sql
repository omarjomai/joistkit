CREATE TABLE "joist_audit_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operation" text NOT NULL,
	"user_id" text,
	"organization_id" text,
	"subject_id" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"input" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "joist_audit_entries_organization_id_idx" ON "joist_audit_entries" USING btree ("organization_id");
--> statement-breakpoint
CREATE TABLE "joist_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job" text NOT NULL,
	"payload" jsonb NOT NULL,
	"actor" jsonb,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 3 NOT NULL,
	"run_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "joist_jobs_status_check" CHECK ("status" IN ('queued', 'running', 'done', 'failed'))
);
--> statement-breakpoint
CREATE INDEX "joist_jobs_status_run_at_idx" ON "joist_jobs" USING btree ("status","run_at");
