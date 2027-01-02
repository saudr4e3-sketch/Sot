"""اختبارات بسطة: بنوك نظيفة وجولة كاملة لكل لعبة ضد البوت/جهاز واحد."""
import asyncio
import unittest

from app.basta_data import FEUD, HUROOF, SHANKARA, first_letter, matches, norm
from app.basta_game import (ActionReq, CreateReq, ROOMS, _huroof_win,
                            basta_action, basta_create, basta_state)


def run(coro):
    return asyncio.get_event_loop_policy().new_event_loop().run_until_complete(coro)


class BastaBanks(unittest.TestCase):
    def test_huroof_bank(self):
        self.assertGreaterEqual(len(HUROOF), 150)
        answers = [norm(q["answer"]) for q in HUROOF]
        self.assertEqual(len(answers), len(set(answers)))
        for q in HUROOF:
            self.assertEqual(q["letter"], first_letter(q["answer"]))
            self.assertTrue(q["question"] and q["cat"] and len(q["hints"]) == 2)

    def test_shankara_bank(self):
        self.assertGreaterEqual(len(SHANKARA), 50)
        for q in SHANKARA:
            self.assertTrue(q["answer"] and q["explain"] and len(q["decoys"]) >= 3)

    def test_feud_bank(self):
        self.assertGreaterEqual(len(FEUD), 35)
        for q in FEUD:
            self.assertEqual(sum(a["points"] for a in q["answers"]), 100)
            self.assertTrue(5 <= len(q["answers"]) <= 8)

    def test_arabic_matching(self):
        self.assertTrue(matches("الكعبه", "الكعبة"))
        self.assertTrue(matches("قهوه عربيه", "القهوة العربية"))
        self.assertFalse(matches("سيارة", "قهوة"))


class BastaGames(unittest.TestCase):
    def _create(self, game, mode="bots"):
        data = run(basta_create(CreateReq(game=game, name="سعود", mode=mode)))["data"]
        return data

    def _act(self, code, action, payload=None, name="سعود"):
        return run(basta_action(code, ActionReq(name=name, action=action, payload=payload or {})))["data"]

    def test_huroof_full_path_win(self):
        g = {"size": 5, "owners": [None] * 25}
        for r in range(5):
            g["owners"][r * 5 + 2] = 0
        self.assertTrue(_huroof_win(g, 0))
        self.assertFalse(_huroof_win(g, 1))

    def test_huroof_bot_round(self):
        data = self._create("huroof")
        code = data["code"]
        self.assertEqual(data["phase"], "playing")
        cell = next(i for i, o in enumerate(data["g"]["owners"]) if o is None)
        data = self._act(code, "pick", {"cell": cell, "team": 0})
        self.assertEqual(data["g"]["phase"], "answer")
        # جواب غلط مرتين: فرصة ثانية ثم خلية فارغة
        data = self._act(code, "answer", {"text": "جواب غلط تماماً", "team": 0})
        self.assertEqual(data["g"]["answering"], 1)
        room = ROOMS[code]
        room["g"]["bot_at"] = 1
        run(basta_state(code, "سعود"))
        self.assertIn(room["g"]["phase"], ("pick", "answer"))

    def test_huroof_buzz_reveal_grant_skip(self):
        data = self._create("huroof", mode="device")
        code = data["code"]
        cell = next(i for i, o in enumerate(data["g"]["owners"]) if o is None)
        data = self._act(code, "pick", {"cell": cell, "team": 0})
        data = self._act(code, "buzz", {"team": 1})
        self.assertEqual(data["g"]["buzz"]["team"], 1)
        self.assertEqual(data["g"]["answering"], 1)
        with self.assertRaises(Exception):
            self._act(code, "buzz", {"team": 0})
        data = self._act(code, "reveal")
        self.assertEqual(data["g"]["phase"], "reveal")
        self.assertTrue(data["g"]["question"]["answer"])
        data = self._act(code, "grant", {"team": 1})
        self.assertEqual(data["g"]["owners"][cell], 1)
        self.assertEqual(data["g"]["phase"], "pick")
        cell2 = next(i for i, o in enumerate(data["g"]["owners"]) if o is None)
        data = self._act(code, "pick", {"cell": cell2, "team": data["g"]["turn"]})
        data = self._act(code, "reveal")
        data = self._act(code, "grant", {"team": None})
        self.assertIsNone(data["g"]["owners"][cell2])
        self.assertEqual(data["g"]["phase"], "pick")

    def test_shankara_bot_round(self):
        data = self._create("shankara")
        code = data["code"]
        data = self._act(code, "write", {"text": "جواب مزيف مقنع"})
        self.assertEqual(data["g"]["phase"], "vote")
        idx = next(i for i, o in enumerate(data["g"]["options"]) if not o["mine"])
        data = self._act(code, "vote", {"index": idx})
        self.assertEqual(data["g"]["phase"], "reveal")
        self.assertTrue(data["g"]["answer"])
        data = self._act(code, "next")
        self.assertEqual(data["g"]["phase"], "write")

    def test_feud_bot_rounds(self):
        data = self._create("feud")
        code = data["code"]
        room = ROOMS[code]
        # مواجهة: جواب صحيح من اللوحة مباشرة
        answer = room["g"]["question"]["answers"][1]["text"]
        data = self._act(code, "buzz_guess", {"text": answer, "team": 0})
        self.assertGreater(data["g"]["bank"], 0)
        # أكمل الجولة بحكم المقدّم: ثلاث غلطات ثم سرقة فاشلة أو كشف الكل
        for _ in range(12):
            if room["g"]["phase"] in ("round_end",):
                break
            if room["g"]["phase"] == "choose":
                if room["g"].get("faceoff_winner") == 1:
                    room["g"]["bot_at"] = 1
                    data = run(basta_state(code, "سعود"))["data"]
                else:
                    data = self._act(code, "choose", {"play": True})
            elif room["g"]["phase"] in ("play", "steal"):
                team = room["g"]["control"] if room["g"]["phase"] == "play" else 1 - room["g"]["control"]
                data = self._act(code, "judge", {"strike": True, "team": team})
            elif room["g"]["phase"] == "faceoff":
                room["g"]["bot_at"] = 1  # نفّذ البوت فوراً
                run(basta_state(code, "سعود"))
                data = run(basta_state(code, "سعود"))["data"]
        self.assertIn(room["g"]["phase"], ("round_end", "play", "steal", "choose"))


if __name__ == "__main__":
    unittest.main()
