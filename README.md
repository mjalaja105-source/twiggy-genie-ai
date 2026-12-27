# Twiggy Genie
### Your Food. Your Preferences. Your AI.

An AI-powered food ordering platform built with React 19, TypeScript, Tailwind CSS v4, Express, Firebase Firestore/Auth, Google Gemini Interactions API, and the official Model Context Protocol (MCP) SDK.

## Key Capabilities
- **Official Dataset**: 120 restaurants (`R001–R120`), 3,000 dishes (`D0001–D3000`), and 40 evaluation intents preserved with original IDs and Haversine ETA modeling.
- **Genie AI Assistant**: Server-side Gemini (`gemini-helium`) function calling wired directly to the 8 shared MCP tool handlers with inline execution traces and conversation persistence.
- **Remote MCP Server (`/mcp`)**: Official `@modelcontextprotocol/sdk` Streamable HTTP transport speaking JSON-RPC 2.0 with Bearer token authentication.
- **G1–G5 Server-Side Guardrails**:
  - **G1 Allergen Protection** (including missing metadata blocking)
  - **G2 Dietary Protection** (`veg`, `jain`, `eggetarian`, `nonveg`)
  - **G3 Budget & High-Value Gate** (server totals + delivery + 5% GST, renewed approval > ₹2,000)
  - **G4 Prompt Injection Shield** (`<untrusted_data>` isolation)
  - **G5 Single-Use Confirmation Token** (cryptographic 5-min TTL bound to cart version & fingerprint)
- **Live SSE Order Tracking**: Real-time order lifecycle transitions over `GET /api/orders/:order_id/stream`.

## Commands
- `npm run dev` — Start full-stack Express + Vite server on port 3000
- `npm run build` — Build production React bundle into `dist/`
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run Vitest automated test suite
- `npm run eval` — Run official evaluation intents and write `evaluation/eval-report.json`

## Security Note
In this environment, persistent user profile/favorites/order-history sync uses **Firebase Firestore** with hardened `firestore.rules` (Eight Pillars, ESLint-verified and deployed). Please review and harden the security rules further before sharing broadly.
