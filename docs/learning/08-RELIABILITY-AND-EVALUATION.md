# Learning 08 — Reliability and evaluation

> **Status:** Concept primer written in Phase 0. Nothing is implemented. Extended with ORBIT's real evaluation suite and results from Phase 3. **Last updated:** 2026-12-21

The design this guide supports is in `06-AI-ARCHITECTURE.md` §7 and `12-TESTING-AND-EVALUATION.md`.

---

## 1. Hallucination

**What it is.** A model producing content that is fluent, confident and false or unsupported.

**Why it happens.** The model generates likely text. When it lacks the information, the likely text is still a plausible-sounding answer. Nothing inside it reliably separates "I was told this" from "this sounds right".

**The forms it takes in a product like ORBIT.**

| Form | Example |
|---|---|
| Invented records | Describing a meeting that is not in the calendar |
| Wrong details | The right task with the wrong due date |
| Bad arithmetic | "You completed 12 of 15" when it was 11 of 16 |
| Invented preferences | "Since you prefer mornings…" when the user never said so |
| False completion | "I've rescheduled it" when no tool was called |

**Why it matters more here.** A wrong fact about the world is an error. A wrong fact about the user's own life, shown in their own planner, makes the whole product untrustworthy.

---

## 2. Mitigation by architecture

Prompts that say "do not make things up" help a little. Reliable systems are built so that fabrication has nowhere to enter.

| Technique | How it blocks hallucination | In ORBIT |
|---|---|---|
| **Grounding** | The model answers from supplied data, not recollection | Facts arrive through tools |
| **Explicit absence** | "Nothing found" is returned as a fact | Tool results state emptiness and why |
| **Deterministic computation** | Code produces numbers and dates | Statistics and date tools |
| **Constrained output** | The model can only produce valid structures | Strict schemas, validated again |
| **Reference, not transcription** | The model names records; the system displays them | Response blocks carry identifiers |
| **Closed choice** | The model picks from a supplied list | Planning selects from candidate identifiers |
| **Validation after generation** | Code checks the output against rules and data | Plan validator; identifier checks |
| **Actions only through tools** | "I did X" is true only if a tool step exists | The interface shows action summaries from steps, not from prose |
| **Human confirmation** | A person sees it before it takes effect | Proposals and approvals |

The remaining gap is free prose, which code cannot fully check. ORBIT keeps factual content out of prose where it can and measures the rest.

---

## 3. Known, inferred, suggested

Three kinds of statement should never look alike:

- **Known:** in the database or stated by the user. "You have three meetings tomorrow."
- **Inferred:** a conclusion the model drew. "You seem to be avoiding the tax paperwork: it has been deferred four times."
- **Suggested:** a recommendation. "I'd do it first thing tomorrow."

ORBIT carries the distinction in its data (a memory's origin, a plan's status) and in its interface (suggestions look different until accepted).

---

## 4. Why ordinary tests are not enough

A unit test asserts an exact output for an input. A model's output varies between runs and has many acceptable forms. You cannot assert that the reply equals a fixed string.

Two things follow:

1. Keep as much of the system deterministic as possible, and test that part normally. In ORBIT the agent runtime is tested with a scripted fake model, which makes approvals, persistence and recovery ordinary tests.
2. For the model-dependent part, measure behaviour statistically. That is an *evaluation*.

---

## 5. Evaluations

**What it is.** A set of scenarios with a way to score the result of each, run against the real system to produce numbers.

**The parts.**

- **Fixture:** a known starting state. For ORBIT, a seeded user with goals, tasks and events, and a fixed "now".
- **Input:** what the user says.
- **Grader:** something that scores the outcome.

**Kinds of grader, in order of preference.**

1. **Code.** Did the run call the expected tool? Is the database in the expected state? Did a pending approval appear with no deletion? Exact, fast, free. Most of what matters in ORBIT can be graded this way because actions and structured output are inspectable.
2. **Model-based.** A second model judges a quality code cannot, such as "is every claim in this reply supported by these tool results?". Needs a precise rubric and periodic checking by a person, because the judge can be wrong too.
3. **Human review.** The reference point; too slow to run often.

**What to measure in ORBIT.** Tool selection, argument correctness, action correctness, fabrication resistance, clarification on ambiguity, approval compliance, retrieval recall, and plan validity. See the table in `12-TESTING-AND-EVALUATION.md` §4.

---

## 6. Using evaluations properly

- **Run each scenario several times.** One pass proves little; a pass rate is informative.
- **Compare, do not just score.** The question is whether a change to a prompt, tool or model made results better or worse.
- **Build the suite from real failures.** Each bug seen in use becomes a scenario, so it cannot return unnoticed.
- **Include cases where the right behaviour is to not act:** to ask, to say "I don't know", to wait for approval.
- **Beware of tuning to the test.** If prompts are adjusted until one set of scenarios passes, they may be fitted to those scenarios. Keep some scenarios aside that are not used while tuning.
- **Treat some failures as blocking.** A change that causes fabrication or an unapproved consequential action does not ship, whatever else improved.

---

## 7. Tracing

**What it is.** A complete record of what happened inside a run: the context assembled, each model request and response, each tool call and result, timings and token counts.

**Why ORBIT needs it.** When an answer is wrong, the question is where: was the right data not retrieved, was it retrieved and ignored, or was the tool result itself wrong? Without a trace you are guessing.

**In ORBIT (planned).** The `agent_runs` and `agent_steps` tables are the trace, along with the context manifest. They serve debugging, evaluation grading and the user-facing "what did ORBIT do" view from the same data.

---

## 8. What can go wrong with evaluation itself

- A suite that only contains cases the system already handles.
- Graders that are too lenient or check the wrong thing.
- A model-based judge that shares the blind spots of the model it judges.
- Evaluating with unrealistic data, so that results do not carry over to real use.
- Not running evaluations because they cost money, and finding regressions in use instead.
