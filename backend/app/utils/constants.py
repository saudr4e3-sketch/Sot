import os
from dotenv import load_dotenv

load_dotenv()

# CORS - include local development and deployed frontend domains
CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://localhost:3001,https://sot-2.onrender.com",
    ).split(",")
    if origin.strip()
]

# Auction Constants
AUCTION_POSITIONS = [
    "GK",
    "DEF",
    "DEF",
    "MID",
    "MID",
    "ATT",
    "ATT",
    "MGR",
    "MGR",
]

AUCTION_TIMER = 30

MYSTERY_CARD_PROBABILITIES = {
    "Legendary": 0.30,
    "Medium": 0.30,
    "Weak": 0.40,
}

MATCH_SIMULATION_WEIGHTS = {
    "squad_strength": 0.30,
    "manager_tactic": 0.30,
    "luck": 0.40,
}

PLAYER_RATING_RANGES = {
    "Legendary": (85, 99),
    "Medium": (75, 84),
    "Weak": (60, 74),
}

MANAGER_RATING_RANGES = {
    "Legendary": (88, 95),
    "Medium": (78, 87),
    "Weak": (65, 77),
}

TEAM_COMPOSITION = {
    "GK": 1,
    "DEF": 2,
    "MID": 2,
    "ATT": 2,
    "MGR": 2,
}

API_FOOTBALL_BASE_URL = os.getenv("API_FOOTBALL_BASE_URL", "https://api-football-v1.p.rapidapi.com")
API_FOOTBALL_KEY = os.getenv("API_FOOTBALL_KEY", "")

DEVELOPER_SIGNATURE = {
    "name": "Saud Yahya Al-Faifi",
    "contact": "0535103986",
}

DESIGN_COLORS = {
    "background": "#0F1419",
    "background_alt": "#1A1F2E",
    "accent": "#D4714D",
    "text_primary": "#E8E8E8",
    "text_secondary": "#A0A0A0",
    "card_bg": "#2C2C3E",
    "success": "#4CAF50",
    "error": "#F44336",
    "warning": "#FF9800",
}
