# 00 — Product vision

> **Status:** Written in Phase 0. Describes intent, not implementation. **Last updated:** 2026-12-21

## One sentence

ORBIT is an intelligent operating system for one person's life: it knows your goals, commitments and habits, and uses that knowledge to plan your days, keep track of what matters and carry out routine actions for you.

## The problem

Ambitious people run their lives across a calendar, a task app, notes, email and their own memory. None of these tools knows about the others, so the person does the integration work by hand: deciding each morning what to do, remembering what was postponed, noticing that a goal has had no attention for three weeks. Chat assistants can talk about this work but do not hold the data, so their answers are generic or invented.

## The idea

Put structured personal data, an AI that reasons over it, persistent memory and scheduled background work in one product. The comparison is a capable chief of staff: someone who knows your situation, remembers what you said, prepares your day, tells you what needs attention, and handles what you delegate.

## Product pillars

1. **A workspace you would use without AI.** Goals, projects, tasks, events and a daily checklist, with a calm, fast interface.
2. **An assistant that acts on real records.** Natural-language requests become validated operations on the user's data, and answers are built from retrieved records.
3. **Background intelligence.** ORBIT prepares the day, notices conflicts and neglected goals, and reminds sparingly, without the user opening the app first.
4. **Memory the user controls.** ORBIT keeps what it learns about the user, shows it, and lets the user correct or delete it.

## Principles

These settle arguments when requirements conflict.

- **Correct before fluent.** A plain "I don't have that information" beats a confident guess. The database is the source of truth for personal records; the model is not.
- **The user stays in control.** Suggestions are proposals until accepted. Consequential and external actions need explicit approval, enforced by the backend.
- **Calm.** Few notifications, a dashboard that shows what matters today, secondary detail one step away.
- **Useful without AI.** Each phase must leave a working product. Deterministic logic comes first; AI is added where judgement or language is needed.
- **Transparent.** A suggestion can explain itself ("why this task today?"), a metric says what it measures, and every AI action is logged with its evidence.
- **Replaceable models.** No business logic depends on one model or vendor.

## What ORBIT is not

- A task manager with a chat box attached.
- A Notion clone or general note-taking tool.
- A generic chatbot with calendar access.
- A statistics dashboard.
- A collection of independent agents talking to each other.
- A thin wrapper around a model API.

## Who it is for

First: one individual (the author), then ambitious professionals, developers, students and creators. The architecture is multi-user from the first migration so that it can become a SaaS product, but team and collaboration features are out of scope.

## What success looks like

- The user opens ORBIT each morning and trusts the proposed plan enough to accept it with small edits.
- The assistant never states something about the user's schedule, tasks or progress that the records do not support.
- Asking "what have I been putting off?" returns the right tasks, with the evidence.
- A week without opening the app still produces a small number of notifications that were worth receiving.
- A new engineer, or a new AI model, can continue development using only this repository.
