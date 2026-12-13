---
id: SMOKE
category: smoke
title: Hello benchmark
start: empty
timeBoxMinutes: 30
uiVocabulary:
  en: ["Hello benchmark"]
---

## Goal

Create the smallest app that satisfies the stack and runtime requirements in STACK.md. It is used
only to check that the benchmark tooling works; it is not part of the measured task set.

## Acceptance criteria

- AC1: Opening the app shows a page whose main heading is "Hello benchmark".
- AC2: `GET /health` returns HTTP 200.

## Out of scope

- Accounts, database tables, and any other screens.
