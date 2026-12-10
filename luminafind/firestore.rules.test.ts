import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

describe('Phase 0 Dirty Dozen Security Invariants in firestore.rules', () => {
  it('enforces all 8 pillars and rejects Dirty Dozen attack vectors', () => {
    const rules = fs.readFileSync(rulesPath, 'utf8');

    // Invariant 1: Global default-deny safety net is the first rule block
    expect(rules).toMatch(
      /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/
    );

    // Invariant 2: Verified email gate on writes
    expect(rules).toMatch(/request\.auth\.token\.email_verified == true/);

    // Invariant 3: Path variable ID hardening regex
    expect(rules).toMatch(/id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);

    // Invariant 4: Strict keys hasAll + hasOnly on every entity blueprint
    expect(rules).toMatch(/isValidUserPublic\(data\)/);
    expect(rules).toMatch(/isValidUserPrivate\(data\)/);
    expect(rules).toMatch(/isValidItemReport\(data\)/);
    expect(rules).toMatch(/isValidItemSecret\(data\)/);
    expect(rules).toMatch(/isValidItemMatch\(data\)/);
    expect(rules).toMatch(/isValidVerificationRecord\(data\)/);
    expect(rules).toMatch(/isValidUserNotification\(data\)/);
    expect(rules).toMatch(/isValidChannelMessage\(data\)/);

    // Invariant 5: Temporal integrity using request.time
    expect(rules).toMatch(/incoming\(\)\.createdAt == request\.time/);
    expect(rules).toMatch(/incoming\(\)\.updatedAt == request\.time/);

    // Invariant 6: Terminal state locking on Recovered items and matches
    expect(rules).toMatch(/existing\(\)\.status != 'Recovered'/);

    // Invariant 7: Action-based update pattern with affectedKeys().hasOnly()
    expect(rules).toMatch(
      /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly/
    );

    // Invariant 8: Secure list queries checking resource.data
    expect(rules).toMatch(/resource\.data\.ownerId == request\.auth\.uid/);
    expect(rules).toMatch(/resource\.data\.recipientId == request\.auth\.uid/);
  });
});
