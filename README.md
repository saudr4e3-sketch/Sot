# OSM FUT Dual Battle

A high-performance, real-time 1v1 tactical football auction game built with FastAPI, Next.js, React, and WebSockets.

## 🎮 Game Overview

**OSM FUT Dual Battle** is an exciting turn-based auction game where two players compete to build their ultimate football team through strategic bidding. The game combines auction mechanics with a sophisticated match simulation engine featuring realistic commentary.

### Core Features

- **Turn-Based Auction System**: 30-second timer per bid with Skip functionality
- **Auction Sequence**: GK → CB → CB → AMF/CM → AMF/CM → CF → CF → Head Coach → Shadow Coach (9 rounds total)
- **Blind Auction**: Bidders see only player name and image, all stats and ratings are hidden
- **Mystery Card & Shadow Coach Logic**: Deficit box and Shadow Coach generate cards precisely (33% Weak, 33% Medium, 33% Strong, 1% Ultra Legendary)
- **Match Simulation**: 40% Luck + 30% Squad Strength + 30% Manager Tactic
- **Real-time Commentary**: Dynamic text-based live match narration
- **Dark Mode UI**: Deep Navy/Slate Blue with Muted Terracotta accents
- **Triple-Layer Image Protection**: Prevents 404 errors on Render deployment
- **Audio Integration**: Stadium sounds, whistles, and auction feedback

## 🏗️ Architecture

### Backend Stack
- **Framework**: FastAPI
- **Real-time Communication**: WebSockets (native, not Socket.IO)
- **Database**: PostgreSQL/SQLite via SQLAlchemy
- **External APIs**: API-Football for player data (optional)

### Frontend Stack
- **Framework**: Next.js 14 (App Router) with React 18 and TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand (`frontend/src/store/gameStore.ts`)
- **Audio**: Web Audio API
- **Real-time**: Native WebSocket client

## 📂 Project Structure


OSM-FUT-Dual-Battle/
├── backend/
│   ├── app/
│   │   ├── init.py
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── database.py
│   │   ├── game/
│   │   │   ├── init.py
│   │   │   ├── auction.py
│   │   │   ├── mystery_card.py
│   │   │   ├── match_engine.py
│   │   │   └── commentary.py
│   │   ├── api/
│   │   │   ├── init.py
│   │   │   ├── players.py
│   │   │   └── websocket.py
│   │   └── utils/
│   │       ├── init.py
│   │       ├── constants.py
│   │       └── image_handler.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/                  # Next.js App Router (layout.tsx, page.tsx, game/)
│   │   ├── components/           # game/ and ui/ components
│   │   ├── hooks/                # useWebSocket.ts and related hooks
│   │   ├── store/
│   │   │   └── gameStore.ts      # Zustand store
│   │   ├── styles/
│   │   │   └── globals.css
│   │   └── types/
│   ├── .env.production
│   ├── next.config.js
│   ├── package.json
│   ├── postcss.config.js
│   ├── tsconfig.json
│   └── tailwind.config.js
├── app/
│   └── data/
│       └── players.json
├── ARCHITECTURE.md
├── DEPLOYMENT_GUIDE.md
├── ENV_VARIABLES_REFERENCE.md
└── README.md

## 🚀 Quick Start

### Prerequisites
- Python 3.9+
- Node.js 18+
- Docker (optional, backend image: `backend/Dockerfile`)

### Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

Frontend Setup
cd frontend
npm install
npm run dev

Frontend environment (`frontend/.env.local` or Vercel): set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` to the backend origin **without** a trailing `/api` (for example `https://osm-fut-backend.onrender.com`); the frontend appends API/WebSocket paths itself. See `ENV_VARIABLES_REFERENCE.md`.

📋 Game Rules (Non-Negotiable)
Auction Mechanics
 * Both players connected via WebSocket to same game room
 * Each bid round lasts 30 seconds
 * Players can bid any amount within their budget or skip
 * Strict Sequence: GK → CB → CB → AMF/CM → AMF/CM → CF → CF → Head Coach (Round 8) → Shadow Coach (Round 9, auto-assigned to Round 8 loser)
 * Blind Auction: During bidding, ONLY name and image visible (applies to players, Head Coach, and Shadow Coach)
 * After bidding: full stats revealed to both players
Mystery Card & Shadow Coach Generation
When a player loses an auction or receives the Shadow Coach:
 * 1% Ultra Legendary (96-99 rating)
 * 33% Legendary (88-95 rating)
 * 33% Medium (75-87 rating)
 * 33% Weak (50-74 rating)
   (Total: 100% - Shadow Coach follows this exact probability curve)
Match Simulation
 * 40% Luck: Random variance for exciting outcomes
 * 30% Squad Strength: Combined outfield player ratings
 * 30% Manager Tactic: Manager rating + card synergy bonus
🎨 Design System
Colors
 * Background: Deep Navy (#0F1419) / Slate Blue (#1A1F2E)
 * Accent: Muted Terracotta (#D4714D)
 * Text: Light Gray (#E8E8E8)
 * Cards: Charcoal (#2C2C3E)
 * Success: Emerald (#10B981)
 * Danger: Crimson (#EF4444)
 * Warning: Amber (#F59E0B)
Typography
 * Font: 'Cairo', Modern Arabic Sans-Serif
 * Style: Minimalist, flat, professional
 * Scale: 12px / 14px / 16px / 20px / 24px / 32px / 48px
Image Protection (Triple Layer)
 * Layer 1: Original API URL with CORS proxy fallback
 * Layer 2: Dynamic SVG generator based on player initials + position
 * Layer 3: Static placeholder per position as last resort
📊 Development Roadmap (150 Points)
Core (50 Points)
 * ✅ WebSocket stability & 2-player sync
 * ✅ CORS/image fetching error resolution
 * ✅ Turn-based timer implementation
 * ✅ Mystery card & Shadow Coach probability logic (fixed to 100%)
Advanced (100 Points)
 * UI/UX polish & design compliance
 * Tactical match analytics dashboard
 * ELO ranking system
 * Professional sound design
 * Scalability optimization
👨‍💻 Developer
Saud Yahya Al-Faifi | 0535103986
📄 License
MIT
Built with precision. Designed for excellence.

