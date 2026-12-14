# CivicServe — Riverbend City Resident Services

CivicServe is a complete public service portal for the residents of Riverbend
City: apply for certificates, licences and connections, pay utility bills,
book service-centre appointments, report street problems and track every
request with a reference number.

## Features

- **Task-first home page** — Apply / Track / Report a problem, service search,
  category grid, popular services, city statistics, notices, testimonials,
  service centres, FAQ and newsletter signup.
- **18 services in 8 resident-friendly categories** (Certificates & ID,
  Bills & Payments, Roads & Lighting, Waste & Recycling, Water, Permits &
  Licences, Parks & Community, Transport) with search, category filters,
  sorting by popularity / fee / processing time / rating, and saved services.
- **Service detail pages** — eligibility, interactive document checklist,
  fee breakdown, steps timeline and related services.
- **Guided multi-step application** with per-step validation, progress bar,
  draft autosave, account prefill, review screen and a reference number
  (for example `CS-2026-104827`).
- **Tracking** for applications and problem reports with a dated status
  timeline, plus your recent requests on the device.
- **Report a problem** — potholes, streetlights, waste, water, drainage and
  parks, with ward, urgency and optional photo; trackable by reference.
- **Appointments** — 4 service centres, next 14 open days, live time slots
  with booked slots marked, token numbers, cancellation.
- **Bills & payments** — account lookup with itemised water / sewerage /
  waste / holding-tax breakdown, payment flow, instant receipt with
  transaction ID and payment history.
- **Notices** with category filters, search and full-text reading view.
- **Service centres** with photos, hours, phone numbers and queue waits.
- **Accounts** — signup, login, password reset, dashboard with applications
  (withdraw), reports, appointments, payments, saved services,
  notifications, profile editing and password change. Passwords are stored
  only as salted SHA-256 hashes in the browser; data persists in
  `localStorage`.
- **Accessibility** — dark/light theme, larger-text toggle, large tap
  targets, high-contrast palette, fully responsive phone-first layout.

## Tech

Static HTML, CSS and JavaScript (`style.css`, `data.js`, `app.js`) — no build
step, ready for GitHub Pages or any static host. All photography is from
Pexels under its free licence; see `images/SOURCES.md`.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```
