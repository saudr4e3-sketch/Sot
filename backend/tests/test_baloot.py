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
        for speed, sec in [('fast', 12), ('normal', 20), ('slow', 30)]:
            room = new_room('سعود', 'bots', 'normal', speed); deal(room)
            self.assertEqual(turn_sec(room), sec)
            self.assertLessEqual(room['g']['deadline'] - __import__('time').time(), sec + 0.1)
        room = new_room('سعود', 'bots', 'normal', 'fast'); deal(room)
        apply_bid(room, room['g']['turn'], 'صن')
        room['scores'] = [120, 40] if room['g']['buyer'] % 2 == 0 else [40, 120]
        acts = double_actions(room, room['g']['turn'])
        self.assertIn('بس', acts); self.assertIn('دبل', acts)

class BalootComprehensiveReport(unittest.TestCase):
    def test_hidden_undeclared_projects_and_ashkal(self):
        from app import baloot_game as bg
        room = bg.new_room("سعود", "bots", "hard", "fast"); bg.deal(room); g = room["g"]
        # أشكل: القائل مشتري صن وخويه يستلم المكشوفة
        g["upcard"] = bg.card("♥", "10"); g["turn"] = room["dealer"]
        self.assertIn("أشكل", bg.bid_actions(room, room["dealer"]))
        bg.apply_bid(room, room["dealer"], "أشكل")
        self.assertEqual(g["buyer"], room["dealer"])
        self.assertEqual(g["upcard_seat"], bg.partner(room["dealer"]))
        self.assertIn(bg.card("♥", "10"), g["hands"][bg.partner(room["dealer"])])
        self.assertTrue(all(len(h) == 8 for h in g["hands"]))
        # مشاريع غير معلنة لا تظهر حتى بعد أول أكلة؛ المعلنة تظهر بعد الكشف
        g["projects"] = {str(i): [{"name": "سرا", "points": 4, "cards": [bg.card("♠", "7")], "rank_key": 3, "top": 5}] for i in range(4)}
        g["declared"] = [1]; g["proj_revealed"] = True; g["phase"] = "play"
        visible = bg.state(room, room["seats"][0])["g"]["projects"]
        self.assertEqual(list(visible), ["1"])

    def test_double_tri_four_qahwa_and_pause_preserves_time(self):
        import time
        from app import baloot_game as bg
        room = bg.new_room("سعود", "bots", "hard", "fast"); bg.deal(room); g = room["g"]
        buyer = g["turn"]; bg.apply_bid(room, buyer, "حكم")
        for _ in range(3): bg.apply_bid(room, g["turn"], "بس")
        self.assertEqual(g["phase"], "double")
        doubler = g["turn"]; self.assertIn("دبل مقفول", bg.bid_actions(room, doubler))
        bg.apply_bid(room, doubler, "دبل مقفول")
        self.assertEqual((g["mult"], g["closed"], g["turn"]), (2, True, buyer))
        bg.apply_bid(room, buyer, "ثري")
        self.assertEqual((g["mult"], g["closed"], g["turn"]), (3, False, doubler))
        bg.apply_bid(room, doubler, "فور مقفول")
        self.assertEqual((g["mult"], g["closed"], g["turn"]), (4, True, buyer))
        bg.apply_bid(room, buyer, "قهوة")
        self.assertEqual((g["phase"], g["qahwa"], g["closed"]), ("play", True, False))
        g["deadline"] = time.time() + 17
        bg.set_paused(room, True, "panel:سعود"); bg.set_paused(room, True, "manual")
        bg.set_paused(room, False, "panel:سعود")
        self.assertTrue(room["paused"])
        bg.set_paused(room, False, "manual")
        self.assertFalse(room["paused"]); self.assertGreater(g["deadline"] - time.time(), 15)

    def test_all_modes_room_seats_leave_and_signals(self):
        import asyncio
        from app import baloot_game as bg
        for mode in ("bots", "single", "normal", "daily", "tournament"):
            room = bg.new_room("سعود", mode, "normal", "fast", public=(mode == "tournament"))
            bg.ROOMS[room["code"]] = room
            bg.deal(room); self.assertEqual(room["phase"], "playing", mode)
            self.assertTrue(all(len(h) == 5 for h in room["g"]["hands"]), mode)
        room = bg.new_room("مضيف", "room"); bg.ROOMS[room["code"]] = room
        asyncio.run(bg.join(bg.JoinIn(code=room["code"], name="صديق")))
        self.assertEqual(room["seats"][2], "صديق")  # أول صديق شريك المضيف
        asyncio.run(bg.join(bg.JoinIn(code=room["code"], name="خصم")))
        self.assertEqual(room["seats"][1], "خصم")
        with self.assertRaises(Exception):
            asyncio.run(bg.choose_seat(room["code"], bg.SeatIn(name="مضيف", seat=1)))
        bg.deal(room)
        with self.assertRaises(Exception):
            asyncio.run(bg.chat(room["code"], bg.ChatIn(name="مضيف", text="سرا عندي وغذني")))
        out = asyncio.run(bg.leave(room["code"], bg.NameIn(name="صديق")))
        self.assertTrue(out["data"]["left"]); self.assertTrue(room["bots"][2])

    def test_profile_missions_badges_gifts_real(self):
        import asyncio
        from app import baloot_game as bg
        bg.PROFILES.pop("لاعب-تقرير", None); bg.PROFILES.pop("خوي-تقرير", None)
        room = bg.new_room("لاعب-تقرير", "bots"); bg.ROOMS[room["code"]] = room; bg.deal(room)
        room["seats"][2] = "خوي-تقرير"; room["bots"][2] = False
        asyncio.run(bg.chat(room["code"], bg.ChatIn(name="لاعب-تقرير", text="🎁", to_seat=2)))
        sender = bg._profile_view("لاعب-تقرير"); recipient = bg._profile_view("خوي-تقرير")
        self.assertEqual(sender["gifts_sent"], 1); self.assertEqual(recipient["gifts_received"], 1)
        self.assertTrue(next(m for m in sender["missions"] if m["id"] == "gift")["done"])

class BalootJawakerKammelnaReport(unittest.TestCase):
    def test_mandatory_trump_raise_rules(self):
        from app import baloot_game as bg
        C=bg.card
        # led trump: must follow and raise if able
        hand=[C('♠','7'),C('♠','J'),C('♥','A')]
        trick=[{'seat':1,'card':C('♠','9')}]
        self.assertEqual(bg.legal_cards(hand,trick,'♠',2),[C('♠','J')])
        # partner led ace, third cannot follow: must trump to protect
        hand=[C('♠','7'),C('♦','K')]
        trick=[{'seat':2,'card':C('♥','A')},{'seat':3,'card':C('♥','7')}]
        self.assertEqual(bg.legal_cards(hand,trick,'♠',0),[C('♠','7')])
        # partner winning non-ace: free
        trick=[{'seat':2,'card':C('♥','K')},{'seat':3,'card':C('♥','7')}]
        self.assertEqual(set(map(bg.cid,bg.legal_cards(hand,trick,'♠',0))),{'♠7','♦K'})
        # opponent trumped: must overtrump if able
        hand=[C('♠','7'),C('♠','J'),C('♦','K')]
        trick=[{'seat':2,'card':C('♥','A')},{'seat':3,'card':C('♠','9')}]
        self.assertEqual(bg.legal_cards(hand,trick,'♠',0),[C('♠','J')])

    def test_modes_hint_projects_type_only_private_chat(self):
        import asyncio
        from app import baloot_game as bg
        self.assertEqual(bg.new_room('أ','tutorial')['target'],0)
        self.assertEqual(bg.new_room('أ','single')['target'],0)
        self.assertEqual(bg.new_room('أ','daily')['target'],76)
        self.assertEqual(bg.new_room('أ','tournament')['target'],228)
        room=bg.new_room('سعود','tutorial','easy','fast');bg.ROOMS[room['code']]=room;bg.deal(room);g=room['g']
        self.assertIn('دور',bg.hint(room,0))
        g['projects']={str(i):[{'name':'سرا','points':2,'cards':[bg.card('♠','7')],'rank_key':3,'top':5}] for i in range(4)}
        g['declared']=[1];g['proj_revealed']=True;g['phase']='play'
        visible=bg.state(room,room['seats'][0])['g']
        self.assertNotIn('cards',visible['projects']['1'][0])
        self.assertEqual(visible['project_announcements'][0]['types'],['سرا'])
        asyncio.run(bg.chat(room['code'],bg.ChatIn(name='سعود',text='خاصة لخويي',scope='partner')))
        self.assertTrue(any(c['text']=='خاصة لخويي' for c in bg.state(room,room['seats'][2])['chat']))
        self.assertFalse(any(c['text']=='خاصة لخويي' for c in bg.state(room,room['seats'][1])['chat']))
        # tutorial finish does not record profile played
        before=bg._profile('سعود').get('played',0);room['phase']='finished';bg._record_profiles(room)
        self.assertEqual(bg._profile('سعود').get('played',0),before)

class BalootFollowupReport(unittest.TestCase):
    def test_declared_seats_hidden_until_reveal(self):
        from app import baloot_game as bg
        room = bg.new_room("سعود", "bots", "hard", "fast"); bg.deal(room); g = room["g"]
        g["phase"] = "play"; g["proj_revealed"] = False
        g["projects"] = {str(i): [{"name": "سرا", "points": 2, "cards": [bg.card("♠", "7")], "rank_key": 3, "top": 5}] for i in range(4)}
        g["declared"] = [0, 1, 2]; g["baloot_declared"] = [1, 2]
        mine = bg.state(room, room["seats"][0])["g"]
        self.assertEqual(mine["declared"], [0])
        self.assertEqual(mine["baloot_declared"], [])
        self.assertEqual(mine["projects"], {})
        self.assertTrue(all(set(a) == {"seat", "name", "types"} for a in mine["project_announcements"]))
        g["proj_revealed"] = True
        shown = bg.state(room, room["seats"][0])["g"]
        self.assertEqual(shown["declared"], [0, 1, 2])
        self.assertTrue(all("cards" not in p for v in shown["projects"].values() for p in v))

    def test_bot_speeds_clearly_distinct_and_trick_stays(self):
        from app import baloot_game as bg
        ranges = {}
        for speed in ("fast", "normal", "slow"):
            room = bg.new_room("سعود", "bots", "normal", speed)
            ranges[speed] = [bg.bot_delay(room) for _ in range(200)]
        self.assertLess(max(ranges["fast"]), min(ranges["normal"]))
        self.assertLess(max(ranges["normal"]), min(ranges["slow"]))
        room = bg.new_room("سعود", "bots", "hard", "fast"); bg.deal(room)
        bg.apply_bid(room, room["g"]["turn"], "صن"); bg.apply_bid(room, room["g"]["turn"], "بس")
        g = room["g"]
        for _ in range(4):
            seat = g["turn"]
            bg.apply_play(room, seat, bg.legal_cards(g["hands"][seat], g["trick"], g["trump"], seat)[0])
        self.assertIsNotNone(g["last_trick"])
        self.assertGreaterEqual(g["bot_due"], g["last_trick_until"])

    def test_quick_phrases_and_typed_signals_blocked(self):
        import asyncio
        from app import baloot_game as bg
        for phrase in bg.QUICK:
            self.assertNotRegex(phrase, r"سرا|خمسين|مشروع|القيد عندي|أول بأول|ثاني على طول")
        room = bg.new_room("مضيف", "bots"); bg.ROOMS[room["code"]] = room; bg.deal(room)
        for text in ("عندي سرا", "سرا معي", "معي ولد الحكم", "مشروعك قوي"):
            with self.assertRaises(Exception, msg=text):
                asyncio.run(bg.chat(room["code"], bg.ChatIn(name="مضيف", text=text, scope="partner")))

    def test_daily_goal_on_finish_and_badges_survive_day_change(self):
        from app import baloot_game as bg
        bg.PROFILES.pop("هدف-اليوم", None)
        room = bg.new_room("هدف-اليوم", "daily"); bg.ROOMS[room["code"]] = room
        self.assertFalse(next(m for m in bg._profile_view("هدف-اليوم")["missions"] if m["id"] == "daily")["done"])
        room["phase"] = "finished"; room["winner"] = 0; bg._record_profiles(room)
        view = bg._profile_view("هدف-اليوم")
        self.assertTrue(next(m for m in view["missions"] if m["id"] == "daily")["done"])
        self.assertIn("نجم اليوم", view["badges"])
        bg._mission_event("هدف-اليوم", "qaid")
        pr = bg._profile("هدف-اليوم"); pr["mission_date"] = "2000-01-01"; pr["mission_counts"] = {}
        self.assertIn("عين المحنك", bg._profile_view("هدف-اليوم")["badges"])

    def test_friendly_unrated_normal_rated_and_leave_unpauses(self):
        import asyncio
        from app import baloot_game as bg
        for mode, delta in (("bots", 0), ("normal", 18)):
            name = f"تصنيف-{mode}"; bg.PROFILES.pop(name, None)
            room = bg.new_room(name, mode); room["phase"] = "finished"; room["winner"] = 0
            bg._record_profiles(room)
            self.assertEqual(bg._profile(name)["rating"], 1000 + delta, mode)
        room = bg.new_room("مغادر", "bots"); bg.ROOMS[room["code"]] = room; bg.deal(room)
        bg.set_paused(room, True, "panel:مغادر")
        self.assertTrue(room["paused"])
        asyncio.run(bg.leave(room["code"], bg.NameIn(name="مغادر")))
        self.assertFalse(room["paused"])

    def test_mandatory_raise_full_matrix(self):
        from app import baloot_game as bg
        C = bg.card
        self.assertEqual(bg.legal_cards([C("♠", "7"), C("♠", "8")], [{"seat": 1, "card": C("♠", "J")}], "♠", 2),
                         [C("♠", "7"), C("♠", "8")])
        hand = [C("♠", "7"), C("♦", "K")]
        trick = [{"seat": 2, "card": C("♥", "A")}, {"seat": 3, "card": C("♠", "J")}]
        self.assertEqual(bg.legal_cards(hand, trick, "♠", 0), [C("♠", "7")])
        trick = [{"seat": 2, "card": C("♥", "A")}, {"seat": 3, "card": C("♠", "7")},
                 {"seat": 1, "card": C("♥", "K")}]
        self.assertEqual(bg.legal_cards(hand, trick, "♠", 0), [C("♠", "7")])

    def test_difficulty_is_felt_in_bidding(self):
        import random
        from app import baloot_game as bg
        buys = {}
        for level in ("easy", "hard"):
            random.seed(7); count = 0
            for _ in range(300):
                room = bg.new_room("سعود", "bots", level, "fast"); bg.deal(room)
                seat = room["g"]["turn"]
                action, _ = bg.bot_bid(room, seat)
                count += action != "بس"
            buys[level] = count
        self.assertGreater(buys["hard"], buys["easy"] + 40, buys)

    def test_hint_updates_per_phase_and_hand(self):
        from app import baloot_game as bg
        room = bg.new_room("سعود", "tutorial", "easy", "fast"); bg.deal(room); g = room["g"]
        bid_hint = bg.hint(room, 0)
        self.assertIn("اللفة الأولى", bid_hint)
        bg.apply_bid(room, g["turn"], "صن")
        self.assertIn("الدبل", bg.hint(room, 0))
        bg.apply_bid(room, g["turn"], "بس")
        play_hint = bg.hint(room, 0)
        self.assertIn("دور", play_hint)
        self.assertNotEqual(bid_hint, play_hint)

    def test_all_modes_full_sakkah_locally(self):
        from app import baloot_game as bg
        for mode in ("tutorial", "single", "bots", "normal", "daily", "tournament"):
            room = bg.new_room("سعود", mode, "hard", "fast"); room["bots"] = [True] * 4
            bg.deal(room); rounds = 0
            while room["phase"] != "finished" and rounds < 80:
                g = room["g"]
                if g["phase"] == "round_end":
                    bg.deal(room); rounds += 1; continue
                seat = g["turn"]
                if g["phase"] in ("bid1", "bid2", "double"):
                    action, suit = bg.bot_bid(room, seat); bg.apply_bid(room, seat, action, suit)
                elif bg.can_sawa(room, seat):
                    bg.finish_round(room, sawa_seat=seat)
                else:
                    if g["projects"].get(str(seat)) and seat not in g.setdefault("declared", []):
                        g["declared"].append(seat)
                    bg.apply_play(room, seat, bg.bot_play(room, seat))
            self.assertEqual(room["phase"], "finished", mode)
            if mode in ("tutorial", "single"):
                self.assertEqual(room["round_no"], 1, mode)
            else:
                self.assertGreaterEqual(max(room["scores"]), room["target"], mode)
