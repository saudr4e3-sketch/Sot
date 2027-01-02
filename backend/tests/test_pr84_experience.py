"""انحدار عيوب تجربة PR84: حكم بلوت، رسائل مكررة، تبديل/طرد/ترتيب، صور سعودية."""
import asyncio
import json
import os
import random
import unittest

from app.baloot_game import ChatIn, SUIT_AR, SUITS, chat, new_room, ROOMS
from app.game.auction import GLOBAL_PLAYERS_DB, OSMDualBattle, _player_image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")


def full_squad(prefix, base=82):
    positions = ["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT", "ATT"]
    cards = [{"name": f"{prefix}{i}", "position": pos, "ovr": base + (i % 5)}
             for i, pos in enumerate(positions)]
    cards.append({"name": f"{prefix}مدرب", "position": "COACH", "ovr": 88, "boost": 5})
    return cards


class BalootExperience(unittest.TestCase):
    def test_trump_labels_never_undefined(self):
        self.assertEqual(SUITS, ["♠", "♥", "♦", "♣"])
        for suit in SUITS:
            self.assertTrue(SUIT_AR[suit])
        src = open(os.path.join(ROOT, "frontend/src/app/baloot/page.tsx"),
                   encoding="utf-8").read()
        self.assertNotIn("SUIT_AR[", src.replace("SUIT_AR[s]", ""))
        self.assertNotIn("e === ''", src)
        self.assertNotIn("['', '', '', '']", src)

    def test_chat_retry_does_not_duplicate(self):
        room = new_room("مختبر", "bots")
        ROOMS[room["code"]] = room
        body = ChatIn(name="مختبر", text="سلام", msg_id="retry-1")
        asyncio.run(chat(room["code"], body))
        asyncio.run(chat(room["code"], body))  # إعادة شبكة بنفس المعرف
        msgs = [c for c in room["chat"] if c.get("msg_id") == "retry-1"]
        self.assertEqual(len(msgs), 1)


class AuctionExperience(unittest.TestCase):
    def test_saudi_photos_licensed_or_fallback(self):
        data = json.load(open(os.path.join(ROOT, "backend/app/data/players.json"),
                              encoding="utf-8"))
        saudi = ["Mohammed Al-Owais", "Nawaf Al-Aqidi", "Saud Abdulhamid",
                 "Hassan Tambakti", "Ali Al-Bulayhi", "Sultan Al-Ghannam",
                 "Mohamed Kanno", "Abdullah Al-Khaibari", "Salem Al-Dawsari",
                 "Saleh Al-Shehri"]
        by_name = {p["name"]: p for items in data.values() for p in items}
        for name in saudi:
            self.assertIn("wikimedia.org", by_name[name]["image"], name)
        # بلا صورة حرة موثقة: بديل مرسوم محلي لا خدمة خارجية
        self.assertTrue(_player_image("فراس البريكان", "ATT").startswith("data:image/svg+xml"))
        for pos, cards in GLOBAL_PLAYERS_DB.items():
            for card in cards:
                self.assertNotIn("ui-avatars.com", card["image"])

    def test_sub_bench_red_and_timeline_over_many_matches(self):
        order = {"goal": 0, "var": 1, "chance": 2, "save": 2, "yellow": 2, "red": 2,
                 "corner": 2, "foul": 2, "offside": 2, "woodwork": 2, "sub": 3,
                 "extra_time": 4, "penalties_start": 5, "penalty": 6}
        reds_seen = subs_seen = pens_seen = 0
        for seed in range(300):
            random.seed(seed)
            game = OSMDualBattle()
            created = game.create_session("saud", vs_bot=True)
            sid = created.get("session_id") or list(game.sessions)[0]
            session = game.sessions[sid]
            players = list(session["players"].keys())
            session["players"][players[0]]["squad"] = full_squad("أ", 84)
            session["players"][players[1]]["squad"] = full_squad("ب", 80)
            result = game.play_match(sid)["match_result"]
            events = result["events"]
            starters = {pid: {c["name"] for c in result["squads"][pid]} for pid in players}
            # ترتيب زمني كامل مع seq البلنتيات
            keys = [(e["minute"],
                     e.get("seq", 0) if e["type"] in ("penalty", "penalties_start") else 0,
                     order.get(e["type"], 5)) for e in events]
            self.assertEqual(keys, sorted(keys), f"seed {seed}")
            self.assertEqual(len(result["commentary"]), len(events) + 2)
            dismissed = {}
            yellows = {}
            for e in events:
                pid, name = e.get("team"), e.get("player")
                if e["type"] == "yellow":
                    yellows[(pid, name)] = yellows.get((pid, name), 0) + 1
                    self.assertEqual(yellows[(pid, name)], 1, "صفراء ثانية لازم حمراء")
                if e["type"] == "red":
                    reds_seen += 1
                    dismissed[(pid, name)] = e["minute"]
                if name and (pid, name) in dismissed and e["type"] != "red":
                    self.assertLessEqual(e["minute"], dismissed[(pid, name)],
                                         f"مطرود ظهر بعد طرده seed {seed}: {e}")
                if e.get("assist") and (pid, e["assist"]) in dismissed:
                    self.assertLessEqual(e["minute"], dismissed[(pid, e["assist"])])
                if e["type"] == "sub":
                    subs_seen += 1
                    self.assertNotIn(e["player_in"], starters[players[0]] | starters[players[1]],
                                     "الداخل أساسي أصلًا")
                    self.assertIn(e["player"], starters[pid])
                    for later in events:
                        if later.get("team") != pid:
                            continue
                        if later.get("player") == e["player_in"] or later.get("assist") == e["player_in"]:
                            self.assertGreater(later["minute"], e["minute"],
                                               "الداخل ظهر قبل دخوله")
                        if later.get("player") == e["player"] and later["type"] == "penalty":
                            self.fail("المستبدَل سدد بلنتي")
                if e["type"] == "penalty":
                    pens_seen += 1
                    self.assertNotIn((pid, name), dismissed)
            for pid in players:
                self.assertEqual(result["stats"][pid]["reds"],
                                 sum(1 for e in events if e["type"] == "red" and e["team"] == pid))
        self.assertGreater(subs_seen, 100)
        self.assertGreater(reds_seen, 0)
        self.assertGreater(pens_seen, 0)


if __name__ == "__main__":
    unittest.main()
