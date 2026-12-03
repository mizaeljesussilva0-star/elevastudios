import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRetryDelayMs,
  isFirestoreUnavailableError,
  isPermissionDeniedError,
  shouldRunConnectionCheck,
} from './firebaseHelpers';

test('isFirestoreUnavailableError detects unavailable and offline errors', () => {
  assert.equal(
    isFirestoreUnavailableError({
      code: 'unavailable',
      message: 'The operation could not be completed',
    }),
    true
  );
  assert.equal(
    isFirestoreUnavailableError(
      new Error('Failed to get document because the client is offline.')
    ),
    true
  );
  assert.equal(
    isFirestoreUnavailableError(
      new Error('Could not reach Cloud Firestore backend. Connection failed 1 times.')
    ),
    true
  );
  assert.equal(
    isFirestoreUnavailableError(new Error('Missing or insufficient permissions.')),
    false
  );
});

test('isPermissionDeniedError distinguishes permission errors from offline errors', () => {
  assert.equal(
    isPermissionDeniedError({
      code: 'permission-denied',
      message: 'Missing or insufficient permissions.',
    }),
    true
  );
  assert.equal(
    isPermissionDeniedError(new Error('FirebaseError: [code=unavailable]')),
    false
  );
});

test('shouldRunConnectionCheck skips only when browser reports explicitly offline', () => {
  assert.equal(shouldRunConnectionCheck(true), true);
  assert.equal(shouldRunConnectionCheck(undefined), true);
  assert.equal(shouldRunConnectionCheck(false), false);
});

test('buildRetryDelayMs scales exponentially and caps at 15000ms', () => {
  assert.equal(buildRetryDelayMs(0), 1500);
  assert.equal(buildRetryDelayMs(1), 3000);
  assert.equal(buildRetryDelayMs(2), 6000);
  assert.equal(buildRetryDelayMs(3), 12000);
  assert.equal(buildRetryDelayMs(4), 15000);
});
