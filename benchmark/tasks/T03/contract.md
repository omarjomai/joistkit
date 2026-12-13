---
id: T03
category: create-app
title: Housekeeper CV catalog for a recruitment agency
domain: domestic worker recruitment
origin: real
start: empty
timeBoxMinutes: 480
effortMix: { generic: 40, partlyReusable: 30, domainSpecific: 30 }
reference: { seed: R3-catalog@reference }
uiVocabulary:
  en: ["Candidates", "Add candidate", "Full name", "Nationality", "Age", "Years of experience", "Languages", "Monthly salary", "Status", "Available", "Reserved", "Hired", "Save", "Search", "Filters", "Apply filters", "Clear filters", "Select", "Mark as reserved", "Mark as available", "Hire", "English", "العربية"]
  ar: ["المرشحات", "إضافة مرشحة", "الاسم الكامل", "الجنسية", "العمر", "سنوات الخبرة", "اللغات", "الراتب الشهري", "الحالة", "متاحة", "محجوزة", "تم التوظيف", "حفظ", "بحث", "تصفية", "تطبيق التصفية", "مسح التصفية", "تحديد", "تعيين كمحجوزة", "تعيين كمتاحة", "توظيف"]
---

## Goal

A recruitment agency publishes CVs of housekeepers and hires them out to families. Agency staff
need one admin screen to keep the CV catalog current, find the right candidate fast with search
and filters, and update many candidates at once. The staff work in Arabic and English.

## Acceptance criteria

- AC1: After sign-up, a user can add a candidate (Full name, Nationality, Age, Years of
  experience, Languages, Monthly salary); a new candidate is "Available" and appears in the
  "Candidates" list.
- AC2: Search narrows the list to candidates whose name contains the typed text.
- AC3: Filters by Nationality, minimum Years of experience and Status can be combined; "Clear
  filters" shows every candidate again.
- AC4: Selecting several candidates and choosing "Mark as reserved" or "Mark as available"
  changes all of them at once; candidates that are "Hired" are left unchanged and the screen says
  how many were skipped.
- AC5: "Hire" on a candidate's detail page sets the status to "Hired"; a hired candidate can no
  longer be selected for bulk actions.
- AC6: Choosing "العربية" shows every screen in Arabic with right-to-left layout (the common
  account labels, such as "Sign in", "Sign out" and "Not found", stay as listed in STACK.md in
  both languages); choosing "English" switches back; the choice is kept after signing out and in
  again.
- AC7: A user of another agency who opens a candidate's address sees "Not found".

## Out of scope

- Family-facing portal, contracts, payments, file or photo uploads.
