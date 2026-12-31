import asyncio
import unittest

from app.basta_game import (ActionReq, CreateReq, JoinReq, basta_action,
                            basta_buzzer_lookup, basta_create, basta_join,
                            basta_state)
from app.tahneeka_game import (CATEGORIES, CreateIn, GuessIn, JoinIn, StartIn,
                               NameIn, tahneeka_bank, tahneeka_create,
                               tahneeka_guess, tahneeka_join, tahneeka_lifeline,
                               tahneeka_next, tahneeka_start, ROOMS as TAH_ROOMS)


class KhmenAdditionsTest(unittest.TestCase):
    def test_setup_buzzer_presence_actions(self):
        data = asyncio.run(basta_create(CreateReq(
            game="huroof", name="مضيف", mode="online",
            settings={"size": 5, "team_names": ["الصقور", "الذئاب"],
                      "team_colors": ["#111111", "#222222"],
                      "more_questions": True, "mobile_buzzer": True})))["data"]
        self.assertEqual(data["teams"][0]["name"], "الصقور")
        self.assertEqual(data["teams"][1]["color"], "#222222")
        self.assertEqual(len(data["buzzer_code"]), 6)
        self.assertTrue(data["buzzer_code"].isdigit())
        lookup = asyncio.run(basta_buzzer_lookup(data["buzzer_code"]))["data"]
        self.assertEqual(lookup["code"], data["code"])
        code = data["code"]
        asyncio.run(basta_join(JoinReq(code=code, name="لاعب", team=1)))
        asyncio.run(basta_action(code, ActionReq(name="مضيف", action="start")))
        state = asyncio.run(basta_state(code, "لاعب"))["data"]
        self.assertIn("لاعب", state["teams"][1]["online"])
        self.assertEqual(state["g"]["progress"]["total"], 25)
        # اختيار خلية ثم تلميح وتخطي
        asyncio.run(basta_action(code, ActionReq(
            name="مضيف", action="pick", payload={"cell": 0, "team": 0})))
        hinted = asyncio.run(basta_action(code, ActionReq(
            name="مضيف", action="hint")))["data"]
        self.assertEqual(hinted["g"]["hint_level"], 1)
        skipped = asyncio.run(basta_action(code, ActionReq(
            name="مضيف", action="skip")))["data"]
        self.assertEqual(skipped["g"]["phase"], "pick")
        switched = asyncio.run(basta_action(code, ActionReq(
            name="مضيف", action="switch_turn")))["data"]
        self.assertIn(switched["g"]["turn"], (0, 1))


class TahneekaTest(unittest.TestCase):
    def test_bank(self):
        bank = asyncio.run(tahneeka_bank())["data"]
        self.assertGreaterEqual(len(CATEGORIES), 8)
        self.assertEqual(bank["total"], 48)

    def test_full_flow(self):
        room = asyncio.run(tahneeka_create(CreateIn(
            name="أ", team_name="الصقور", icon="🦅", color="#0E7C7B")))["data"]
        code = room["code"]
        asyncio.run(tahneeka_join(JoinIn(code=code, name="ب", team=1)))
        cats = CATEGORIES[:5]
        started = asyncio.run(tahneeka_start(code, StartIn(name="أ", categories=cats)))["data"]
        self.assertEqual(started["phase"], "playing")
        self.assertEqual(len(started["g"]["answers"]), 6)
        self.assertEqual([a["points"] for a in started["g"]["answers"]],
                         [100, 200, 300, 400, 500, 600])
        # مساعدة تلميح ثم إجابة صحيحة من البنك مباشرة
        hinted = asyncio.run(tahneeka_lifeline(code, GuessIn(name="أ", text="hint")))["data"]
        self.assertFalse(hinted["lifelines"][0]["hint"])
        answer = TAH_ROOMS[code]["g"]["answers"][0]
        right = asyncio.run(tahneeka_guess(code, GuessIn(name="أ", text=answer)))["data"]
        self.assertTrue(right["correct"])
        self.assertGreater(right["scores"][0], 0)
        # دور ب: إجابتين ثم خطأ ثم صح
        doubled = asyncio.run(tahneeka_lifeline(code, GuessIn(name="ب", text="double")))["data"]
        self.assertTrue(doubled["g"]["double_guess"])
        wrong = asyncio.run(tahneeka_guess(code, GuessIn(name="ب", text="شيء بعيد جدا")))["data"]
        self.assertFalse(wrong["correct"])
        self.assertEqual(wrong["g"]["turn"], 1)
        answer2 = TAH_ROOMS[code]["g"]["answers"][1]
        right2 = asyncio.run(tahneeka_guess(code, GuessIn(name="ب", text=answer2)))["data"]
        self.assertTrue(right2["correct"])


if __name__ == "__main__":
    unittest.main()
