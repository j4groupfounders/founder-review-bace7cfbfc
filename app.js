import {
  createDemoSession,
  addUpload,
  generateOutput,
  recordDecision,
  reviseDeniedOutput,
  postApprovedOutput,
} from './workflow.mjs';
import { escapeHtml } from './safe_html.mjs';

const heroButton = document.getElementById('approveHeroButton');
const heroApprovalNote = document.getElementById('heroApprovalNote');
const outputCopy = document.getElementById('outputCopy');
const tabs = Array.from(document.querySelectorAll('.tab'));
const queueList = document.getElementById('queueList');
const calendarGrid = document.getElementById('calendarGrid');
const generateWeekButton = document.getElementById('generateWeekButton');
const onboardingForm = document.getElementById('onboardingForm');
const profileOutput = document.getElementById('profileOutput');
const portalTabs = Array.from(document.querySelectorAll('.portal-tab'));
const portalPages = Array.from(document.querySelectorAll('.portal-page'));
const founderProofStatus = document.getElementById('founderProofStatus');
const demoUpload = document.getElementById('demoUpload');
const generatedOutput = document.getElementById('generatedOutput');
const qaResult = document.getElementById('qaResult');
const approveOutputButton = document.getElementById('approveOutputButton');
const decisionNotes = document.getElementById('decisionNotes');
const denyOutputButton = document.getElementById('denyOutputButton');
const decisionMessage = document.getElementById('decisionMessage');
const deliveryHistory = document.getElementById('deliveryHistory');
const usageMeter = document.getElementById('usageMeter');
const STORAGE_KEY = 'j4-founder-proof-state-v3';
let proofState = null;

const juneActionModal = document.getElementById('juneActionModal');
const briefingTitle = document.getElementById('briefingTitle');
const briefingBody = document.getElementById('briefingBody');
const briefingVisual = document.getElementById('briefingVisual');
const briefingProgress = document.getElementById('briefingProgress');
const briefingTime = document.getElementById('briefingTime');
const pauseBriefing = document.getElementById('pauseBriefing');
const restartBriefing = document.getElementById('restartBriefing');
const closeJuneAction = document.getElementById('closeJuneAction');
const juneActionOpeners = Array.from(document.querySelectorAll('[data-open-june-action]'));

const briefingScenes = [
  { durationMs: 8000, title: 'Good morning. Here’s your executive briefing.', body: 'June organized what deserves your attention so you can make a few decisions and get back to running your business.', visual: '<strong>4 items ready</strong><span>2 reviews • 1 local event • 1 approval packet</span>' },
  { durationMs: 10000, title: 'Two sample reviews need attention.', body: 'June prepared response suggestions and flagged the service-speed theme without making unsupported promises.', visual: '<strong>Review responses prepared</strong><span>Calm language • demo-rule checks • approval required</span>' },
  { durationMs: 10000, title: 'A sample local event creates a timely opportunity.', body: 'Friday’s fictional downtown concert may increase nearby traffic. This tracer uses supplied demo URLs; production must fetch and verify sources before use.', visual: '<strong>Opportunity illustrated</strong><span>URL supplied • not independently verified • uncertainty labeled</span>' },
  { durationMs: 11000, title: 'The content is ready for your decision.', body: 'The customer only approves or denies with notes. The June 4th Group handles creation, QA, and every revision.', visual: '<strong>Approve or deny with notes</strong><span>No customer editing • no posting before approval</span>' },
  { durationMs: 10000, title: 'Approved work is recorded in this prototype.', body: 'The tracer locks the exact version and records a prototype_posted result. Real posting requires a production channel adapter and external platform confirmation.', visual: '<strong>Simulated decision to delivery</strong><span>Exact version • prototype_posted • no live integration</span>' },
];
const totalBriefingDurationMs = briefingScenes.reduce((total, scene) => total + scene.durationMs, 0);
let briefingElapsedMs = 0;
let briefingStartedAt = 0;
let briefingTimer = null;
let briefingPaused = false;

const outputSamples = {
  social: {
    kicker: 'Social content package',
    title: 'Friday patio push for downtown concert traffic',
    description: 'June prepares specific, ready-to-review content tied to a real local reason to visit.',
    body: 'Downtown is going to be loud Friday — let us handle dinner before the show. Patio tables, cold margaritas, and quick-share appetizers start at 5. Reserve early or walk in before the music starts.',
    meta: [
      ['Platform', 'Instagram + Facebook'],
      ['Timing', 'Thursday 4:30 PM'],
      ['Goal', 'Pre-event dinner traffic']
    ],
    qa: 'QA: no unsupported claims, no fake discount, event relevance requires owner confirmation.'
  },
  reviews: {
    kicker: 'Review support',
    title: 'Service-speed theme detected after 7:30 PM',
    description: 'June turns review monitoring into calm, brand-safe action instead of defensive replies.',
    body: 'Thank you for the feedback — we are sorry the wait felt long during the dinner rush. We appreciate you calling it out and will review timing with the team so your next visit feels smoother.',
    meta: [
      ['Tone', 'Accountable, not defensive'],
      ['Risk', 'Medium: public reply'],
      ['Next action', 'Manager review before use']
    ],
    qa: 'QA: avoids arguing, avoids compensation promises, avoids admitting facts not verified.'
  },
  holidays: {
    kicker: 'Holiday opportunity',
    title: 'National Tequila Day can become a margarita feature — if the owner confirms it fits',
    description: 'June surfaces relevant holidays without making the owner chase calendars.',
    body: 'Wednesday idea: feature the house margarita with a simple “Tequila Day” story sequence — prep photo, bartender note, and 5 PM reminder. Only use if the owner confirms it fits this week’s specials.',
    meta: [
      ['Moment', 'National Tequila Day'],
      ['Content', 'Story + feed caption'],
      ['Guardrail', 'Owner confirms first']
    ],
    qa: 'QA: operational caveat included; no promotion promised until owner approves.'
  },
  local: {
    kicker: 'Local event radar',
    title: 'School fundraiser weekend may increase family dinner demand',
    description: 'June helps the restaurant convert local context into timely content and prep.',
    body: 'Local angle: “Feeding the team after the fundraiser?” Draft a family-friendly post around shareable appetizers and early dinner tables. Ask owner whether school/community mention is permitted.',
    meta: [
      ['Source type', 'Local event context'],
      ['Opportunity', 'Family dinner traffic'],
      ['Uncertainty', 'Requires confirmation']
    ],
    qa: 'QA: labels uncertainty; no affiliation implied without permission.'
  }
};

const queueItems = [
  { type: 'Social', title: 'Friday concert patio caption', desc: 'Instagram/Facebook caption + story prompt ready for owner approval.' },
  { type: 'Review', title: 'Reply to slow-service review', desc: 'Safe response draft prepared; manager confirmation recommended.' },
  { type: 'Holiday', title: 'Tequila Day margarita story', desc: 'Use only if the owner confirms it fits this week’s specials.' },
  { type: 'Local', title: 'School fundraiser family-dinner angle', desc: 'Confirm event permission before public reference.' }
];

const weekItems = [
  ['Mon', 'Review monitoring'],
  ['Tue', 'Social post 1'],
  ['Wed', 'Local opportunity scan'],
  ['Thu', 'Video review when scheduled'],
  ['Fri', 'Social post 2']
];

function renderOutput(kind = 'social') {
  const sample = outputSamples[kind];
  outputCopy.innerHTML = `
    <span class="card-kicker">${sample.kicker}</span>
    <h3>${sample.title}</h3>
    <p>${sample.description}</p>
    <div class="sample-card">
      <p>“${sample.body}”</p>
      <small>${sample.qa}</small>
    </div>
    <div class="output-meta">
      ${sample.meta.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('')}
    </div>
  `;
}

function renderQueue() {
  queueList.innerHTML = queueItems.map((item, index) => `
    <article class="queue-item">
      <div>
        <span class="card-kicker">${item.type}</span>
        <h3>${item.title}</h3>
        <p>${item.desc}</p>
      </div>
      <div class="queue-actions" aria-label="Prototype approval controls">
        <button class="button secondary small queue-decision" type="button" data-action="deny" data-index="${index}" aria-label="Request a change to ${item.title}">Request change</button>
        <button class="button primary small queue-decision" type="button" data-action="approve" data-index="${index}" aria-label="Approve ${item.title}">Approve</button>
      </div>
    </article>
  `).join('');
}

function renderCalendar() {
  calendarGrid.innerHTML = weekItems.map(([day, note]) => `
    <div class="day"><strong>${day}</strong><span>${note}</span></div>
  `).join('');
}

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(other => other.classList.remove('active'));
    tab.classList.add('active');
    renderOutput(tab.dataset.output);
  });
});

portalTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const page = tab.dataset.page;
    portalTabs.forEach(other => other.classList.toggle('active', other === tab));
    portalPages.forEach(panel => panel.classList.toggle('active', panel.dataset.pagePanel === page));
  });
});

queueList.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  if (button.dataset.action === 'approve') {
    button.classList.toggle('approved');
    button.textContent = button.classList.contains('approved') ? 'Approved' : 'Approve';
  }
  if (button.dataset.action === 'deny') {
    const item = queueItems[Number(button.dataset.index)];
    const notes = prompt(`Why should The June 4th Group revise “${item.title}”?`);
    if (!notes?.trim()) {
      alert('Denial notes are required. The customer does not edit the content directly.');
      return;
    }
    button.classList.add('denied');
    button.textContent = 'Change requested';
    button.setAttribute('aria-label', `${item.title} returned to The June 4th Group for revision`);
  }
});

heroButton.addEventListener('click', openJuneBriefing);

generateWeekButton.addEventListener('click', () => {
  renderQueue();
  renderCalendar();
  generateWeekButton.textContent = 'Monday plan refreshed';
  setTimeout(() => { generateWeekButton.textContent = 'Refresh Monday plan'; }, 1800);
});

function persistProofState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(proofState));
}

function qaList(output) {
  return Object.entries(output.qa.checks)
    .map(([name, passed]) => `<li class="${passed ? 'check-pass' : 'check-fail'}"><strong>${passed ? 'PASS' : 'FAIL'}</strong> ${escapeHtml(name)}</li>`)
    .join('');
}

function renderProofState() {
  if (!proofState || !proofState.outputs.length) return;
  const output = proofState.outputs.at(-1);
  const lastDecision = proofState.decisions.at(-1);
  const lastDelivery = proofState.deliveryHistory.at(-1);
  const usage = proofState.usage.at(-1);
  const upload = proofState.uploads.at(-1);

  const uploadStatus = upload
    ? `${upload.name} stored as ${upload.storage}`
    : 'no customer upload required; onboarding and supplied demo source URLs used';
  founderProofStatus.textContent = `Status: ${output.status.replaceAll('_', ' ')} • ${proofState.restaurant.businessName} • ${uploadStatus}.`;
  profileOutput.textContent = JSON.stringify({
    testAccount: proofState.testAccount,
    restaurant: proofState.restaurant,
    upload: upload || null,
    sourceProvenance: output.sourceProvenance,
    mode: proofState.mode,
  }, null, 2);
  generatedOutput.innerHTML = `
    <h3>${escapeHtml(output.title)}</h3>
    <p>${escapeHtml(output.body)}</p>
    ${output.revisionSummary ? `<p><strong>Company revision:</strong> ${escapeHtml(output.revisionSummary)}</p>` : ''}
    <p><strong>Revision:</strong> ${escapeHtml(output.revisionNumber || 0)}</p>
    <p><strong>Why it matters:</strong> ${escapeHtml(output.whyItMatters)}</p>
    <p><strong>Sources:</strong> onboarding profile${output.sourceProvenance.publicSources.length ? ` + ${output.sourceProvenance.publicSources.map(source => escapeHtml(source.label)).join(' + ')}` : ''}</p>
    <p><strong>Customer decision:</strong> ${escapeHtml(output.approvalRequired)}</p>
    <small>${escapeHtml(output.generation)}</small>
  `;
  qaResult.innerHTML = `<p class="qa-status ${output.qa.status === 'PASS' ? 'pass' : 'fail'}">${escapeHtml(output.qa.status)}</p><ul class="qa-checks">${qaList(output)}</ul>`;
  deliveryHistory.innerHTML = lastDecision
    ? `<p><strong>${escapeHtml(lastDecision.decision.replaceAll('_', ' '))}</strong></p><p>${escapeHtml(lastDecision.notes || 'Approved without notes.')}</p><small>${escapeHtml(lastDelivery.status)} • ${escapeHtml(lastDelivery.channel)} • ${escapeHtml(lastDelivery.recordedAt)}</small>`
    : '<p>Awaiting customer decision.</p>';
  usageMeter.innerHTML = `<p><strong>$${escapeHtml(usage.estimatedCostUsd.toFixed(4))}</strong> estimated prototype cost</p><p>${escapeHtml(usage.provider)} • ${escapeHtml(usage.inputTokens + usage.outputTokens)} tokens</p><small>Pre-launch ceiling: $${escapeHtml(usage.monthlyBudgetCeilingUsd)}/month. External AI is not active in this tracer.</small>`;

  const canDecide = output.status === 'awaiting_approval';
  approveOutputButton.disabled = !canDecide;
  denyOutputButton.disabled = !canDecide;
}

onboardingForm.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(onboardingForm).entries());
  const selectedFile = demoUpload.files[0];

  proofState = createDemoSession({
    businessName: data.businessName,
    location: data.location,
    contactName: data.contactName,
    contactEmail: data.contactEmail,
    brandVoice: data.brandVoice,
    socialAccounts: data.socialAccounts,
    operatingHours: data.operatingHours,
    contentPreferences: data.contentPreferences,
    approvalContact: data.approvalContact,
    subscriptionTier: data.subscriptionTier,
  });
  if (selectedFile) {
    proofState = addUpload(proofState, {
      name: selectedFile.name,
      type: selectedFile.type?.startsWith('image/') ? 'photo' : (selectedFile.type || 'file'),
      note: data.uploadNote || 'Optional customer-provided enrichment',
    });
  }
  proofState = generateOutput(proofState, {
    task: 'social_content',
    eventName: data.eventName,
    eventDate: data.eventDate,
    publicContext: [
      {
        type: 'restaurant_public_information',
        label: 'Public restaurant information',
        sourceUrl: data.restaurantPublicSource,
      },
      {
        type: 'current_event',
        label: data.eventName,
        sourceUrl: data.currentEventSource,
      },
      {
        type: 'local_happening',
        label: `${data.location} local happenings`,
        sourceUrl: data.localHappeningSource,
      },
    ],
  });
  persistProofState();
  renderProofState();
  document.querySelector('.founder-proof').scrollIntoView({ behavior: 'smooth' });
});

function approveAndPost() {
  if (!proofState?.outputs.length) return;
  const output = proofState.outputs.at(-1);
  proofState = recordDecision(proofState, output.id, 'approved', '');
  proofState = postApprovedOutput(proofState, output.id, {
    channel: 'instagram-prototype',
    externalPostId: `prototype-${output.id}-r${output.revisionNumber || 0}`,
  });
  decisionNotes.value = '';
  decisionMessage.textContent = 'Approved. The June 4th Group locked the exact version and recorded a clearly labeled prototype posting. Real posting will require platform confirmation.';
  persistProofState();
  renderProofState();
}

function denyWithNotesAndRevise() {
  if (!proofState?.outputs.length) return;
  const notes = decisionNotes.value.trim();
  if (!notes) {
    decisionMessage.textContent = 'Notes are required to deny content.';
    decisionNotes.focus();
    return;
  }
  const output = proofState.outputs.at(-1);
  try {
    proofState = recordDecision(proofState, output.id, 'denied', notes);
    proofState = reviseDeniedOutput(proofState, output.id);
    decisionNotes.value = '';
    decisionMessage.textContent = 'Denied with notes. The June 4th Group created and QA-checked a revised version for a new decision.';
  } catch (error) {
    decisionMessage.textContent = error.message;
  }
  persistProofState();
  renderProofState();
}

approveOutputButton.addEventListener('click', approveAndPost);
denyOutputButton.addEventListener('click', denyWithNotesAndRevise);

function formatBriefingTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function renderBriefingFrame() {
  const elapsed = Math.min(briefingElapsedMs, totalBriefingDurationMs);
  let remaining = elapsed;
  let scene = briefingScenes.at(-1);
  for (const candidate of briefingScenes) {
    if (remaining < candidate.durationMs) {
      scene = candidate;
      break;
    }
    remaining -= candidate.durationMs;
  }
  briefingTitle.textContent = scene.title;
  briefingBody.textContent = scene.body;
  briefingVisual.innerHTML = scene.visual;
  briefingProgress.style.width = `${(elapsed / totalBriefingDurationMs) * 100}%`;
  briefingTime.textContent = `${formatBriefingTime(elapsed)} / ${formatBriefingTime(totalBriefingDurationMs)}`;
  if (elapsed >= totalBriefingDurationMs) {
    clearInterval(briefingTimer);
    briefingTimer = null;
    briefingPaused = true;
    pauseBriefing.textContent = 'Replay';
  }
}

function runBriefingClock() {
  clearInterval(briefingTimer);
  briefingStartedAt = performance.now();
  briefingTimer = setInterval(() => {
    const current = performance.now();
    briefingElapsedMs += current - briefingStartedAt;
    briefingStartedAt = current;
    renderBriefingFrame();
  }, 250);
}

function openJuneBriefing() {
  briefingElapsedMs = 0;
  briefingPaused = false;
  pauseBriefing.textContent = 'Pause';
  renderBriefingFrame();
  if (!juneActionModal.open) juneActionModal.showModal();
  runBriefingClock();
}

juneActionOpeners.forEach(button => button.addEventListener('click', openJuneBriefing));
restartBriefing.addEventListener('click', openJuneBriefing);
pauseBriefing.addEventListener('click', () => {
  if (briefingElapsedMs >= totalBriefingDurationMs) {
    openJuneBriefing();
    return;
  }
  if (briefingPaused) {
    briefingPaused = false;
    pauseBriefing.textContent = 'Pause';
    runBriefingClock();
    return;
  }
  const current = performance.now();
  briefingElapsedMs += current - briefingStartedAt;
  briefingPaused = true;
  pauseBriefing.textContent = 'Resume';
  clearInterval(briefingTimer);
  briefingTimer = null;
  renderBriefingFrame();
});
closeJuneAction.addEventListener('click', () => juneActionModal.close());
juneActionModal.addEventListener('close', () => {
  clearInterval(briefingTimer);
  briefingTimer = null;
});
juneActionModal.addEventListener('click', event => {
  if (event.target === juneActionModal) juneActionModal.close();
});

try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    proofState = JSON.parse(stored);
    renderProofState();
  }
} catch {
  localStorage.removeItem(STORAGE_KEY);
}

renderOutput('social');
renderQueue();
renderCalendar();
