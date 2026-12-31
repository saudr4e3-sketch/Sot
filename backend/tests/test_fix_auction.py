import time
from app.game.auction import OSMDualBattle


def _game():
    g = OSMDualBattle()
    s = g.create_session("A", vs_bot=False)
    sid = s["session_id"]
    g.join_session(sid, "B")
    g.start_auction(sid)
    return g, s


def test_highest_bidder_cannot_withdraw_and_win():
    g, s = _game()
    base = s["current_card"]["base_price"]
    assert g.place_bid(s["session_id"], "A", base + 1)["success"]
    r = g.skip_turn(s["session_id"], "A")
    assert not r["success"]
    assert s["highest_bidder"] == "A"
    assert not s["players"]["A"]["squad"]


def test_withdraw_before_bid_no_free_replacement():
    g, s = _game()
    r = g.skip_turn(s["session_id"], "A")
    assert r["success"]
    assert len(s["players"]["B"]["squad"]) == 1
    assert len(s["players"]["A"]["squad"]) == 0


def test_timeout_resolves_when_opponent_offline():
    g, s = _game()
    base = s["current_card"]["base_price"]
    assert g.place_bid(s["session_id"], "A", base + 2)["success"]
    s["round_deadline"] = time.time() - 1
    r = g.timeout_round(s["session_id"])
    assert r["success"]
    assert len(s["players"]["A"]["squad"]) == 1
    assert s["current_round"] >= 2


def test_subbed_out_player_does_not_score_after_sub():
    for _ in range(30):
        g, s = _game()
        # تشكيلات كاملة بسيطة من بطاقات المزاد والبدائل
        for pid in ("A", "B"):
            s["players"][pid]["squad"] = [
                {"id": f"{pid}{i}", "name": f"{pid}{i}", "position": pos, "ovr": 85}
                for i, pos in enumerate(["GK", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT", "MGR"])
            ]
        s["status"] = "finished"
        result = g.play_match(s["session_id"])["match_result"]
        subs = [e for e in result["events"] if e["type"] == "sub"]
        for e in result["events"]:
            if e["type"] == "goal":
                for sub in subs:
                    if sub["team"] == e["team"]:
                        assert not (e["player"] == sub["player"] and e["minute"] > sub["minute"])
                        assert not (e["player"] == sub["player_in"] and e["minute"] < sub["minute"])


def test_turn_passes_after_bid_and_new_round_alternates():
    g, s = _game()
    assert s["turn"] == "A"
    assert not g.place_bid(s["session_id"], "B", s["current_card"]["base_price"] + 1)["success"]
    assert g.place_bid(s["session_id"], "A", s["current_card"]["base_price"] + 1)["success"]
    assert s["turn"] == "B"
    assert g.skip_turn(s["session_id"], "B")["success"]
    assert s["turn"] == "B"  # جولة جديدة: الدور يتناوب
    assert s["highest_bidder"] is None


def test_timeout_awards_once_winner_not_withdrawn():
    g, s = _game()
    g.place_bid(s["session_id"], "A", s["current_card"]["base_price"] + 1)
    s["round_deadline"] = time.time() - 1
    assert g.timeout_round(s["session_id"])["success"]
    assert not g.timeout_round(s["session_id"])["success"]  # حسم مرة واحدة
    assert len(s["players"]["A"]["squad"]) == 1
    assert not [e for e in s["bid_log"] if e["action"] == "withdraw" and e["player"] == "A"]
