"""WebSocket smoke test: two players join a room, start the auction, and bid.

Run locally from repo root:
    pip install -r backend/requirements.txt httpx
    python backend/tests/smoke_ws.py
Exits non-zero on failure. No external services are contacted.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CORS_ORIGINS", "http://localhost:3000")

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def recv_until(ws, wanted, tries=10, predicate=None):
    for _ in range(tries):
        msg = ws.receive_json()
        if msg.get("type") in wanted and (predicate is None or predicate(msg)):
            return msg
    raise AssertionError(f"did not receive {wanted}")


def main():
    client = TestClient(app)
    r = client.post("/session", json={"player_id": "player1"})
    assert r.status_code == 200, r.text
    data = r.json()
    sid = (data.get("data") or data)["session_id"]
    r = client.post("/session/join", json={"room_code": sid, "player_id": "player2"})
    assert r.status_code == 200, r.text

    with client.websocket_connect(f"/api/ws/{sid}") as ws1, \
            client.websocket_connect(f"/api/ws/{sid}") as ws2:
        ws1.send_json({"action": "join", "player_id": "player1"})
        recv_until(ws1, {"player_joined", "state_update"})
        ws2.send_json({"action": "join", "player_id": "player2"})
        recv_until(ws2, {"player_joined", "state_update"})

        ws1.send_json({"action": "start", "player_id": "player1"})
        started = recv_until(ws1, {"auction_started"})
        state = started["data"]
        current = state.get("current_bid") or state["current_card"]["base_price"]

        ws1.send_json({"action": "bid", "player_id": "player1", "amount": current + 5})
        placed = recv_until(ws1, {"bid_placed"}, predicate=lambda m: m["data"].get("highest_bidder") == "player1")
        assert placed["data"]["highest_bidder"] == "player1", placed

        ws2.send_json({"action": "bid", "player_id": "player2", "amount": current + 10})
        placed2 = recv_until(ws2, {"bid_placed"}, predicate=lambda m: m["data"].get("highest_bidder") == "player2")
        assert placed2["data"]["highest_bidder"] == "player2", placed2

        ws1.send_json({"action": "ping"})
        assert recv_until(ws1, {"pong"})["type"] == "pong"
    print("SMOKE PASS: two players joined, auction started, bids placed")


if __name__ == "__main__":
    main()
