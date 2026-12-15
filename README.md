# The Adaptive Agent

A dependency-free interactive demo of a reality-aware planning loop:

**plan → execute → observe → re-evaluate**

The agent continuously validates its world model, replans when trusted signals contradict assumptions, and logs transparent “I changed my mind because...” traces without losing context.

The browser demo includes two production-style scenarios with explicit counterfactual silent failures, plus an adversarial test showing how an untrusted contradictory signal is contained instead of steering the agent. `app.py` hosts the same interface in Streamlit by embedding `index.html` with its local CSS and JavaScript.

## Run locally

No build step or package install is required. Open `index.html` in a browser, or serve the folder:

```powershell
py -m http.server 4173
```

Then open <http://localhost:4173>.

Install the Streamlit dependency and launch the Python interface with:

```powershell
py -m pip install -r requirements.txt
py -m streamlit run app.py
```

The Streamlit app lets you choose between `flight`, `inventory`, and `failure`.

## What to look for

- **The grounded flight**: a 6-hour airport closure invalidates the ETA and triggers a route change.
- **The empty shelf**: an inventory count contradicts the stock system and adds a compatibility guard before using a substitute.
- **The noisy signal**: an unsigned webhook conflicts with trusted monitors; provenance and quorum checks contain the attempted adaptation.

Assumptions and signals are structured objects in both implementations. A deterministic contradiction detector compares each signal with its named world-model assumption and separately checks source verification, confidence, and quorum before allowing a plan change. Every accepted change includes the literal trace “I changed my mind because...” followed by the assumption comparison, evidence, and source. Replacement work is staged before the original booking or dependent work is released, so valid context is retained and a failed assumption does not trigger an unsafe partial transition. The two operational scenarios also show the static plan's success-shaped but incorrect counterfactual outcome.

## Architecture snapshot

```text
structured assumptions + trust policy
    ↓
plan → execute → observe new evidence
                    ↓
       compare signal with assumption
              ↙              ↘
          continue       contradiction?
                          ↙          ↘
                     quarantine    trusted evidence?
                                    ↙           ↘
                                adapt       quarantine
```

## Notes

- AI tools used: Copilot SDK in VS Code for implementation assistance.
- The static browser demo remains dependency-free; the Python interface uses Streamlit.
- Out of scope: connecting to real logistics, inventory, or monitoring APIs; this is a deterministic simulation of the control loop.
