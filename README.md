# 🧠 The Adaptive Agent

> **Most agents commit to a plan and execute it blindly. The world keeps moving.**  
> A dependency-free interactive demo of a reality-aware planning loop:  
> **plan → execute → observe → re-evaluate**

**The Adaptive Agent** continuously validates its structured world model during execution, replans only when trusted signals contradict prior assumptions, and logs transparent `"I changed my mind because..."` traces without losing context or making unsafe transitions.

[![Streamlit App](https://static.streamlit.io/badges/streamlit_badge_black_white.svg)](https://the-adaptive-agent-guek5u46ebyd3ey2cyrnw4.streamlit.app/)

---

## ✨ What It Does

- **Continuous World-Model & Trust Validation:** Assumptions and incoming signals are modeled as structured objects. A deterministic contradiction detector compares each signal with its named world-model assumption and separately checks **source verification**, **confidence**, and **quorum** before permitting any plan revision.
- **Transparent `"I changed my mind because..."` Traces:** Every accepted plan revision logs a literal `"I changed my mind because..."` trace detailing the assumption comparison, supporting evidence, and signal source.
- **Context Preservation & Safe Staged Replacement:** Replacement work is staged before releasing the original booking or dependent task, preserving valid state and preventing unsafe partial transitions.
- **Counterfactual Silent Failure Comparison:** Both operational scenarios highlight how a static plan produces a success-shaped yet incorrect counterfactual outcome when reality shifts.
- **Dual Delivery (Zero-Build Browser & Streamlit):** Runs directly in the browser with zero build steps or package installs, while `app.py` hosts the same interface inside Streamlit by embedding `index.html` along with local CSS and JavaScript (supporting selection across `flight`, `inventory`, and `failure`).

---

## 🧪 Scenarios & Adversarial Test

| Case | Trigger / Signal | Expected Behavior |
| :--- | :--- | :--- |
| **The grounded flight** | A 6-hour airport closure invalidates the ETA | Triggers a route change, logs `"I changed my mind because..."`, stages replacement routing safely, and contrasts against the static plan's silent failure. |
| **The empty shelf** | An inventory count contradicts the stock system | Adds a compatibility guard before using a substitute, preserves valid context, and contrasts against the static plan's silent failure. |
| **The noisy signal** *(Adversarial)* | An unsigned webhook conflicts with trusted monitors | Provenance, confidence, and quorum checks **quarantine** the untrusted signal instead of allowing it to steer the agent. |

---

## 🏗️ Architecture Snapshot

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
🚀 Run Locally
Option 1: Static Browser Demo (No Install Required)
Open index.html directly in your browser, or serve the folder locally:

Bash
py -m http.server 4173
Then open http://localhost:4173.

Option 2: Streamlit Interface (app.py)
Bash
py -m pip install -r requirements.txt
py -m streamlit run app.py
The Streamlit app lets you choose between flight, inventory, and failure while embedding index.html with its local CSS and JavaScript.

Live Demo
👉 Launch The Adaptive Agent on Streamlit

📝 Notes
AI tools used: Copilot SDK in VS Code for implementation assistance.

Dependencies: The static browser demo remains dependency-free; the Python interface uses Streamlit.

Scope: Out of scope: connecting to real logistics, inventory, or monitoring APIs; this is a deterministic simulation of the control loop.
