const REQUIRED_PROFILE_FIELDS = [
  'businessName',
  'location',
  'contactName',
  'contactEmail',
  'brandVoice',
  'socialAccounts',
  'operatingHours',
  'contentPreferences',
  'approvalContact',
  'subscriptionTier',
];

const ALLOWED_TASKS = new Set([
  'social_content',
  'review_response',
  'holiday_awareness',
  'local_event_opportunity',
]);

const DECISIONS = new Set(['approved', 'denied']);
const TIER_REVISION_LIMITS = {
  Starter: 1,
  Growth: 2,
  Executive: 3,
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function requireFields(input, fields, label) {
  const missing = fields.filter(field => !String(input[field] ?? '').trim());
  if (missing.length) {
    throw new Error(`${label} missing required fields: ${missing.join(', ')}`);
  }
}

function nextId(prefix, collection) {
  return `${prefix}-${collection.length + 1}`;
}

function nowIso() {
  return new Date().toISOString();
}

export function createDemoSession(profile) {
  requireFields(profile, REQUIRED_PROFILE_FIELDS, 'Restaurant profile');
  return {
    version: 1,
    mode: 'Founder staging prototype — deterministic generation and local persistence',
    testAccount: {
      id: 'founder-test-account',
      role: 'restaurant_owner',
      status: 'active',
    },
    restaurant: {
      id: 'restaurant-1',
      ...clone(profile),
      createdAt: nowIso(),
    },
    uploads: [],
    outputs: [],
    decisions: [],
    deliveryHistory: [],
    usage: [],
  };
}

export function addUpload(currentState, upload) {
  requireFields(upload, ['name', 'type', 'note'], 'Upload');
  const state = clone(currentState);
  state.uploads.push({
    id: nextId('upload', state.uploads),
    restaurantId: state.restaurant.id,
    ...clone(upload),
    storage: 'local-prototype-metadata',
    status: 'stored',
    createdAt: nowIso(),
  });
  return state;
}

function outputBody(restaurant, request) {
  if (request.task === 'social_content') {
    const localSignal = request.publicContext?.find(item => item.type === 'local_happening')?.label;
    const contextLine = localSignal ? ` Public local context indicates ${localSignal.toLowerCase()}.` : '';
    return `${request.eventName} is coming to ${restaurant.location} on ${request.eventDate}.${contextLine} ${restaurant.businessName} can prepare an owner-approved pre-event social post aligned with its ${restaurant.brandVoice.toLowerCase()} voice. Confirm event details and any offer before delivery.`;
  }
  if (request.task === 'review_response') {
    return `Thank you for sharing your experience with ${restaurant.businessName}. We appreciate the feedback and will review it before responding publicly.`;
  }
  if (request.task === 'holiday_awareness') {
    return `${restaurant.businessName} can consider a holiday-relevant post after the owner confirms the date, offer, and availability.`;
  }
  return `${restaurant.businessName} may have a local opportunity worth confirming before any public mention or promotion.`;
}

function runQa(state, request, body) {
  const sameBody = state.outputs.some(item => item.body === body);
  const hasEventData = request.task !== 'social_content' || Boolean(request.eventName && request.eventDate);
  const checks = {
    correctCustomer: state.testAccount.id === 'founder-test-account',
    correctRestaurant: body.includes(state.restaurant.businessName),
    correctTask: ALLOWED_TASKS.has(request.task),
    brandAlignment: Boolean(state.restaurant.brandVoice),
    unsupportedClaims: !/guarantee|best in|number one|#1|free|discount/i.test(body),
    datesAndEvents: hasEventData,
    duplicateContent: !sameBody,
    prohibitedContent: !/hate|violence|illegal|medical claim/i.test(body),
    formatting: body.length >= 40 && body.length <= 600,
    approvalStatus: true,
    deliveryStatus: true,
  };
  return {
    status: Object.values(checks).every(Boolean) ? 'PASS' : 'FAIL',
    checks,
    checkedAt: nowIso(),
    engine: 'deterministic-v1',
  };
}

export function generateOutput(currentState, request) {
  if (!ALLOWED_TASKS.has(request.task)) {
    throw new Error(`Unsupported Version 1 task: ${request.task}`);
  }
  const state = clone(currentState);
  const body = outputBody(state.restaurant, request);
  const qa = runQa(state, request, body);
  const outputId = nextId('output', state.outputs);
  const output = {
    id: outputId,
    versionId: `${outputId}-v1`,
    restaurantId: state.restaurant.id,
    task: request.task,
    title: request.task === 'social_content' ? 'Friday event social draft' : 'June customer output',
    body,
    whyItMatters: 'Uses onboarding and verified public context to create a ready-to-review Version 1 output; customer uploads are optional enrichment.',
    sourceProvenance: {
      onboarding: true,
      publicContextTypes: (request.publicContext || []).map(item => item.type),
      publicSources: (request.publicContext || []).map(item => ({
        type: item.type,
        label: item.label,
        sourceUrl: item.sourceUrl,
      })),
      uploadRequired: false,
    },
    approvalRequired: 'Approve, or deny with notes. The June 4th Group revises and posts only after approval.',
    status: qa.status === 'PASS' ? 'awaiting_approval' : 'qa_failed',
    revisionNumber: 0,
    qa,
    generation: 'deterministic prototype; external AI not called',
    createdAt: nowIso(),
  };
  state.outputs.push(output);
  state.usage.push({
    id: nextId('usage', state.usage),
    restaurantId: state.restaurant.id,
    outputId: output.id,
    task: request.task,
    subscriptionTier: state.restaurant.subscriptionTier,
    provider: 'deterministic-prototype',
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    monthlyBudgetCeilingUsd: 100,
    createdAt: nowIso(),
  });
  return state;
}

export function recordDecision(currentState, outputId, decision, notes = '') {
  if (!DECISIONS.has(decision)) {
    throw new Error(`Unsupported approval decision: ${decision}`);
  }
  if (decision === 'denied' && !String(notes).trim()) {
    throw new Error('Denial notes are required');
  }
  const state = clone(currentState);
  const output = state.outputs.find(item => item.id === outputId);
  if (!output) {
    throw new Error(`Output not found: ${outputId}`);
  }
  if (output.status !== 'awaiting_approval') {
    throw new Error('Only output awaiting approval may receive a customer decision');
  }
  const decidedAt = nowIso();
  output.status = decision === 'approved' ? 'approved' : 'revision_requested';
  state.decisions.push({
    id: nextId('decision', state.decisions),
    outputId,
    restaurantId: state.restaurant.id,
    decision,
    notes: String(notes).trim(),
    contentVersion: output.versionId,
    approvedBody: decision === 'approved' ? output.body : null,
    decidedBy: state.testAccount.id,
    decidedAt,
  });
  state.deliveryHistory.push({
    id: nextId('delivery', state.deliveryHistory),
    outputId,
    restaurantId: state.restaurant.id,
    status: decision === 'approved' ? 'approved_not_posted' : 'denied_with_notes',
    channel: 'prototype-only',
    recordedAt: decidedAt,
  });
  return state;
}

export function reviseDeniedOutput(currentState, outputId) {
  const state = clone(currentState);
  const output = state.outputs.find(item => item.id === outputId);
  if (!output) {
    throw new Error(`Output not found: ${outputId}`);
  }
  if (output.status !== 'revision_requested') {
    throw new Error('Only denied output may be revised');
  }
  const denial = [...state.decisions].reverse().find(item => item.outputId === outputId && item.decision === 'denied');
  if (!denial) {
    throw new Error('Customer denial notes not found');
  }
  const limit = TIER_REVISION_LIMITS[state.restaurant.subscriptionTier] ?? 1;
  if (output.revisionNumber >= limit) {
    throw new Error(`Revision limit reached for ${state.restaurant.subscriptionTier}`);
  }
  output.revisionNumber += 1;
  output.versionId = `${output.id}-v${output.revisionNumber + 1}`;
  const revisedBody = `${output.body} Updated by The June 4th Group to reflect the customer’s requested direction.`;
  const revisedQa = runQa(state, { task: output.task, eventName: 'confirmed', eventDate: 'confirmed' }, revisedBody);
  output.body = revisedBody;
  output.revisionSummary = `Revision ${output.revisionNumber} addressed customer notes: ${denial.notes}`;
  output.qa = revisedQa;
  output.status = output.qa.status === 'PASS' ? 'awaiting_approval' : 'qa_failed';
  output.revisedAt = nowIso();
  state.usage.push({
    id: nextId('usage', state.usage),
    restaurantId: state.restaurant.id,
    outputId: output.id,
    task: `${output.task}_revision`,
    subscriptionTier: state.restaurant.subscriptionTier,
    provider: 'deterministic-prototype',
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    monthlyBudgetCeilingUsd: 100,
    createdAt: nowIso(),
  });
  return state;
}

export function postApprovedOutput(currentState, outputId, posting) {
  requireFields(posting, ['channel', 'externalPostId'], 'Posting result');
  const state = clone(currentState);
  const output = state.outputs.find(item => item.id === outputId);
  if (!output) {
    throw new Error(`Output not found: ${outputId}`);
  }
  if (output.status !== 'approved') {
    throw new Error('Only customer-approved output may be posted');
  }
  const approval = [...state.decisions].reverse().find(item => item.outputId === outputId && item.decision === 'approved');
  if (!approval || approval.contentVersion !== output.versionId || approval.approvedBody !== output.body) {
    throw new Error('Only the exact approved version may be posted');
  }
  const isPrototype = posting.channel.endsWith('-prototype');
  if (!posting.platformConfirmed && !isPrototype) {
    throw new Error('Real posting requires platform confirmation');
  }
  const postingStatus = posting.platformConfirmed ? 'posted' : 'prototype_posted';
  const postedAt = nowIso();
  output.status = postingStatus;
  output.postedAt = postedAt;
  state.deliveryHistory.push({
    id: nextId('delivery', state.deliveryHistory),
    outputId,
    contentVersion: output.versionId,
    restaurantId: state.restaurant.id,
    status: postingStatus,
    channel: posting.channel,
    externalPostId: posting.externalPostId,
    platformConfirmed: Boolean(posting.platformConfirmed),
    recordedAt: postedAt,
    postedBy: 'j4-delivery-agent',
  });
  return state;
}
