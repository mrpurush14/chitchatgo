# Security Specification & Threat Model (Velo Messaging)

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/users_private/{userId}` and are readable/writable only by `request.auth.uid == userId`. `/users_public/{userId}` stores only non-PII display data (`displayName`, `handle`, `photoURL`, `bio`).
2. **Chat Membership Master Gate**: Messages under `/chats/{chatId}/messages/{messageId}` can only be read, created, updated, or deleted by verified users whose UID is in the parent `/chats/{chatId}` document's `participantIds` list (bounded 1..2).
3. **Ephemeral Snap State Lock**: A message with `snapState == 'opened'` is terminally locked and cannot revert to `'unopened'`.
4. **24-Hour Story Temporal Lock**: Stories must have `expiresAt > request.time` and `expiresAt <= request.time + 25h` at creation; expired stories (`expiresAt <= request.time`) are unreadable via security rules.
5. **Server Timestamp Integrity**: All `createdAt`, `updatedAt`, and `viewedAt` fields must equal `request.time`, and `createdAt` is immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Chat Message**: Creating `/chats/c1/messages/m1` with `senderId: "victim_uid"` while authenticated as `"attacker_uid"`. -> Expected: `PERMISSION_DENIED`.
2. **PII Cross-User Read**: Calling `get(/users_private/victim_uid)` while authenticated as `"attacker_uid"`. -> Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Public Profile**: Updating `/users_public/attacker_uid` with `{ isAdmin: true, role: "moderator" }`. -> Expected: `PERMISSION_DENIED`.
4. **Non-Member Message Read**: Reading `/chats/victim_chat/messages/m1` when `"attacker_uid"` is not in `participantIds`. -> Expected: `PERMISSION_DENIED`.
5. **Unverified Email Bypass**: Attempting write operations with `request.auth.token.email_verified == false`. -> Expected: `PERMISSION_DENIED`.
6. **ID Poisoning (1.5KB Document ID)**: Creating `/chats/{1500_char_id}` or `/stories/{invalid$id}`. -> Expected: `PERMISSION_DENIED`.
7. **Story Expiry Forgery (Forever Story)**: Creating `/stories/s1` with `expiresAt` set 365 days in the future. -> Expected: `PERMISSION_DENIED`.
8. **Ephemeral Snap Replay Attack**: Updating a message from `snapState: "opened"` back to `snapState: "unopened"`. -> Expected: `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a message with `createdAt` backdated by 10 days instead of `serverTimestamp()` (`request.time`). -> Expected: `PERMISSION_DENIED`.
10. **Unbounded Array / Resource Exhaustion**: Writing `participantIds` with 50 UIDs or `quickReplies` with 100 strings. -> Expected: `PERMISSION_DENIED`.
11. **Blanket List Query Scraping**: Listing `/chats` or `/stories` without matching `participantIds` or active `visibility == 'friends' && expiresAt > request.time`. -> Expected: `PERMISSION_DENIED`.
12. **Orphaned Story View**: Creating `/stories/nonexistent_story/views/attacker_uid` when the parent story does not exist. -> Expected: `PERMISSION_DENIED`.
