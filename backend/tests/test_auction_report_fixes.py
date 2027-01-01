"""إصلاحات تقرير مزاد المحنكين: بديل أضعف مدفوع، مؤقت، بوت، محاكاة منطقية."""
import random
import time

from app.game.auction import GLOBAL_PLAYERS_DB, OSMDualBattle


def _bot_game(difficulty="normal", seed=7):
    random.seed(seed)
    g = OSMDualBattle()
    s = g.create_session("A", vs_bot=True, bot_difficulty=difficulty)
    g.start_auction(s["session_id"])
    return g, s


def _finish_withdraw(g, s):
    while s["status"] == "active":
        assert g.skip_turn(s["session_id"], "A")["success"]


def test_replacement_weaker_paid_same_position_full_gk():
    for seed in range(12):
        g, s = _bot_game(seed=seed)
        _finish_withdraw(g, s)
        for pid in ("A", "Bot_AI"):
            positions = [c["position"] for c in s["players"][pid]["squad"]]
            assert len(positions) == 9 and positions.count("GK") == 1
        # كل بديل أضعف بـ10+ من بطاقة جولته ومدفوع
        for c in s["players"]["A"]["squad"]:
            if c.get("replacement"):
                assert c["weaker_by"] >= 10
                assert c["replacement_paid"] >= 3
        assert s["players"]["A"]["budget"] < 120  # دفع رسوم، مو مجانًا


def test_timer_starts_full_on_player_turn_after_bot():
    g, s = _bot_game("hard", seed=3)
    # زايد حتى يرد البوت أو ينسحب؛ بعد الرد مؤقت اللاعب كامل تقريبًا
    for _ in range(9):
        if s["status"] != "active":
            break
        before = time.time()
        r = g.place_bid(s["session_id"], "A", s["current_bid"] + 1)
        assert r["success"], r
        if s["status"] == "active" and s["turn"] == "A":
            assert not s["timer_paused"] and not s["bot_thinking"]
            assert s["round_deadline"] - before >= 29  # تفكير البوت ما أكل المؤقت
            assert g.skip_turn(s["session_id"], "A")["success"]
        elif s["status"] == "active":
            assert g.skip_turn(s["session_id"], "A")["success"]


def test_reserve_limit_and_budget_pressure():
    g, s = _bot_game(seed=1)
    # جولة 1: باقي 8 جولات × 6 = 48 احتياط، أقصى آمن 72 من 120
    r = g.place_bid(s["session_id"], "A", 73)
    assert not r["success"] and "الاحتياط" in r["result"]["error"]
    assert g.place_bid(s["session_id"], "A", s["current_bid"] + 1)["success"]


def test_category_without_number_and_arabic_data():
    for cards in GLOBAL_PLAYERS_DB.values():
        for c in cards:
            assert c["category"] and not any(ch.isdigit() for ch in c["category"])
            assert any("\u0600" <= ch <= "\u06ff" for ch in c["name"]), c["name"]
    by_en = {c["name_en"]: c for cards in GLOBAL_PLAYERS_DB.values() for c in cards}
    assert by_en["Ronald Araújo"]["name"] == "رونالد أراوخو"
    assert by_en["Ibrahima Konaté"]["name"] == "إبراهيما كوناتي"
    assert by_en["Simone Inzaghi"]["club"] == "الهلال"
    assert by_en["Marcus Rashford"]["club"] == "برشلونة"
    assert by_en["Son Heung-min"]["club"] == "لوس أنجلوس إف سي"
    assert by_en["Darwin Núñez"]["club"] == "الهلال"
    assert by_en["Karim Benzema"]["club"] == "الاتحاد"


def test_bot_difficulty_caps_differ():
    caps = {}
    for diff in ("easy", "normal", "hard"):
        vals = []
        for seed in range(30):
            g, s = _bot_game(diff, seed=seed)
            # بطاقة نجم ثابتة للمقارنة العادلة
            s["current_card"] = dict(s["current_card"], ovr=92, base_price=33)
            s["current_round"] = 5
            vals.append(g._bot_cap(s))
        caps[diff] = sum(vals) / len(vals)
    assert caps["easy"] < caps["normal"] < caps["hard"], caps


def test_log_complete_honest_and_version_grows():
    g, s = _bot_game(seed=5)
    v0 = s["version"]
    _finish_withdraw(g, s)
    assert s["version"] > v0
    seqs = [e["seq"] for e in s["bid_log"]]
    assert seqs == list(range(1, len(seqs) + 1))
    actions = [e["action"] for e in s["bid_log"]]
    assert actions.count("won") == 9 and actions.count("replacement") == 9


def test_simulation_logic_three_matches():
    for seed in (11, 22, 33):
        g, s = _bot_game("hard", seed=seed)
        # لعب فعلي: زايد مرة ثم انسحب، حتى النهاية
        while s["status"] == "active":
            if s["highest_bidder"] != "A" and s["turn"] == "A" and random.random() < 0.6:
                g.place_bid(s["session_id"], "A", s["current_bid"] + 2)
                if s["status"] == "active" and s["turn"] == "A":
                    g.skip_turn(s["session_id"], "A")
            else:
                g.skip_turn(s["session_id"], "A")
        r = g.play_match(s["session_id"])["match_result"]
        assert r["weights"] == {"luck": 0.30, "squad_strength": 0.45, "manager_tactic": 0.25}
        assert sum(e["type"] == "var" for e in r["events"]) <= 1
        assert all(e["minute"] <= 120 for e in r["events"])
        subs = [e for e in r["events"] if e["type"] == "sub"]
        for e in r["events"]:
            if e["type"] == "goal":
                assert e.get("assist") != e["player"]  # لا صانع لنفسه
            for sub in subs:
                if sub["team"] != e.get("team"):
                    continue
                if e["type"] in ("goal", "chance", "yellow"):
                    assert not (e["player"] == sub["player"] and e["minute"] > sub["minute"])
                    assert not (e["player"] == sub["player_in"] and e["minute"] < sub["minute"])
                if e["type"] == "penalty":
                    assert e["player"] != sub["player"]  # مستبدَل لا يسدد
        assert r["explanation"] and "45٪" in r["explanation"][1]
        assert "25٪" in r["explanation"][2] and "30٪" in r["explanation"][3]
        for pid in ("A", "Bot_AI"):
            c = r["contributions"][pid]
            assert abs(c["strength_points"] + c["coach_points"] + c["luck_points"] - c["total"]) < 0.3
