# LuminaFind — Autonomous AI Lost & Found Detective

**LuminaFind** is a full-stack, context-aware AI Lost & Found platform built for the **"Lost & Found Detective"** challenge vertical. Deployed for the **Annamacharya College (AITS / Annamacharya University), New Boyanapalli, Rajampet** campus (`14.1833° N, 79.1666° E`), it pairs a transparent **4-Stage Agentic Detective Pipeline** powered by **Gemini 2.5 Flash** (`@google/genai`) with **Firebase Authentication**, **Cloud Firestore**, and an **Apple Liquid Glass + Aurora Lava** multi-page interface.

---

## 1. Chosen Vertical

- **Challenge Vertical**: **Lost & Found Detective** — Autonomous multimodal item matching, zero-leakage blind ownership verification, and safe campus recovery handoff.
- **Persona & Real-World Context**: Designed for students, faculty, and campus security across **Annamacharya College, New Boyanapalli** (College Canteen & Cafeteria, Main Building, New Building, Central Library, CSE/AI Lab Block, ECE/EEE Block, Mechanical & Civil Block, PG Block, Main Auditorium, Sankeerthana Gents Hostel, and Bahudha Women's Hostel).

---

## 2. Approach and Logic

LuminaFind replaces unverified bulletin boards—where false claims and missing context prevent legitimate item recovery—with a deterministic + generative **4-Agent Detective Workflow** and a **Context-Aware Detective Assistant Decision Engine** (`evaluateUserContextDecision`):

1. **Logical Decision Making Based on User Context**:
   - The **Context-Aware Detective Assistant** continuously evaluates the user's real-time state (authentication status, active reports, high-confidence spatio-temporal matches, and verified handoffs) to surface the highest-priority recommended action and campus checkpoint.
2. **Stage 1 — Vision & Intake Agent (`/api/gemini/intake`)**:
   - Inspects uploaded item photos (compressed client-side via `HTMLCanvasElement` to `< 350 KB`) and text descriptions using `gemini-2.5-flash` with strict `Type.OBJECT` response schemas.
   - Extracts structured metadata (`category`, `primaryColor`, `secondaryColor`, `brandModel`, `distinctiveMarks`) and isolates **3 private `verificationTraits`** inside a restricted `/item_secrets/{itemId}` collection so public browsers cannot read the answers.
3. **Stage 2 — Spatio-Temporal & Semantic Matcher Agent (`/api/gemini/match` + `src/utils/geo.ts`)**:
   - Cross-examines opposite-status reports (`Lost` vs. `Found`) using a calibrated 3-vector weighted formula:
     $$\text{MatchScore} = 0.55 \times S_{\text{semantic}} + 0.25 \times S_{\text{spatial}}(d_{\text{Haversine}}) + 0.20 \times S_{\text{temporal}}(\Delta t)$$
   - Displays a transparent **Match Breakdown Inspector** explaining why Gemini correlated the pair.
4. **Stage 3 — Ownership Verification Agent (`/api/gemini/challenges` & `/api/gemini/verify`)**:
   - Converts hidden verification traits and finder-authored detail prompts into **3 blind challenge questions** without leaking the underlying secret.
   - Evaluates the claimant's submitted answers and returns a calibrated `verified` ($\ge 70\%$ confidence) or `rejected` verdict with transparent reasoning.
5. **Stage 4 — Recovery & Notification Agent (`src/agents/detectivePipeline.ts`)**:
   - Enforces a strict 5-state lifecycle state machine (`Reported` → `Matched` → `Pending Verification` → `Verified` → `Recovered`), dispatches real-time notifications, and generates a 4-step safe campus handoff checklist.

---

## 3. How the Solution Works

1. **Multi-Page Liquid Glass Navigation**:
   - **Intro Story (`IntroLandingPage.tsx`)**: Scrollytelling walkthrough that reveals all 4 detective activity stages as you scroll down and presents a Google Sign-In & section launch portal at the bottom.
   - **Live Feed (`ItemFeed.tsx`)**: Real-time gallery of lost and found campus items with category filters, photo uploads, and one-click ownership verification claims.
   - **Finder Lounge (`CommunityChannelSection.tsx`)**: Discord-style interactive campus channels (`#general-lost-and-found`, `#found-item-photo-drops`, `#timepieces-and-jewelry`, `#tech-and-audio-gear`, `#bags-keys-and-id`) where finders drop item photos and ask claimants verification details.
   - **4-Agent Pipeline (`DetectiveWorkspace.tsx`)**: Live telemetry trace of Stages 1–4 and the interactive 3-vector Match Breakdown Inspector.
   - **My Dashboard (`UserDashboard.tsx`)**: Personal reports, active matches, and recovery notifications.
2. **Evaluation Focus Areas Alignment**:
   - **Code Quality**: Strict TypeScript, modular hooks/services/agents separation, zero lint or compiler warnings.
   - **Security**: Server-side Gemini API proxy (`/api/gemini/*` in `api/index.ts` & `server.ts`), zero client-exposed API keys, input sanitization (`src/utils/validation.ts`), and Eight-Pillar `firestore.rules` with private `/item_secrets` and `/users/{uid}/private` isolation.
   - **Efficiency**: Client-side canvas image compression, `React.lazy` + `Suspense` route code-splitting, GPU-composited Aurora Lava animations (`transform`/`opacity`), and total repository footprint `< 1.5 MB` (well under the 10 MB limit).
   - **Testing**: 18 automated unit and integration tests via Vitest covering Haversine math, temporal scoring, input sanitization, state-machine transitions, context-aware decision logic, and Firestore security rules.
   - **Accessibility**: Semantic landmarks, ARIA tablists/dialogs, keyboard `Escape` modal handling, high-contrast Light/Dark Liquid Glass themes, and `@media (prefers-reduced-motion: reduce)` support.

---

## 4. Assumptions Made

1. **Campus Geography**: Preset coordinates and handoff checkpoints are centered on the **Annamacharya College (AITS / Annamacharya University), New Boyanapalli, Rajampet** campus (`14.1822° N–14.1844° N, 79.1658° E–79.1672° E`), while custom latitude/longitude coordinates remain editable for off-campus losses.
2. **Zero-Crash Graceful Fallback**: If `GEMINI_API_KEY` or Firebase credentials are not configured in a local or preview environment, the backend and client automatically fall back to deterministic multimodal extraction, heuristic semantic scoring, and local storage persistence so the application never crashes.
3. **Privacy of Verification Cues**: When a finder uploads a found item photo, any hidden verification details are stored separately from public item metadata so only a claimant who knows the physical item can pass Stage 3 verification.

---

## 5. Local Development, Testing & Deployment

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Run the Vitest unit & integration test suite (18 tests)
npm test

# 4. Run TypeScript & Firestore Security Rules verification
npm run lint
npx eslint firestore.rules

# 5. Start the full-stack Express + Vite server on port 3000
npm run dev

# 6. Production build (Vercel / Cloud Run compatible)
npm run build
```
