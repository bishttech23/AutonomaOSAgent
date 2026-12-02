# AutonomaOS Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Tenant Isolation (Master Gate)**: Every subcollection document under `/workspaces/{workspaceId}/*` MUST verify parent workspace existence and `ownerId == request.auth.uid` on single-document reads/writes, and `resource.data.ownerId == request.auth.uid` on `list` queries without `get()` lookups.
2. **PII Isolation**: `/users/{userId}` contains private email and profile metadata and is strictly readable and writable only by the owner (`request.auth.uid == userId`) or a verified admin.
3. **Anti-Update-Gap**: Every `create` and `update` invokes its dedicated `isValid[Entity](incoming())` helper enforcing exact keys (`hasAll` + `hasOnly`), field types, enums, and `.size()` limits.
4. **Immutable Ownership & Timestamps**: `ownerId`, `id`, and `createdAt` can never change on update.
5. **Terminal State Locking**: Once an `ApprovalItem` reaches `status == 'approved'` or `status == 'rejected'`, non-admin updates are strictly rejected.
6. **Append-Only Audit Trail**: `/workspaces/{workspaceId}/auditLogs/{logId}` allows `create` only; `update` and `delete` are universally denied (`if false`).
7. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
8. **Path Variable Hardening**: Every document ID path variable is validated with `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` and length `<= 128`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Read/Write**: `request.auth == null` attempting `get` on `/workspaces/ws1`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a `crmEntity`.
3. **Cross-Tenant List Scraping**: User B querying `/workspaces/userA/crmEntities` (`resource.data.ownerId != request.auth.uid`).
4. **Identity Spoofing on Create**: User B creating a `CommercialDoc` with `ownerId: "userA"`.
5. **Shadow / Ghost Field Injection**: Creating a `CrmEntity` with an undeclared field `isSuperAdmin: true`.
6. **Self-Assigned Privilege Escalation**: User updating `/users/{uid}` to change `role` from `"operator"` to `"admin"`.
7. **Path ID Poisoning**: Creating a document with a 200-char ID or special characters `../admin`.
8. **Value / Size Poisoning (Denial of Wallet)**: Updating `CrmEntity.notes` with a 5,000-character string (`> 2000`).
9. **Immutable Field Tampering**: Updating a `CommercialDoc` to change `createdAt` or `ownerId`.
10. **Terminal State Bypass**: Re-opening an already `approved` `ApprovalItem` back to `pending` as a non-admin.
11. **Audit Log Tampering / Deletion**: Calling `update` or `delete` on `/workspaces/{ws}/auditLogs/{logId}`.
12. **PII Blanket Read**: User B calling `get` on `/users/userA`.
