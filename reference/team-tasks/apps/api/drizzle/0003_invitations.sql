CREATE TABLE "invitations_invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"email" text NOT NULL,
	"role" text NOT NULL,
	"status" text NOT NULL,
	"pending" boolean,
	"token_hash" text,
	"expires_at" timestamp with time zone NOT NULL,
	"invited_by" uuid NOT NULL,
	"accepted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitations_invitation_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "invitations_invitation_organization_id_email_pending_unique" UNIQUE("organization_id","email","pending")
);
--> statement-breakpoint
ALTER TABLE "invitations_invitation" ADD CONSTRAINT "invitations_invitation_invited_by_auth_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitations_invitation" ADD CONSTRAINT "invitations_invitation_accepted_by_auth_user_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "invitations_invitation_organization_id_idx" ON "invitations_invitation" USING btree ("organization_id");