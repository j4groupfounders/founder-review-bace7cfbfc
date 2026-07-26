import test from 'node:test';
import assert from 'node:assert/strict';

import {
  analyzeProspectMarket,
  createProspectingDraft,
  authorizeProspectingDraft,
} from './prospecting.mjs';

const prospect = {
  restaurantName: 'Cactus Cantina',
  location: 'Downtown Mesa, AZ',
  signupUrl: 'https://thejune4thgroup.com/restaurants/cactus-cantina',
};

const currentSignals = [
  {
    type: 'restaurant_public_information',
    sourceUrl: 'https://example.com/cactus-cantina',
    observedAt: '2026-07-25',
    fact: 'The restaurant publicly emphasizes patio dining and local events.',
  },
  {
    type: 'review_signal',
    sourceUrl: 'https://example.com/cactus-reviews',
    observedAt: '2026-07-25',
    fact: 'Recent public reviews repeatedly mention the patio and dinner service.',
  },
  {
    type: 'local_happening',
    sourceUrl: 'https://example.com/downtown-concert',
    observedAt: '2026-07-25',
    fact: 'A downtown concert is scheduled near the restaurant this Friday.',
  },
];

test('market analysis is mandatory and requires current restaurant plus local evidence', () => {
  assert.throws(
    () => analyzeProspectMarket(prospect, currentSignals.slice(0, 2), '2026-07-25'),
    /local or current market signal/,
  );
  assert.throws(
    () => createProspectingDraft(prospect, null),
    /current market analysis/,
  );
});

test('prospecting draft is concise, market-specific, and directs only to the signup page', () => {
  const analysis = analyzeProspectMarket(prospect, currentSignals, '2026-07-25');
  const draft = createProspectingDraft(prospect, analysis);
  const wordCount = draft.body.trim().split(/\s+/).length;

  assert.equal(analysis.status, 'ready_for_founder_review');
  assert.equal(analysis.sources.length, 3);
  assert.equal(draft.status, 'founder_review_required');
  assert.ok(wordCount <= 75, `expected <= 75 words, received ${wordCount}`);
  assert.match(draft.body, /downtown concert/i);
  assert.match(draft.body, /https:\/\/thejune4thgroup\.com\/restaurants\/cactus-cantina/);
  assert.doesNotMatch(draft.body, /upload|meeting|call|reply|send me/i);
});

test('prospecting requires Founder approval and a live version-matched approved destination', () => {
  const analysis = analyzeProspectMarket(prospect, currentSignals, '2026-07-25');
  const draft = createProspectingDraft(prospect, analysis);

  assert.throws(() => authorizeProspectingDraft(draft, { founderApproved: false }), /Founder approval/);
  assert.throws(
    () => authorizeProspectingDraft(draft, { founderApproved: true, approvedBy: 'Founder', approvedAt: '2026-07-25T12:00:00Z' }, { live: false }),
    /live Founder-approved destination/,
  );
  assert.throws(
    () => authorizeProspectingDraft(draft, { founderApproved: true, approvedBy: 'Founder', approvedAt: '2026-07-25T12:00:00Z' }, {
      live: true,
      founderApproved: true,
      url: 'https://thejune4thgroup.com/wrong-page',
      version: 'signup-v1',
    }),
    /match the approved draft/,
  );

  const authorized = authorizeProspectingDraft(draft, {
    founderApproved: true,
    approvedBy: 'Founder',
    approvedAt: '2026-07-25T12:00:00Z',
  }, {
    live: true,
    founderApproved: true,
    url: prospect.signupUrl,
    version: 'signup-v1',
  });

  assert.equal(authorized.status, 'approved_to_contact');
  assert.equal(authorized.approvedBy, 'Founder');
  assert.equal(authorized.destinationVersion, 'signup-v1');
});
