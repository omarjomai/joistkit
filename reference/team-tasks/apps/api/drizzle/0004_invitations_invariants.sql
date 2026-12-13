-- Module invitations: what defineEntity cannot declare (spec 006 research R7), written by hand into
-- a migration made with `drizzle-kit generate --custom`.
--   (a) an invitation's organization exists: a deferred constraint trigger, checked at commit
--       (organization_id is a text column the primitives add, so no foreign key can name it);
--   (b) the `pending` mirror column follows the status, so the one-pending-invitation unique
--       constraint over (organization_id, email, pending) cannot be dodged.
-- A violation is SQLSTATE 23514 and means a bug: the operations keep both.
CREATE FUNCTION invitations_invitation_organization_exists() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM organizations_organization o WHERE o.id::text = NEW.organization_id) THEN
    RAISE EXCEPTION 'invitation %: organization % does not exist', NEW.id, NEW.organization_id USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER invitations_invitation_organization_exists
  AFTER INSERT OR UPDATE OF organization_id ON invitations_invitation
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION invitations_invitation_organization_exists();
--> statement-breakpoint
ALTER TABLE invitations_invitation ADD CONSTRAINT invitations_invitation_pending_follows_status
  CHECK ((status = 'pending' AND pending IS TRUE) OR (status <> 'pending' AND pending IS NULL));
