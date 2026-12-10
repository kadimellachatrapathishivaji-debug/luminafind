# LuminaFind — AI Lost & Found Detective

**LuminaFind** is an AI-powered Lost & Found platform built for the **"Lost & Found Detective"** challenge. It matches lost and found items across images, physical descriptions, geographic coordinates, and timestamps through a transparent **4-Stage Agentic Pipeline** powered by **Gemini 2.5 Flash** (`@google/genai`), **Firebase Authentication**, and **Cloud Firestore**, wrapped in an **Apple-inspired Liquid Glass** interface.

---

## 1. Architecture & 4-Agent Detective Workflow

1. **Stage 1 — Vision & Intake Agent (`/api/gemini/intake`)**:
   - Analyzes uploaded item photos (compressed client-side via `HTMLCanvasElement`) and text reports using `gemini-2.5-flash` structured JSON schemas (`responseSchema`).
   - Extracts `category`, `primaryColor`, `secondaryColor`, `brandModel`, `distinctiveMarks`, and isolates **3 private `verificationTraits`** into a restricted Firestore collection (`/item_secrets/{itemId}`) so only the true owner can verify ownership.
2. **Stage 2 — Spatio-Temporal & Semantic Matcher Agent (`/api/gemini/match` + `src/utils/geo.ts`)**:
   - Compares new reports against opposite-status items (`Lost` vs. `Found`) using a weighted 3-vector score:
     - **Gemini Visual & Semantic Similarity** (55% weight)
     - **Spatial Proximity via Haversine Great-Circle Distance** (25% weight)
     - **Temporal Plausibility Window** (20% weight, verifying `foundTimestamp >= lostTimestamp` within a realistic recovery window)
   - Provides an interactive **Match Breakdown Inspector** explaining *why* the AI flagged the match.
3. **Stage 3 — Ownership Verification Agent (`/api/gemini/challenges` & `/api/gemini/verify`)**:
   - Synthesizes 3 zero-leakage blind challenge questions from the hidden verification traits.
   - Evaluates the claimant's submitted answers to produce a `verified` or `rejected` verdict with a calibrated confidence score and detailed reasoning.
4. **Stage 4 — Recovery & Notification Agent (`src/agents/detectivePipeline.ts`)**:
   - Enforces the item lifecycle state machine (`Reported` → `Matched` → `Pending Verification` → `Verified` → `Recovered`), logs real-time notifications, and generates a 4-step safe public handoff checklist.

---

## 2. Google Services Integration

- **Gemini API (`@google/genai`)**: Server-side endpoints in `server.ts` using `gemini-2.5-flash` with strict `Type.OBJECT` response schemas.
- **Firebase Authentication**: Google Sign-In via `signInWithPopup` and `GoogleAuthProvider`.
- **Cloud Firestore**: Real-time persistence across `/users`, `/users/{userId}/private`, `/items`, `/item_secrets`, `/matches`, `/verifications`, and `/notifications`, hardened with Eight-Pillar `firestore.rules`.
- **Zero-Crash Demo Mode Fallback**: Automatically operates with Annamacharya College (AITS), New Boyanapalli campus building presets and local persistence when previewed without live credentials.

---

## 3. Local Development & Testing

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Run the Vitest unit & integration test suite
npm test

# 4. Run Firestore Security Rules lint & invariant tests
npx eslint firestore.rules
npx --yes tsx --test firestore.rules.test.ts

# 5. Start the full-stack Express + Vite server on port 3000
npm run dev
```

---

## 4. Cloud Run Deployment

Build and deploy the multi-stage container image (serving on port `8080` with SPA fallback):

```bash
gcloud run deploy luminafind \
  --source . \
  --region asia-east1 \
  --port 8080 \
  --allow-unauthenticated
```
