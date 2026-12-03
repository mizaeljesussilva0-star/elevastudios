# Firestore Security Specification — Eleva

## Data Invariants
1. Every document under `/users/{userId}` (including `notebooks` and `messages`) is strictly private to the authenticated, email-verified Google user whose `request.auth.uid == userId`.
2. `UserProfile.uid` and `StudyNotebook.ownerId` and `StudyMessageDoc.ownerId` must always match `request.auth.uid` and remain immutable after creation.
3. All `createdAt` timestamps must equal `request.time` on creation and stay immutable on updates; all `updatedAt` timestamps must equal `request.time`.
4. All document IDs (`userId`, `notebookId`, `messageId`) must pass `isValidId` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
5. All strings, arrays, and maps are strictly bounded in size (including `flashcards <= 10`, `flashcardRatings <= 20`, and `focusMinutes` bounded `0..100000`), and every write must pass `hasAll` + `hasOnly` allowlisting (zero shadow/ghost fields allowed).

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`.
2. Unverified email token (`email_verified: false`) writing `/users/uid1`.
3. Cross-user read: `uid2` reading `/users/uid1`.
4. Cross-user list: `uid2` listing `/users/uid1/notebooks`.
5. Identity spoofing on create: `uid1` creating `/users/uid1/notebooks/nb1` with `ownerId: "uid2"`.
6. Ghost/shadow field injection: `uid1` creating `/users/uid1` with `isAdmin: true`.
7. Oversized ID poisoning: `uid1` writing `/users/uid1/notebooks/${'a'.repeat(500)}`.
8. Type poisoning on update: `uid1` updating `genderStyle` to `"invalid_style"`.
9. Client timestamp tampering: `uid1` creating a notebook with `createdAt: "2020-01-01"`.
10. Immutable field tampering on update: `uid1` changing `createdAt` or `ownerId` on `/users/uid1/notebooks/nb1`.
11. Unbounded array abuse: `uid1` writing `watchedVideoIds` with > 50 elements.
12. Oversized content payload: `uid1` writing a message `content` exceeding 60,000 characters.
