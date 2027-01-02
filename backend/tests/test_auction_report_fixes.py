"""إصلاحات تقرير مزاد المحنكين: اللاعب الخفي بنسب الحظ، مؤقت، بوت، محاكاة منطقية."""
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


def test_hidden_player_luck_tiers_same_position_full_gk():
    tiers = {}
    for seed in range(40):
        g, s = _bot_game(seed=seed)
        _finish_withdraw(g, s)
        for pid in ("A", "Bot_AI"):
            positions = [c["position"] for c in s["players"][pid]["squad"]]
            assert len(positions) == 12 and positions.count("GK") == 1
        for c in s["players"]["A"]["squad"]:
            if c.get("replacement"):
                assert c["hidden_player"] and c["replacement_cost"] == 0
                tiers[c["replacement_tier"]] = tiers.get(c["replacement_tier"], 0) + 1
                if c["position"] != "MGR":
                    if c["replacement_tier"] == "أسطوري": assert c["tier"] == "legend"
                    if c["replacement_tier"] == "قوي": assert c["tier"] == "excellent"
                    if c["replacement_tier"] == "عادي": assert c["tier"] in ("talent", "ordinary")
    assert set(tiers) == {"أسطوري", "قوي", "عادي", "حظ"}, tiers


def test_hidden_luck_slice_changes_with_auction_price():
    cheap = OSMDualBattle._hidden_luck_probabilities(10)
    middle = OSMDualBattle._hidden_luck_probabilities(22.5)
    expensive = OSMDualBattle._hidden_luck_probabilities(35)
    for probs in (cheap, middle, expensive):
        assert abs(sum(probs.values()) - 0.10) < 1e-9
    # الشريحة الأساسية ثابتة: 20 أسطوري + 30 قوي + 40 متوسط/عادي معًا.
    # الـ10 الباقية فقط تتغير: الغلاء يلغي أسطوري الحظ لصالح المتوسط/العادي.
    assert abs(cheap["legend"] - 0.05) < 1e-9
    assert abs(cheap["excellent"] - 0.03) < 1e-9
    assert abs(cheap["talent_or_ordinary"] - 0.02) < 1e-9
    assert expensive["legend"] == 0
    assert expensive["talent_or_ordinary"] > cheap["talent_or_ordinary"]
    assert cheap["legend"] > middle["legend"] > expensive["legend"]


def test_timer_starts_full_on_player_turn_after_bot():
    g, s = _bot_game("hard", seed=3)
    # زايد حتى يرد البوت أو ينسحب؛ بعد الرد مؤقت اللاعب كامل تقريبًا
    for _ in range(12):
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
    # جولة 1: باقي 11 جولة × 5 = 55 احتياط، أقصى آمن 105 من 160
    r = g.place_bid(s["session_id"], "A", 106)
    assert not r["success"] and "الاحتياط" in r["result"]["error"]
    assert g.place_bid(s["session_id"], "A", s["current_bid"] + 1)["success"]


def test_category_without_number_and_arabic_data():
    for cards in GLOBAL_PLAYERS_DB.values():
        for c in cards:
            assert "category" not in c  # الفئة مخفية ولا تُعرض
            assert any("\u0600" <= ch <= "\u06ff" for ch in c["name"]), c["name"]
    by_en = {c["name_en"]: c for cards in GLOBAL_PLAYERS_DB.values() for c in cards}
    assert by_en["Ronald Araújo"]["name"] == "رونالد أراوخو"
    assert by_en["Ibrahima Konaté"]["name"] == "إبراهيما كوناتي"
    assert by_en["Simone Inzaghi"]["club"] == "الهلال"
    assert by_en["Marcus Rashford"]["club"] == "برشلونة"
    assert by_en["Son Heung-min"]["club"] == "لوس أنجلوس إف سي"
    assert by_en["Pelé"]["club"] == "سانتوس"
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
    assert actions.count("won") == 12 and actions.count("replacement") == 12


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


def test_eleven_players_formation_and_rich_match():
    for seed in (4, 8, 15):
        g, s = _bot_game("normal", seed=seed)
        _finish_withdraw(g, s)
        for pid in ("A", "Bot_AI"):
            pos = [c["position"] for c in s["players"][pid]["squad"]]
            assert pos.count("GK") == 1 and pos.count("DEF") == 4
            assert pos.count("MID") == 3 and pos.count("ATT") == 3
            assert sum(1 for x in pos if x in ("MGR", "COACH")) == 1
        r = g.play_match(s["session_id"])["match_result"]
        assert r["formation"] == "4-3-3"
        assert 40 <= r["duration_seconds"] <= 85
        assert r["stats"]["A"]["possession"] + r["stats"]["Bot_AI"]["possession"] == 100
        assert r["man_of_match"] in r["ratings"]
        assert len(r["events"]) >= 10
        assert len(r["commentary"]) >= len(r["events"])
