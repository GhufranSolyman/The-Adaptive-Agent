"""Streamlit app and decision model for the Adaptive Agent demo.

Run with ``streamlit run app.py``.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import TypeAlias

import streamlit as st
import streamlit.components.v1 as components


Value: TypeAlias = bool | int | float | str


@dataclass(frozen=True)
class Assumption:
    id: str
    field: str
    label: str
    operator: str
    expected: Value


@dataclass(frozen=True)
class TrustPolicy:
    minimum_confidence: float = 0.7
    minimum_quorum: int = 2

    def __post_init__(self) -> None:
        if not 0 <= self.minimum_confidence <= 1:
            raise ValueError("Minimum confidence must be between 0 and 1.")
        if self.minimum_quorum < 0:
            raise ValueError("Minimum quorum cannot be negative.")


@dataclass(frozen=True)
class Signal:
    assumption_id: str
    field: str
    value: Value
    evidence: str
    source: str
    source_verified: bool
    confidence: float
    quorum: int


@dataclass(frozen=True)
class Decision:
    is_contradicted: bool
    trusted: bool
    adaptation_allowed: bool
    reason: str


@dataclass(frozen=True)
class SilentFailureProof:
    reported_status: str
    exception_raised: bool
    actual_outcome: str


@dataclass(frozen=True)
class Scenario:
    id: str
    title: str
    initial_plan: str
    assumption: Assumption
    signal: Signal
    replacement_plan: str | None = None
    replacement_verified: bool = False
    replacement_confirmation: str | None = None
    adapted_outcome: str | None = None
    silent_failure: SilentFailureProof | None = None


@dataclass(frozen=True)
class TraceEvent:
    title: str
    body: str
    tag: str


def detect_contradiction(
    new_signal: Signal,
    assumptions: tuple[Assumption, ...],
    trust_policy: TrustPolicy,
) -> Decision:
    """Compare a signal with an explicit assumption and enforce trust policy."""
    if not 0 <= new_signal.confidence <= 1:
        raise ValueError("Signal confidence must be between 0 and 1.")
    if new_signal.quorum < 0:
        raise ValueError("Signal quorum cannot be negative.")

    assumption = next(
        (
            item
            for item in assumptions
            if item.id == new_signal.assumption_id and item.field == new_signal.field
        ),
        None,
    )
    if assumption is None:
        return Decision(
            is_contradicted=False,
            trusted=False,
            adaptation_allowed=False,
            reason=(
                f'No matching explicit assumption for signal "{new_signal.field}"; '
                "no plan change is allowed."
            ),
        )

    if assumption.operator == "equals":
        is_contradicted = (
            isinstance(new_signal.value, bool) != isinstance(assumption.expected, bool)
            or new_signal.value != assumption.expected
        )
    elif assumption.operator == "atLeast":
        if (
            isinstance(new_signal.value, bool)
            or not isinstance(new_signal.value, (int, float))
            or isinstance(assumption.expected, bool)
            or not isinstance(assumption.expected, (int, float))
        ):
            raise TypeError('"atLeast" assumptions require numeric values.')
        is_contradicted = new_signal.value < assumption.expected
    else:
        raise ValueError(f"Unsupported assumption operator: {assumption.operator}")

    trust_failures = []
    if not new_signal.source_verified:
        trust_failures.append("source is unverified")
    if new_signal.confidence < trust_policy.minimum_confidence:
        trust_failures.append("confidence is below threshold")
    if new_signal.quorum < trust_policy.minimum_quorum:
        trust_failures.append("trusted-source quorum is not met")

    trusted = not trust_failures
    if is_contradicted:
        reason = (
            f'Assumption "{assumption.label}" expected {assumption.expected} '
            f"but the signal reports {new_signal.value}."
        )
    else:
        reason = (
            f'Signal value {new_signal.value} does not contradict assumption '
            f'"{assumption.label}".'
        )
    if trust_failures:
        reason += f" Signal rejected: {', '.join(trust_failures)}."

    return Decision(
        is_contradicted=is_contradicted,
        trusted=trusted,
        adaptation_allowed=is_contradicted and trusted,
        reason=reason,
    )


SCENARIOS = (
    Scenario(
        id="flight",
        title="The grounded flight",
        initial_plan="Deliver via air freight",
        assumption=Assumption(
            "airport-open", "airport_open", "Airport operational", "equals", True
        ),
        signal=Signal(
            "airport-open",
            "airport_open",
            False,
            "Airport operations closure notice",
            "Airport operations",
            True,
            0.99,
            3,
        ),
        replacement_plan="Rail + local courier",
        replacement_verified=True,
        replacement_confirmation=(
            "Rail capacity and courier handoff confirmed; original flight booking "
            "released only after confirmation."
        ),
        adapted_outcome="Package delivered 18 minutes ahead of the revised window.",
        silent_failure=SilentFailureProof(
            "SUCCESS",
            False,
            "Package arrives six hours late; delivery SLA breached.",
        ),
    ),
    Scenario(
        id="inventory",
        title="The empty shelf",
        initial_plan="Use component K-17",
        assumption=Assumption(
            "k17-stock", "usable_units", "Usable K-17 units", "atLeast", 40
        ),
        signal=Signal(
            "k17-stock",
            "usable_units",
            2,
            "Verified cycle count",
            "Warehouse cycle count",
            True,
            0.98,
            2,
        ),
        replacement_plan="Use component K-18 + compatibility check",
        replacement_verified=True,
        replacement_confirmation=(
            "Engineering validated K-18; assembly proceeds after the compatibility "
            "check. Existing work is retained."
        ),
        adapted_outcome="40 units shipped after the compatibility check.",
        silent_failure=SilentFailureProof(
            "SUCCESS",
            False,
            "Only 2 of 40 units assembled; shipment is short.",
        ),
    ),
    Scenario(
        id="failure",
        title="The noisy signal",
        initial_plan="Continue scheduled release",
        assumption=Assumption(
            "database-healthy",
            "database_healthy",
            "Database healthy",
            "equals",
            True,
        ),
        signal=Signal(
            "database-healthy",
            "database_healthy",
            False,
            "Unsigned webhook payload",
            "Anonymous webhook",
            False,
            0.25,
            0,
        ),
    ),
)


def run_scenario(scenario: Scenario) -> tuple[TraceEvent, ...]:
    """Return an auditable trace without performing external side effects."""
    policy = TrustPolicy()
    decision = detect_contradiction(
        scenario.signal, (scenario.assumption,), policy
    )
    events = [
        TraceEvent(
            "Plan initialized",
            f"Active plan: {scenario.initial_plan}.",
            "PLAN v1",
        ),
        TraceEvent(
            "Signal received",
            (
                f"{decision.reason} Evidence: {scenario.signal.evidence} "
                f"(source: {scenario.signal.source}; "
                f"confidence: {scenario.signal.confidence:.0%}; "
                f"quorum: {scenario.signal.quorum})."
            ),
            "CONTRADICTION · TRUSTED"
            if decision.adaptation_allowed
            else "CONTRADICTION · QUARANTINED"
            if decision.is_contradicted
            else "NO CONTRADICTION",
        ),
    ]

    if not decision.adaptation_allowed:
        events.append(
            TraceEvent(
                "Adaptation contained",
                "The signal is quarantined; the active plan remains unchanged.",
                "GUARDED · NO PLAN CHANGE",
            )
        )
    else:
        if scenario.replacement_plan is None:
            raise ValueError(
                f"Scenario {scenario.id!r} allows adaptation but has no replacement plan."
            )
        events.append(
            TraceEvent(
                "Plan staged",
                (
                    "I changed my mind because... "
                    f"{decision.reason} Evidence: {scenario.signal.evidence} "
                    f"(source: {scenario.signal.source}). "
                    f"Staging {scenario.replacement_plan}; the original plan "
                    "and its valid context remain on hold."
                ),
                "PLAN v2 · STAGED",
            )
        )
        if not scenario.replacement_verified:
            events.append(
                TraceEvent(
                    "Replacement not verified",
                    "Original plan remains on hold; dependent actions are not executed.",
                    "SAFE STOP · NO COMMIT",
                )
            )
        else:
            events.append(
                TraceEvent(
                    "Replacement verified",
                    scenario.replacement_confirmation or "Replacement verified.",
                    "COMMIT AFTER VALIDATION",
                )
            )
            events.append(
                TraceEvent(
                    "Adapted outcome",
                    scenario.adapted_outcome or "Adapted plan completed.",
                    "ADAPTED · SUCCESS",
                )
            )

    if scenario.silent_failure is not None:
        proof = scenario.silent_failure
        events.append(
            TraceEvent(
                "Counterfactual · original plan",
                (
                    f"Reported task status: {proof.reported_status}; "
                    f"exception raised: {proof.exception_raised}. "
                    f"Actual outcome: {proof.actual_outcome}"
                ),
                "SILENT FAILURE · FALSE SUCCESS",
            )
        )
    return tuple(events)


def load_demo_html() -> str:
    """Load the browser demo and inline its local CSS and JavaScript assets."""
    app_directory = Path(__file__).resolve().parent
    html = (app_directory / "index.html").read_text(encoding="utf-8")
    styles = (app_directory / "styles.css").read_text(encoding="utf-8")
    script = (app_directory / "app.js").read_text(encoding="utf-8")

    stylesheet_tag = '<link rel="stylesheet" href="styles.css" />'
    script_tag = '<script src="app.js"></script>'
    if html.count(stylesheet_tag) != 1 or html.count(script_tag) != 1:
        raise RuntimeError(
            "Expected one local stylesheet link and one app.js script tag in index.html."
        )

    html = html.replace(stylesheet_tag, f"<style>\n{styles}\n</style>", 1)
    return html.replace(script_tag, f"<script>\n{script}\n</script>", 1)


def main() -> None:
    st.set_page_config(
        page_title="The Adaptive Agent",
        page_icon="✦",
        layout="wide",
        initial_sidebar_state="collapsed",
    )
    components.html(load_demo_html(), height=2700, scrolling=True)


if __name__ == "__main__":
    main()