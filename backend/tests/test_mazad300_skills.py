"""٣٠٠ لاعب + ٥٠ مدربًا: مهارات مخفية دقيقة، محاكاة واقعية."""
import random
from app.game.auction import GLOBAL_PLAYERS_DB, OSMDualBattle, SKILL_KEYS, compute_skills

def test_counts_and_skills_hidden_range():
    counts = {k: len(v) for k, v in GLOBAL_PLAYERS_DB.items()}
    assert counts == {"GK": 60, "DEF": 80, "MID": 80, "ATT": 80, "COACH": 50}, counts
    assert sum(counts.values()) == 350
    assert counts["GK"] + counts["DEF"] + counts["MID"] + counts["ATT"] == 300
    for cards in GLOBAL_PLAYERS_DB.values():
        for c in cards:
            assert set(c["skills"]) == set(SKILL_KEYS)
            assert all(1 <= v <= 99 for v in c["skills"].values())
            assert c["image"]

def test_skill_profiles_match_version():
    by = {c["name_en"]: c for v in GLOBAL_PLAYERS_DB.values() for c in v}
    assert by["Kylian Mbappé"]["skills"]["pace"] >= 95
    assert by["Erling Haaland"]["skills"]["shooting"] >= 95
    assert by["Kevin De Bruyne"]["skills"]["passing"] >= 95
    assert by["Virgil van Dijk"]["skills"]["defending"] >= 95
    assert by["Thibaut Courtois"]["skills"]["defending"] >= 95
    assert by["Cristiano Ronaldo"]["skills"]["pace"] < by["Kylian Mbappé"]["skills"]["pace"]
    # نسخ اللاعبين الجدد: ميسي صناعة/مراوغة لا سرعة، لوكاكو بدني/إنهاء، دي خيا تصدٍّ
    assert by["Lionel Messi"]["skills"]["dribbling"] >= 95
    assert by["Lionel Messi"]["skills"]["pace"] < by["Kylian Mbappé"]["skills"]["pace"]
    assert by["Romelu Lukaku"]["skills"]["physical"] >= 82
    assert by["David de Gea"]["skills"]["defending"] >= 90
    assert by["João Cancelo"]["skills"]["passing"] > by["Harry Maguire"]["skills"]["passing"]
    # كل لاعب جديد بصورة موثقة المصدر والرخصة في البيانات
    import json, os
    raw = json.load(open(os.path.join(os.path.dirname(__file__), "..", "app", "data", "players.json"), encoding="utf-8"))
    for pos in ("GK", "DEF", "MID", "ATT"):
        for row in raw[pos][-10 if pos != "ATT" else -8:]:
            assert "wikimedia.org" in row["image"] and row.get("image_license") and row.get("image_source"), row["name"]
    # ثابتة لنفس اللاعب
    assert compute_skills("Kylian Mbappé", "ATT", 92) == by["Kylian Mbappé"]["skills"]

def _match(seed):
    random.seed(seed)
    g = OSMDualBattle(); s = g.create_session("A", vs_bot=True)
    g.start_auction(s["session_id"])
    while s["status"] == "active":
        assert g.skip_turn(s["session_id"], "A")["success"]
    return g.play_match(s["session_id"])["match_result"]

def test_many_matches_realistic():
    goals = []
    for seed in range(60):
        r = _match(seed)
        total = sum(v for k, v in r.items() if k in ("A", "Bot_AI"))
        goals.append(total)
        assert total <= 12
        assert r["events"] and r["man_of_match"]
    avg = sum(goals) / len(goals)
    assert 1.2 <= avg <= 5.5, avg
