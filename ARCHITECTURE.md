# Twiggy Genie — Architecture Overview

## Layered Architecture
1. **Presentation Layer (`src/`)**: 18 React pages inside a collapsible responsive SaaS dashboard shell (`AppShell.tsx`), hybrid Auth (`AppContext.tsx`), safe React Markdown renderer (`MarkdownLite.tsx`), Recharts visualizations, Framer Motion transitions, and SSE client (`LiveOrderTrackingPage`).
2. **Backend API (`server/app.ts`)**: Express server exposing REST endpoints for auth, profile, restaurants, menus, cart, orders, SSE stream, conversations, Genie AI chat, and MCP inspector.
3. **Shared Tool & Guardrail Engine (`server/tools/handlers.ts`, `server/guardrails.ts`)**: Exact 8 MCP tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) shared identically between Genie AI and `/mcp` clients.
4. **Protocol & AI Layer (`server/mcp.ts`, `server/agent/genie.ts`)**:
   - Streamable HTTP JSON-RPC 2.0 server via `@modelcontextprotocol/sdk` at `/mcp`.
   - Server-side Gemini Interactions API loop (`gemini-helium`) isolating untrusted restaurant data inside `<untrusted_data>` tags.
5. **Data Persistence**:
   - Official catalog loaded and Zod-validated from `/public/assets/aistudio/` (`restaurants_4b5456c2.json`, `dishes_c83e1dea.json`, `intents_9135aee9.json`).
   - Operational commerce state protected by a transactional Promise mutex (`server/store.ts`) backed by `data/twiggy-store.json`.
   - User-scoped profile, favorites, recently viewed, and synced orders persisted in **Firebase Firestore** (`ai-studio-0b30733c-f009-49d4-aaf4-9ab4d183e216`) protected by hardened `firestore.rules`.
