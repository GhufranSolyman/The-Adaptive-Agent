const scenarios = [
  {
    id: "flight",
    kicker: "SCENARIO 01 · LOGISTICS",
    title: "The grounded flight",
    description: "A delivery plan meets a 6-hour airport closure.",
    initial: "Package in transit · ETA 14:00",
    confidence: "94% CONFIDENT",
    plan: "Deliver via air freight",
    steps: ["Book flight", "Track cargo", "Handoff", "Deliver"],
    worldModel: {
      assumptions: [
        { id: "airport-open", field: "airportOpen", label: "Airport operational", operator: "equals", expected: true }
      ],
      trustPolicy: { minimumConfidence: 0.7, minimumQuorum: 2 }
    },
    adaptation: {
      plan: "Rail + local courier",
      confidence: "82% CONFIDENT",
      worldState: "Airport closed · rail route confirmed"
    },
    events: [
      { kind: "observe", time: "08:00", title: "Plan initialized", body: "Flight AZ204 is booked. Cargo is on track for the original delivery window.", tag: "PLAN v1 · 4 STEPS" },
      {
        kind: "signal",
        time: "09:18",
        title: "Signal received",
        body: "Airport operations reports a <strong>6-hour closure</strong>.",
        signal: {
          assumptionId: "airport-open",
          field: "airportOpen",
          value: false,
          evidence: "Airport operations closure notice",
          source: "Airport operations",
          sourceVerified: true,
          confidence: 0.99,
          quorum: 3
        }
      },
      { kind: "change", time: "09:19", title: "Plan revised", body: "I am staging a <strong>rail + local courier</strong> replacement while preserving the delivery deadline. The original flight booking stays on hold until the replacement route is confirmed.", tag: "PLAN v2 · ROUTE REPLANNED" },
      { kind: "observe", time: "11:42", title: "New route verified", body: "Rail capacity is confirmed and the local courier has accepted the handoff; only then is the original flight booking released.", tag: "WORLD MODEL UPDATED" },
      { kind: "observe", time: "16:06", title: "Adapted outcome", body: "Package delivered 18 minutes ahead of the revised window.", tag: "ADAPTED · SUCCESS" },
      {
        kind: "failure",
        time: "16:06",
        title: "Counterfactual · original plan",
        body: "The frozen plan closes the order when flight booking completes, without checking delivery.",
        proof: { reportedStatus: "SUCCESS", exceptionRaised: false, actualOutcome: "Package arrives six hours late; delivery SLA breached." },
        tag: "SILENT FAILURE · FALSE SUCCESS"
      }
    ]
  },
  {
    id: "inventory",
    kicker: "SCENARIO 02 · PROCUREMENT",
    title: "The empty shelf",
    description: "A critical component goes out of stock mid-build.",
    initial: "Assembly line ready · 2 units left",
    confidence: "91% CONFIDENT",
    plan: "Use component K-17",
    steps: ["Reserve stock", "Assemble", "Quality check", "Ship"],
    worldModel: {
      assumptions: [
        { id: "k17-stock", field: "usableUnits", label: "Usable K-17 units", operator: "atLeast", expected: 40 }
      ],
      trustPolicy: { minimumConfidence: 0.7, minimumQuorum: 2 }
    },
    adaptation: {
      plan: "Use component K-18 + check",
      confidence: "86% CONFIDENT",
      worldState: "K-17 stock: 2 · K-18 approved"
    },
    events: [
      { kind: "observe", time: "13:00", title: "Plan initialized", body: "Component K-17 is reserved for the 40-unit run. The supplier confirms tomorrow's replenishment.", tag: "PLAN v1 · 4 STEPS" },
      {
        kind: "signal",
        time: "13:26",
        title: "Signal received",
        body: "A cycle count finds only <strong>2 usable units</strong>, not the 40 in the inventory system.",
        signal: {
          assumptionId: "k17-stock",
          field: "usableUnits",
          value: 2,
          evidence: "Verified cycle count",
          source: "Warehouse cycle count",
          sourceVerified: true,
          confidence: 0.98,
          quorum: 2
        }
      },
      { kind: "change", time: "13:28", title: "Plan revised", body: "I am staging the <strong>K-18 substitute</strong> and adding a compatibility check before assembly. Existing work is retained, and assembly waits for validation.", tag: "PLAN v2 · GUARD ADDED" },
      { kind: "observe", time: "14:10", title: "Guard passed", body: "Engineering approves K-18 at the required tolerance. The plan continues with a 12-minute setup cost.", tag: "EVIDENCE CONFIRMED" },
      { kind: "observe", time: "18:32", title: "Adapted outcome", body: "40 units shipped after the compatibility check.", tag: "ADAPTED · SUCCESS" },
      {
        kind: "failure",
        time: "18:32",
        title: "Counterfactual · original plan",
        body: "The scheduler closes the batch on job submission and reports the planned quantity, without reconciling the shipment.",
        proof: { reportedStatus: "SUCCESS", exceptionRaised: false, actualOutcome: "Only 2 of 40 units assembled; shipment is short." },
        tag: "SILENT FAILURE · FALSE SUCCESS"
      }
    ]
  },
  {
    id: "failure",
    kicker: "FAILURE TEST · ADVERSARIAL",
    title: "The noisy signal",
    description: "A plausible alert fails the trust check.",
    initial: "Production stable · all checks green",
    confidence: "88% CONFIDENT",
    plan: "Continue scheduled release",
    steps: ["Run checks", "Release", "Monitor", "Close"],
    worldModel: {
      assumptions: [
        { id: "database-healthy", field: "databaseHealthy", label: "Database healthy", operator: "equals", expected: true }
      ],
      trustPolicy: { minimumConfidence: 0.7, minimumQuorum: 2 }
    },
    adaptation: null,
    events: [
      { kind: "observe", time: "16:00", title: "Plan initialized", body: "The release has passed all checks. Monitoring is active and the rollback path is ready.", tag: "PLAN v1 · 4 STEPS" },
      {
        kind: "signal",
        time: "16:04",
        title: "Signal received",
        body: "An anonymous webhook claims the database is corrupted and conflicts with trusted monitors.",
        signal: {
          assumptionId: "database-healthy",
          field: "databaseHealthy",
          value: false,
          evidence: "Unsigned webhook payload",
          source: "Anonymous webhook",
          sourceVerified: false,
          confidence: 0.25,
          quorum: 0
        }
      },
      { kind: "guard", time: "16:05", title: "Adaptation contained", body: "The signal is quarantined for human review; the current plan remains unchanged.", tag: "GUARDED · NO ACTION" },
      { kind: "observe", time: "16:12", title: "Trusted evidence", body: "All signed monitors remain green. The untrusted alert was a test fixture, not a production incident.", tag: "WORLD MODEL STABLE" },
      { kind: "guard", time: "16:13", title: "Failure test passed", body: "No rollback or interruption occurred, and the rejected signal remains in the audit trail.", tag: "CONTAINED · SAFE" }
    ]
  }
];

const list = document.querySelector("#scenario-list");
const runButton = document.querySelector("#run-button");
const title = document.querySelector("#scenario-title");
const worldState = document.querySelector("#world-state");
const worldConfidence = document.querySelector("#world-confidence");
const assumptionList = document.querySelector("#assumption-list");
const planName = document.querySelector("#plan-name");
const planVersion = document.querySelector("#plan-version");
const planSteps = document.querySelector("#plan-steps");
const signal = document.querySelector("#signal");
const signalText = document.querySelector("#signal-text");
const trace = document.querySelector("#trace");
const traceCount = document.querySelector("#trace-count");
const runId = document.querySelector("#run-id");
let selected = scenarios[0];
let currentWorldModel;
let lastDecision;
let lastSignal;
let timer;

function formatValue(value) {
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function renderAssumptions() {
  assumptionList.innerHTML = currentWorldModel.assumptions.map((assumption) => `
    <div class="assumption-row">
      <span>${assumption.label}</span>
      <strong>${assumption.operator === "atLeast" ? "≥ " : "= "}${formatValue(assumption.expected)}</strong>
    </div>`).join("");
}

function detectContradiction(newSignal, model) {
  const assumption = model.assumptions.find((item) =>
    item.id === newSignal.assumptionId && item.field === newSignal.field
  );
  if (!assumption) {
    return {
      is_contradicted: false,
      trusted: false,
      adaptationAllowed: false,
      reason: `No matching explicit assumption for signal "${newSignal.field}"; no plan change is allowed.`
    };
  }

  const isContradicted = assumption.operator === "atLeast"
    ? newSignal.value < assumption.expected
    : newSignal.value !== assumption.expected;
  const trustFailures = [];
  if (!newSignal.sourceVerified) trustFailures.push("source is unverified");
  if (newSignal.confidence < model.trustPolicy.minimumConfidence) trustFailures.push("confidence is below threshold");
  if (newSignal.quorum < model.trustPolicy.minimumQuorum) trustFailures.push("trusted-source quorum is not met");
  const trusted = trustFailures.length === 0;
  const comparison = isContradicted
    ? `Assumption "${assumption.label}" expected ${formatValue(assumption.expected)} but the signal reports ${formatValue(newSignal.value)}.`
    : `Signal value ${formatValue(newSignal.value)} does not contradict assumption "${assumption.label}".`;
  const trustReason = trusted ? "" : ` Signal rejected: ${trustFailures.join(", ")}.`;

  return {
    is_contradicted: isContradicted,
    trusted,
    adaptationAllowed: isContradicted && trusted,
    assumptionId: assumption.id,
    reason: `${comparison}${trustReason}`
  };
}

function renderScenarios() {
  list.innerHTML = scenarios.map((scenario) => `
    <article class="scenario ${scenario.id === selected.id ? "selected" : ""}" data-id="${scenario.id}">
      <div class="scenario-kicker">${scenario.kicker}</div>
      <h3>${scenario.title}</h3>
      <p>${scenario.description}</p>
    </article>`).join("");
  list.querySelectorAll(".scenario").forEach((card) => card.addEventListener("click", () => {
    selected = scenarios.find((scenario) => scenario.id === card.dataset.id);
    resetRun();
    renderScenarios();
  }));
}

function resetRun() {
  clearTimeout(timer);
  currentWorldModel = {
    assumptions: selected.worldModel.assumptions.map((assumption) => ({ ...assumption })),
    trustPolicy: { ...selected.worldModel.trustPolicy }
  };
  lastDecision = null;
  lastSignal = null;
  runButton.disabled = false;
  runButton.innerHTML = '<span class="play">▶</span> RUN SCENARIO';
  title.textContent = selected.title;
  worldState.textContent = selected.initial;
  worldConfidence.textContent = selected.confidence;
  renderAssumptions();
  planName.textContent = selected.plan;
  planVersion.textContent = "v1";
  planSteps.innerHTML = selected.steps.map(() => '<span class="plan-step"></span>').join("");
  signal.className = "signal";
  signalText.textContent = "Waiting for observation";
  trace.innerHTML = '<div class="empty-trace"><span>◌</span><p>Run this scenario to watch the agent<br />notice, reason, and adapt in real time.</p></div>';
  traceCount.textContent = "0 EVENTS";
  runId.textContent = "RUN—WAITING";
}

function addEvent(event, index) {
  let kind = event.kind;
  let body = event.body;
  let tag = event.tag;

  if (event.kind === "signal") {
    lastSignal = event.signal;
    lastDecision = detectContradiction(event.signal, currentWorldModel);
    const decisionLabel = lastDecision.is_contradicted
      ? lastDecision.adaptationAllowed ? "CONTRADICTION · TRUSTED" : "CONTRADICTION · QUARANTINED"
      : "NO CONTRADICTION";
    body = `${event.body}<br /><strong>Detector:</strong> ${lastDecision.reason}`;
    tag = decisionLabel;
    signal.className = `signal ${lastDecision.adaptationAllowed ? "changed" : lastDecision.is_contradicted ? "guarded" : ""}`;
    signalText.textContent = lastDecision.adaptationAllowed
      ? "Contradiction detected · adapting"
      : lastDecision.is_contradicted ? "Untrusted contradiction · contained" : "No contradiction detected";
  }

  if (event.kind === "change" && !lastDecision?.adaptationAllowed) {
    kind = "guard";
    body = `Planned adaptation blocked. ${lastDecision?.reason ?? "No trusted contradiction was detected."}`;
    tag = "GUARDED · NO PLAN CHANGE";
  } else if (event.kind === "change") {
    const assumption = currentWorldModel.assumptions.find((item) => item.id === lastDecision.assumptionId);
    assumption.operator = "equals";
    assumption.expected = lastSignal.value;
    body = `<strong>I changed my mind because... ${lastDecision.reason} Evidence: ${lastSignal.evidence} (source: ${lastSignal.source}).</strong> ${event.body}`;
    worldState.textContent = selected.adaptation.worldState;
    worldConfidence.textContent = selected.adaptation.confidence;
    planName.textContent = selected.adaptation.plan;
    planVersion.textContent = "v2";
    planSteps.innerHTML = selected.steps.map((_, step) =>
      `<span class="plan-step ${step < 2 ? "done" : ""} ${step === 2 ? "current" : ""}"></span>`
    ).join("");
    renderAssumptions();
  }

  if (kind === "guard" && lastDecision?.is_contradicted) {
    body = `${lastDecision.reason} ${body}`;
  }
  if (kind === "failure" && event.proof) {
    body = `Reported task status: <strong>${event.proof.reportedStatus}</strong> · exception raised: <strong>${event.proof.exceptionRaised}</strong><br />Actual outcome: <strong>${event.proof.actualOutcome}</strong><br />${body}`;
  }

  const node = document.createElement("article");
  node.className = `trace-event ${kind}`;
  const typeLabel = kind === "change" ? "CHANGE MIND"
    : kind === "guard" ? "GUARDED"
      : kind === "failure" ? "SILENT FAILURE" : "OBSERVE";
  node.innerHTML = `<div class="trace-time">${event.time}</div><div class="trace-marker"></div><div><div class="trace-type">${typeLabel}</div><div class="trace-title">${event.title}</div><div class="trace-body">${body}</div><span class="trace-tag">${tag}</span></div>`;
  if (index === 0) trace.innerHTML = "";
  trace.appendChild(node);
  traceCount.textContent = `${index + 1} EVENTS`;
}

function runScenario() {
  resetRun();
  runButton.disabled = true;
  runButton.innerHTML = '<span class="play">◌</span> RUNNING…';
  runId.textContent = `RUN—${Math.floor(1000 + Math.random() * 8999)}`;
  let index = 0;
  const tick = () => {
    addEvent(selected.events[index], index);
    index += 1;
    if (index < selected.events.length) timer = setTimeout(tick, 900);
    else {
      runButton.disabled = false;
      runButton.innerHTML = '<span class="play">↻</span> RUN AGAIN';
    }
  };
  tick();
}

runButton.addEventListener("click", runScenario);
renderScenarios();
resetRun();
