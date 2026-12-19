# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Admin Authority**: Only verified admin (`request.auth != null && request.auth.token.email_verified == true && (request.auth.token.email == 'ynnzstore@gmail.com' || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`) can write to `/portfolio_meta`, `/portfolio_config`, `/experiences`, `/tech_stack`, `/projects`, `/certificates`, or read/update/delete `/contact_messages`.
2. **PII Isolation**: Visitor emails and messages in `/contact_messages` are write-only (`create`) for unauthenticated visitors and strictly admin-only (`get`, `list`, `update`, `delete`) for reads and mutations. Public users can never list or read contact messages.
3. **Immutable Creation Timestamps**: `createdAt` is stamped via `request.time` at creation and cannot be altered during updates (`incoming().createdAt == existing().createdAt`). `updatedAt` must equal `request.time`.
4. **No Shadow Fields**: Every collection enforces strict `keys().hasAll(...) && keys().hasOnly(...)` on `create` and `affectedKeys().hasOnly(...)` on `update`.
5. **Bounded Payload & Path IDs**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and all strings/lists enforce explicit `maxLength`/`.size()` limits.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Portfolio Mutation**: Anonymous user tries `setDoc(/portfolio_meta/main, { ... })` -> Denied (`isAdmin()` false).
2. **Unverified Admin Email Spoof**: User with `email: 'ynnzstore@gmail.com'` and `email_verified: false` tries to create a project -> Denied (`email_verified == true` required).
3. **Shadow Ghost Field Injection on Project**: Admin sends `{ ...validProject, isAdmin: true }` -> Denied (`keys().hasOnly(...)` rejects unknown keys).
4. **Path ID Poisoning**: Request writes to `/projects/${'x'.repeat(200)}` or `/projects/bad$id` -> Denied (`isValidId()` fails).
5. **Contact Message Initial Read Flag Tamper**: Visitor creates `/contact_messages/msg1` with `read: true` -> Denied (`incoming().read == false` required).
6. **Contact Message Timestamp Backdating**: Visitor creates `/contact_messages/msg1` with client timestamp instead of `request.time` -> Denied (`incoming().createdAt == request.time`).
7. **Contact Message Scraping (PII Leak)**: Signed-in non-admin visitor calls `getDocs(/contact_messages)` -> Denied (`allow list: if isAdmin()`).
8. **Self-Promotion to Admin**: Non-admin user tries `setDoc(/admins/selfUid, { uid: selfUid, email: 'attacker@x.com', role: 'admin' })` -> Denied (`isAdmin()` required).
9. **Immutable Timestamp Tampering**: Admin updates a project and tries to overwrite `createdAt` -> Denied (`incoming().createdAt == existing().createdAt`).
10. **Oversized String Exhaustion (DoW)**: Unauthenticated visitor sends 50,000-character message to `/contact_messages/msg2` -> Denied (`message.size() <= 4000`).
11. **Non-Admin Update on Contact Message**: Non-admin authenticated user tries updating `/contact_messages/msg1` `{ read: true }` -> Denied (`isAdmin()` required).
12. **Hidden Private Document Scrape**: Unauthenticated visitor tries `getDoc(/portfolio_config/admin)` -> Denied (`isAdmin()` required).
