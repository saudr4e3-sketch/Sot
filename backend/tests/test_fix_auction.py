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


def test_withdraw_before_bid_loser_gets_same_position_replacement():
    g, s = _game()
    assert s["current_card"]["position"] == "GK"
    r = g.skip_turn(s["session_id"], "A")
    assert r["success"]
    assert len(s["players"]["B"]["squad"]) == 1
    assert len(s["players"]["A"]["squad"]) == 1
    assert s["players"]["A"]["squad"][0]["position"] == "GK"  # لازم حارس


def test_timeout_no_bid_loser_gets_goalkeeper():
    g, s = _game()
    s["round_deadline"] = time.time() - 1
    assert g.timeout_round(s["session_id"])["success"]
    for pid in ("A", "B"):
        assert [c["position"] for c in s["players"][pid]["squad"]] == ["GK"]


def test_full_auction_always_complete_squads():
    g, s = _game()
    for _ in range(12):
        turn = s["turn"]
        assert g.skip_turn(s["session_id"], turn)["success"]
    assert s["status"] == "finished"
    for pid in ("A", "B"):
        positions = [c["position"] for c in s["players"][pid]["squad"]]
        assert len(positions) == 12
        assert positions.count("GK") == 1
        assert positions.count("DEF") == 4
        assert positions.count("MID") == 3
        assert positions.count("ATT") == 3
        assert positions.count("MGR") == 1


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


def test_auction_waits_for_opponent_before_timer():
    g = OSMDualBattle()
    s = g.create_session("A", vs_bot=False)
    r = g.start_auction(s["session_id"])
    assert r["status"] == "waiting"
    assert s["status"] == "waiting"
    assert s["current_card"] is None
    assert s["round_deadline"] is None
    g.join_session(s["session_id"], "B")
    assert g.start_auction(s["session_id"])["success"]
    assert s["status"] == "active"
    assert s["round_deadline"] > time.time()
