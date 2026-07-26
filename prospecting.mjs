const REQUIRED_PROSPECT_FIELDS = ['restaurantName', 'location', 'signupUrl'];
const RESTAURANT_SIGNAL_TYPES = new Set(['restaurant_public_information', 'review_signal', 'social_signal']);
const MARKET_SIGNAL_TYPES = new Set(['local_happening', 'current_event', 'holiday_opportunity']);

function requireFields(value, fields, label) {
  const missing = fields.filter(field => !String(value?.[field] ?? '').trim());
  if (missing.length) throw new Error(`${label} missing required fields: ${missing.join(', ')}`);
}

function daysBetween(later, earlier) {
  return Math.floor((Date.parse(later) - Date.parse(earlier)) / 86_400_000);
}

export function analyzeProspectMarket(prospect, signals, asOfDate) {
  requireFields(prospect, REQUIRED_PROSPECT_FIELDS, 'Prospect');
  if (!Array.isArray(signals) || !signals.length) throw new Error('Current market analysis requires public evidence');
  const normalized = signals.map(signal => {
    requireFields(signal, ['type', 'sourceUrl', 'observedAt', 'fact'], 'Market signal');
    const ageDays = daysBetween(asOfDate, signal.observedAt);
    if (ageDays < 0 || ageDays > 30) throw new Error('Market signals must be current within 30 days');
    return { ...signal, ageDays };
  });
  if (!normalized.some(signal => RESTAURANT_SIGNAL_TYPES.has(signal.type))) {
    throw new Error('Current market analysis requires restaurant-specific public evidence');
  }
  if (!normalized.some(signal => MARKET_SIGNAL_TYPES.has(signal.type))) {
    throw new Error('Current market analysis requires a local or current market signal');
  }
  const opportunity = normalized.find(signal => MARKET_SIGNAL_TYPES.has(signal.type));
  return {
    id: `market-analysis-${prospect.restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    prospect: { ...prospect },
    asOfDate,
    status: 'ready_for_founder_review',
    marketInsight: opportunity.fact,
    sources: normalized,
    createdBy: 'j4-market-analysis-automation',
  };
}

export function createProspectingDraft(prospect, analysis) {
  requireFields(prospect, REQUIRED_PROSPECT_FIELDS, 'Prospect');
  if (!analysis || analysis.status !== 'ready_for_founder_review') {
    throw new Error('Prospecting requires a current market analysis');
  }
  const body = `Hi ${prospect.restaurantName} team,\n\n${analysis.marketInsight} June can use signals like this, your public restaurant information, and local happenings to prepare timely content and review-ready recommendations for you.\n\nSee what June would prepare for ${prospect.restaurantName}: ${prospect.signupUrl}`;
  return {
    id: `prospecting-draft-${analysis.id}`,
    prospect: { ...prospect },
    marketAnalysisId: analysis.id,
    subject: `A local opportunity for ${prospect.restaurantName}`,
    body,
    status: 'founder_review_required',
    externalContactAllowed: false,
  };
}

export function authorizeProspectingDraft(draft, approval, destination) {
  if (!approval?.founderApproved) throw new Error('Explicit Founder approval is required');
  requireFields(approval, ['approvedBy', 'approvedAt'], 'Outreach approval');
  if (!destination?.live || !destination?.founderApproved || !destination?.version) {
    throw new Error('A live Founder-approved destination is required');
  }
  if (destination.url !== draft?.prospect?.signupUrl) {
    throw new Error('Destination must match the approved draft signup URL');
  }
  return {
    ...draft,
    status: 'approved_to_contact',
    externalContactAllowed: true,
    approvedBy: approval.approvedBy,
    destinationVersion: destination.version,
    approval: {
      approvedBy: approval.approvedBy,
      approvedAt: approval.approvedAt,
      destinationUrl: destination.url,
      destinationVersion: destination.version,
    },
  };
}
