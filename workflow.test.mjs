import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createDemoSession,
  addUpload,
  generateOutput,
  recordDecision,
  postApprovedOutput,
  reviseDeniedOutput,
} from './workflow.mjs';

test('content generation uses onboarding and verified public context without requiring uploads', () => {
  let state = createDemoSession({
    businessName: 'Cactus Cantina',
    location: 'Downtown Mesa, AZ',
    contactName: 'Alex Founder',
    contactEmail: 'founder@example.com',
    brandVoice: 'Warm and local',
    socialAccounts: '@cactuscantina',
    operatingHours: 'Mon-Sun 11am-10pm',
    contentPreferences: 'Food, patio, community events',
    approvalContact: 'founder@example.com',
    subscriptionTier: 'Growth',
  });

  state = generateOutput(state, {
    task: 'social_content',
    eventName: 'Downtown Friday Concert',
    eventDate: '2026-07-31',
    publicContext: [
      { type: 'restaurant_public_information', label: 'Public restaurant profile', sourceUrl: 'https://example.com/cactus-cantina' },
      { type: 'current_event', label: 'Downtown Friday Concert', sourceUrl: 'https://example.com/concert' },
      { type: 'local_happening', label: 'Downtown evening foot traffic', sourceUrl: 'https://example.com/downtown' },
    ],
  });

  const output = state.outputs[0];
  assert.equal(state.uploads.length, 0);
  assert.equal(output.status, 'awaiting_approval');
  assert.equal(output.qa.status, 'PASS');
  assert.equal(output.sourceProvenance.onboarding, true);
  assert.deepEqual(output.sourceProvenance.publicContextTypes, [
    'restaurant_public_information',
    'current_event',
    'local_happening',
  ]);
  assert.doesNotMatch(output.body, /has a patio photo ready/i);
  assert.match(output.whyItMatters, /onboarding and verified public context/i);
});

test('Founder tracer flow records onboarding, optional upload, QA, approval, delivery history, and cost', () => {
  let state = createDemoSession({
    businessName: 'Cactus Cantina',
    location: 'Downtown Mesa, AZ',
    contactName: 'Alex Founder',
    contactEmail: 'founder@example.com',
    brandVoice: 'Warm and local',
    socialAccounts: '@cactuscantina',
    operatingHours: 'Mon-Sun 11am-10pm',
    contentPreferences: 'Food, patio, community events',
    approvalContact: 'founder@example.com',
    subscriptionTier: 'Growth',
  });

  state = addUpload(state, {
    name: 'friday-patio.jpg',
    type: 'photo',
    note: 'Patio photo for Friday concert promotion',
  });

  state = generateOutput(state, {
    task: 'social_content',
    eventName: 'Downtown Friday Concert',
    eventDate: '2026-07-31',
  });

  const output = state.outputs[0];
  assert.equal(state.restaurant.businessName, 'Cactus Cantina');
  assert.equal(state.uploads.length, 1);
  assert.equal(output.qa.status, 'PASS');
  assert.equal(output.qa.checks.correctCustomer, true);
  assert.equal(output.qa.checks.correctRestaurant, true);
  assert.equal(output.qa.checks.correctTask, true);
  assert.equal(output.qa.checks.unsupportedClaims, true);
  assert.equal(output.qa.checks.datesAndEvents, true);
  assert.equal(output.qa.checks.duplicateContent, true);
  assert.equal(output.qa.checks.prohibitedContent, true);
  assert.equal(output.qa.checks.formatting, true);
  assert.equal(output.status, 'awaiting_approval');
  assert.equal(state.usage.length, 1);
  assert.ok(state.usage[0].estimatedCostUsd >= 0);

  state = recordDecision(state, output.id, 'approved', 'Approved for company posting');
  state = postApprovedOutput(state, output.id, {
    channel: 'instagram-prototype',
    externalPostId: 'prototype-post-1',
    platformConfirmed: false,
  });

  assert.equal(state.decisions[0].decision, 'approved');
  assert.equal(state.outputs[0].status, 'prototype_posted');
  assert.equal(state.deliveryHistory.at(-1).status, 'prototype_posted');
  assert.equal(state.deliveryHistory.at(-1).channel, 'instagram-prototype');
});

test('customer denial requires notes and company revision returns content for approval', () => {
  let state = createDemoSession({
    businessName: 'Cactus Cantina',
    location: 'Downtown Mesa, AZ',
    contactName: 'Alex Founder',
    contactEmail: 'founder@example.com',
    brandVoice: 'Warm and local',
    socialAccounts: '@cactuscantina',
    operatingHours: 'Mon-Sun 11am-10pm',
    contentPreferences: 'Food, patio, community events',
    approvalContact: 'founder@example.com',
    subscriptionTier: 'Starter',
  });
  state = generateOutput(state, {
    task: 'social_content',
    eventName: 'Downtown Friday Concert',
    eventDate: '2026-07-31',
  });
  const outputId = state.outputs[0].id;

  assert.throws(
    () => recordDecision(state, outputId, 'denied', ''),
    /Denial notes are required/,
  );

  state = recordDecision(state, outputId, 'denied', 'Make the tone more family-friendly.');
  assert.equal(state.outputs[0].status, 'revision_requested');
  assert.equal(state.decisions[0].notes, 'Make the tone more family-friendly.');

  state = reviseDeniedOutput(state, outputId);
  assert.equal(state.outputs[0].status, 'awaiting_approval');
  assert.equal(state.outputs[0].revisionNumber, 1);
  assert.equal(state.outputs[0].qa.status, 'PASS');
  assert.match(state.outputs[0].revisionSummary, /family-friendly/i);
});

test('posting requires the exact approved version and real channels require platform confirmation', () => {
  let state = createDemoSession({
    businessName: 'Cactus Cantina',
    location: 'Downtown Mesa, AZ',
    contactName: 'Alex Founder',
    contactEmail: 'founder@example.com',
    brandVoice: 'Warm and local',
    socialAccounts: '@cactuscantina',
    operatingHours: 'Mon-Sun 11am-10pm',
    contentPreferences: 'Food, patio, community events',
    approvalContact: 'founder@example.com',
    subscriptionTier: 'Growth',
  });
  state = generateOutput(state, {
    task: 'social_content',
    eventName: 'Downtown Friday Concert',
    eventDate: '2026-07-31',
  });
  const outputId = state.outputs[0].id;
  state = recordDecision(state, outputId, 'approved', '');

  const changed = structuredClone(state);
  changed.outputs[0].body += ' Material change after approval.';
  assert.throws(
    () => postApprovedOutput(changed, outputId, {
      channel: 'instagram',
      externalPostId: 'real-post-1',
      platformConfirmed: true,
    }),
    /exact approved version/,
  );

  assert.throws(
    () => postApprovedOutput(state, outputId, {
      channel: 'instagram',
      externalPostId: 'unconfirmed-post-1',
      platformConfirmed: false,
    }),
    /platform confirmation/,
  );

  state = postApprovedOutput(state, outputId, {
    channel: 'instagram',
    externalPostId: 'real-post-1',
    platformConfirmed: true,
  });
  assert.equal(state.outputs[0].status, 'posted');
  assert.equal(state.deliveryHistory.at(-1).status, 'posted');
  assert.equal(state.deliveryHistory.at(-1).platformConfirmed, true);
});
