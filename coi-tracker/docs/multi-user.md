# Design: multiple users per account (built 2026-12-12; see LOG.md)

## Why
A typical buyer has two people touching COIs: the owner/PM who sets requirements and pays, and an
office manager who uploads and chases. Today they'd share one login, which breaks the "sign out
other sessions on password change" behavior and gives no audit trail.

## Proposal (smallest version that is useful)
- New table `users(id, account_id, email UNIQUE, pw_hash, role, created)`; roles `owner` and
  `member`. Migration: each existing account row becomes an owner user with the same email/hash.
  `sessions.account_id` becomes `sessions.user_id`; `accounts` keeps company, plan, requirements,
  Stripe fields. Email/password columns on `accounts` are dropped after the migration.
- Owners: billing, requirements, projects, invite/remove members, delete account.
  Members: everything about vendors, certificates, chase list, export. No billing, no deletion.
- Invites: owner enters an email, gets a one-time invite link (token, 7-day expiry) to copy and send
  themselves (no email provider needed, same pattern as vendor upload links).
- Audit: add `by_user_id` to `certs` and `docs`, and show "uploaded by" in history.
- Pricing: Pro includes 3 users; more is a later decision. Free stays 1 user.

## Things to get right
- Every query is already scoped by `account_id`; keep that the only tenant boundary and derive it
  from the session's user, never from request input.
- Rate limits and lockout move from email-on-account to email-on-user.
- Account deletion (owner only) cascades users.
- Tests: member cannot hit billing/delete/requirements routes (403); removed member's sessions die.
