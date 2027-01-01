"""قواعد بلوت: أبناط، مشاريع، قانوني، حساب، وجولة بوتات كاملة."""
import unittest
from app.baloot_game import (card, legal_cards, new_room, deal, apply_bid, apply_play,
                             bot_bid, bot_play, projects_for, round_points, score_round,
                             trick_winner, can_sawa, finish_round)

class BalootRules(unittest.TestCase):
    def test_points_totals(self):
        from app.baloot_game import SUITS, RANKS, points
        deck = [card(s, r) for s in SUITS for r in RANKS]
        self.assertEqual(sum(points(c, None) for c in deck) + 10, 130)
        self.assertEqual(sum(points(c, "♠") for c in deck) + 10, 162)

    def test_round_points(self):
        self.assertEqual(round_points(85, "♠"), 8)   # خمسة تنزل
        self.assertEqual(round_points(86, "♠"), 9)
        self.assertEqual(round_points(74, None), 14)
        self.assertEqual(round_points(75, None), 15)
        self.assertEqual(round_points(76, None), 16)

    def test_projects(self):
        hand = [card("♥", r) for r in ["7", "8", "9", "10"]] + [card(s, "A") for s in "♠♦♣"] + [card("♥", "A")]
        proj, bal = projects_for(hand, None)
        self.assertIn("أربعمية", [p["name"] for p in proj])
        hand2 = [card("♠", "K"), card("♠", "Q"), card("♥", "7")]
        proj2, bal2 = projects_for(hand2, "♠")
        self.assertTrue(bal2)

    def test_legal_follow_and_trump(self):
        trick = [{"seat": 1, "card": card("♥", "A")}]
        hand = [card("♥", "7"), card("♠", "J")]
        self.assertEqual(legal_cards(hand, trick, "♠", 2), [card("♥", "7")])
        hand2 = [card("♦", "7"), card("♠", "8"), card("♠", "J")]
        # الخصم ماسك: لازم دق
        self.assertEqual(set(c["rank"] for c in legal_cards(hand2, trick, "♠", 2)), {"8", "J"})
        # خويك ماسك وأنت آخر لاعب: حر
        trick3 = [{"seat": 1, "card": card("♥", "A")}, {"seat": 2, "card": card("♥", "7")},
                  {"seat": 0, "card": card("♥", "8")}]
        self.assertEqual(len(legal_cards(hand2, trick3, "♠", 3)), 3)

    def test_trick_winner_trump(self):
        trick = [{"seat": 0, "card": card("♥", "A")}, {"seat": 1, "card": card("♠", "7")},
                 {"seat": 2, "card": card("♠", "J")}, {"seat": 3, "card": card("♥", "10")}]
        self.assertEqual(trick_winner(trick, "♠"), 2)

    def test_score_loss_and_double(self):
        pts, why = score_round(0, "♠", [40, 122], [0, 0], [0, 0], [2, 6])
        self.assertEqual(pts, [0, 16])
        pts2, _ = score_round(0, None, [80, 50], [4, 0], [0, 0], [5, 3], mult=2)
        self.assertEqual(pts2[0], 26 * 2 + 8)
        pts3, _ = score_round(0, "♠", [162, 0], [2, 0], [2, 0], [8, 0])
        self.assertEqual(pts3[0], 25 + 2 + 2)

    def test_full_bot_round(self):
        room = new_room("سعود", "bots")
        room["bots"] = [True] * 4
        deal(room)
        for _ in range(500):
            g = room["g"]
            if g["phase"] == "round_end" or room["phase"] == "finished":
                break
            seat = g["turn"]
            if g["phase"] in ("bid1", "bid2", "double"):
                action, suit = bot_bid(room, seat)
                apply_bid(room, seat, action, suit)
            else:
                if can_sawa(room, seat):
                    finish_round(room, sawa_seat=seat); break
                apply_play(room, seat, bot_play(room, seat))
        g = room["g"]
        self.assertIn(g["phase"], ("round_end",))
        total = 162 if g["trump"] else 130
        self.assertEqual(sum(g["abnat"]), total)
        self.assertEqual(sum(g["tricks_won"]), 8)

    def test_bot_levels_many_rounds(self):
        for level in ("easy", "normal", "hard"):
            for i in range(60):
                room = new_room("سعود", "bots", level, "fast")
                room["bots"] = [True] * 4
                deal(room)
                for _ in range(500):
                    g = room["g"]
                    if g["phase"] == "round_end":
                        break
                    seat = g["turn"]
                    if g["phase"] in ("bid1", "bid2", "double"):
                        action, suit = bot_bid(room, seat)
                        apply_bid(room, seat, action, suit)
                    elif can_sawa(room, seat):
                        finish_round(room, sawa_seat=seat); break
                    else:
                        apply_play(room, seat, bot_play(room, seat))
                g = room["g"]
                self.assertEqual(g["phase"], "round_end", (level, i))
                self.assertEqual(sum(g["abnat"]), 162 if g["trump"] else 130)

    def test_daily_same_deal(self):
        r1 = new_room("أ", "daily"); r2 = new_room("ب", "daily")
        deal(r1); deal(r2)
        self.assertEqual(r1["g"]["upcard"], r2["g"]["upcard"])
        self.assertEqual(r1["g"]["hands"][0], r2["g"]["hands"][0])

if __name__ == "__main__":
    unittest.main()

class Baloot10x(unittest.TestCase):
    def test_project_sequence_order(self):
        hand = [card("♥", r) for r in ["9", "10", "J", "Q"]] + [card("♠", "7")]
        proj, _ = projects_for(hand, "♠")
        self.assertEqual(proj[0]["name"], "خمسين")
        hand2 = [card("♥", r) for r in ["Q", "K", "A"]] + [card("♠", "7"), card("♦", "7")]
        proj2, _ = projects_for(hand2, "♠")
        self.assertEqual(proj2[0]["name"], "سرا")

    def test_public_table_and_profile(self):
        from app import baloot_game as bg
        room = new_room("مضيف", "room", public=True, table_name="مجلسنا", target=76)
        bg.ROOMS[room["code"]] = room
        tables = bg.public_tables()
        self.assertTrue(any(t["code"] == room["code"] and t["target"] == 76 for t in tables))
        pr = bg._profile("لاعب-اختبار")
        self.assertEqual(pr["rating"], 1000)

    def test_undeclared_project_scores_none(self):
        room = new_room("أ", "bots"); room["bots"] = [True] * 4; deal(room)
        g = room["g"]; g["buyer"] = 0; g["trump"] = "♠"; g["sun"] = False
        g["projects"] = {"0": [{"name": "سرا", "points": 2, "cards": [], "rank_key": 3, "top": 5}]}
        g["baloot"] = {}; g["abnat"] = [100, 62]; g["tricks_won"] = [5, 3]; g["declared"] = []
        finish_round(room)
        self.assertEqual(g["result"]["proj"], [0, 0])

class BalootFixes(unittest.TestCase):
    def _room_playing(self):
        from app.baloot_game import new_room, deal, apply_bid
        room = new_room("سعود", "bots", "hard", "fast")
        deal(room)
        apply_bid(room, room["g"]["turn"], "صن")
        apply_bid(room, room["g"]["turn"], "بس")
        return room

    def test_sawa_specific_reason(self):
        from app.baloot_game import sawa_reason, card
        room = self._room_playing(); g = room["g"]
        g["turn"] = 0; g["trick"] = []
        g["hands"] = [[card("♠", "K")], [card("♠", "A")], [card("♥", "7")], [card("♦", "7")]]
        reason = sawa_reason(room, 0)
        self.assertIn("مو مضمون", reason)
        # لا تسريب: لا ورقة مخفية ولا اسم صاحبها في السبب
        self.assertNotIn("A♠", reason)
        self.assertNotIn(room["seats"][1], reason)
        g["hands"][1] = [card("♣", "7")]
        self.assertIsNone(sawa_reason(room, 0))
        g["turn"] = 1
        self.assertIn("مو دورك", sawa_reason(room, 0))

    def test_qaid_objection_review(self):
        from app.baloot_game import qaid_review, apply_play, legal_cards
        room = self._room_playing(); g = room["g"]
        # أكلة كاملة قانونية ثم اعتراض
        for _ in range(4):
            seat = g["turn"]
            apply_play(room, seat, legal_cards(g["hands"][seat], g["trick"], g["trump"], seat)[0])
        entry = qaid_review(room, 0, 0)
        self.assertFalse(entry["upheld"])
        self.assertIn("راجعنا الأكلة 1", entry["verdict"])
        # تلاعب مقصود: فائز خاطئ يجب أن يُكشف
        g["tricks"][0]["winner"] = (g["tricks"][0]["winner"] + 1) % 4
        entry2 = qaid_review(room, 0, 0)
        self.assertTrue(entry2["upheld"])

    def test_every_trick_and_last_card(self):
        """إنسان ضد بوتات: كل أكلة حتى آخر ورقة بلا تعليق."""
        import time
        from app.baloot_game import advance, apply_bid, apply_play, legal_cards, bot_bid
        for trial in range(30):
            from app.baloot_game import new_room, deal
            room = new_room("سعود", "bots", "hard", "fast")
            deal(room)
            guard = 0
            while room["g"]["phase"] != "round_end" and guard < 400:
                guard += 1
                g = room["g"]; seat = g["turn"]
                if room["bots"][seat]:
                    g["bot_due"] = time.time() - 10  # محاكاة تأخر: لحاق فوري
                    advance(room)
                elif g["phase"] in ("bid1", "bid2", "double"):
                    action, suit = bot_bid(room, seat)
                    apply_bid(room, seat, action, suit)
                else:
                    legal = legal_cards(g["hands"][seat], g["trick"], g["trump"], seat, g["closed"])
                    self.assertTrue(legal, f"لا ورقة قانونية تجربة {trial}")
                    apply_play(room, seat, legal[-1])  # آخر ورقة قانونية دائمًا
            self.assertEqual(room["g"]["phase"], "round_end", f"علقت تجربة {trial}")
            self.assertTrue(len(room["g"]["tricks"]) == 8 or room["g"].get("sawa_by") is not None,
                            "انتهت بلا ٨ أكلات ولا سوا")
            self.assertTrue(all(len(h) == 0 for h in room["g"]["hands"]))

    def test_acceptance_timer_and_double_with_pass(self):
        from app.baloot_game import new_room, deal, turn_sec, apply_bid, double_actions
        for speed, sec in [('fast', 20), ('normal', 25), ('slow', 30)]:
            room = new_room('سعود', 'bots', 'normal', speed); deal(room)
            self.assertEqual(turn_sec(room), sec)
            self.assertLessEqual(room['g']['deadline'] - __import__('time').time(), sec + 0.1)
        room = new_room('سعود', 'bots', 'normal', 'fast'); deal(room)
        apply_bid(room, room['g']['turn'], 'صن')
        room['scores'] = [120, 40] if room['g']['buyer'] % 2 == 0 else [40, 120]
        acts = double_actions(room, room['g']['turn'])
        self.assertIn('بس', acts); self.assertIn('دبل', acts)
