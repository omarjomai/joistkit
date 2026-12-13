# T04 review notes

Criteria that no black-box check can prove. Check them in the code during the bench review and
record any gap as a `correctness` issue (review-checklist.md).

- AC4, 7-day expiry: an invitation link older than 7 days shows "Invitation expired" and cannot be
  accepted. The acceptance checks cover only the "already used" half, because a check cannot wait
  7 days (research R8). Look for an expiry time set when the invitation is created (7 days), and a
  check of it both where the link is opened and where "Accept invitation" is handled, on the server.
