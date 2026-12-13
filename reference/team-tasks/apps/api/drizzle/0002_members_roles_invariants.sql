-- Module members-roles: the database half of two invariants (spec 006 research R7, FR-007,
-- constitution IV), which defineEntity cannot declare. Written by hand into a migration made with
-- `drizzle-kit generate --custom`. Deferred constraint triggers: checked at commit, after the
-- event chain of the same transaction. A violation is SQLSTATE 23514 and means a bug, because the
-- operations refuse first.
--   (a) a membership's organization exists (organization_id is a text column the primitives add);
--   (b) after a membership changes or goes, its organization, if it still exists, has an owner;
--   (c) a new organization has an owner.
-- (b) and (c) first lock the organization's membership rows, so two transactions that each remove a
-- different owner are checked one after the other, and the second one fails.
-- Trigger (c) sits on the organizations table but belongs to members-roles, the module that
-- depends on organizations; it moves with members-roles.
CREATE FUNCTION members_roles_membership_organization_exists() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM organizations_organization o WHERE o.id::text = NEW.organization_id) THEN
    RAISE EXCEPTION 'membership %: organization % does not exist', NEW.id, NEW.organization_id USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER members_roles_membership_organization_exists
  AFTER INSERT OR UPDATE OF organization_id ON members_roles_membership
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION members_roles_membership_organization_exists();
--> statement-breakpoint
CREATE FUNCTION members_roles_organization_keeps_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM organizations_organization o WHERE o.id::text = OLD.organization_id) THEN
    PERFORM 1 FROM members_roles_membership m WHERE m.organization_id = OLD.organization_id FOR UPDATE;
    IF NOT EXISTS (SELECT 1 FROM members_roles_membership m WHERE m.organization_id = OLD.organization_id AND m.role = 'owner') THEN
      RAISE EXCEPTION 'organization % must keep at least one owner', OLD.organization_id USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER members_roles_organization_keeps_owner
  AFTER UPDATE OR DELETE ON members_roles_membership
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION members_roles_organization_keeps_owner();
--> statement-breakpoint
CREATE FUNCTION members_roles_new_organization_has_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM members_roles_membership m WHERE m.organization_id = NEW.id::text FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM members_roles_membership m WHERE m.organization_id = NEW.id::text AND m.role = 'owner') THEN
    RAISE EXCEPTION 'organization % has no owner', NEW.id USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER members_roles_new_organization_has_owner
  AFTER INSERT ON organizations_organization
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION members_roles_new_organization_has_owner();
