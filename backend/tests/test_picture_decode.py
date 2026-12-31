import asyncio
import unittest

from app.picture_decode import (PUZZLES, CATEGORIES, CreateIn, GuessIn, HintIn,
                                JoinIn, RoomGuessIn, RoomHintIn, decode_bank,
                                decode_create, decode_guess, decode_hint,
                                decode_join, decode_room_guess, decode_room_hint,
                                decode_start, decode_state, hint_text, matches,
                                points_for, public)
from app.picture_game import BANK


class PictureDecodeTest(unittest.TestCase):
    def test_bank_shape(self):
        self.assertGreaterEqual(len(PUZZLES), 106)
        self.assertEqual(len(CATEGORIES), 9)
        ops = {part for p in PUZZLES for part in p["parts"] if isinstance(part, str)}
        for op in ("+", "×2", "داخل", "قبل"):
            self.assertIn(op, ops)
        for p in PUZZLES:
            pub = public(p)
            self.assertNotIn("answer", pub)
            self.assertEqual(sum(pub["slots"]), len(p["answer"].replace(" ", "")))

    def test_arabic_normalization_and_aliases(self):
        p = PUZZLES[0]
        self.assertTrue(matches("ضيافه عربيه", p))
        self.assertTrue(matches("ضيافة", p))
        self.assertFalse(matches("كبسة", p))

    def test_graduated_hints(self):
        p = PUZZLES[0]
        hints = [hint_text(p, i) for i in range(1, 5)]
        self.assertIn(p["cat"], hints[0])
        self.assertIn("حرف", hints[1])
        self.assertIn(p["answer"][0], hints[2])
        self.assertIn("ـ", hints[3])
        self.assertGreater(points_for(0, 30), points_for(4, 0))

    def test_solo_endpoints(self):
        bank = asyncio.run(decode_bank())["data"]
        self.assertEqual(bank["total"], len(PUZZLES))
        hint = asyncio.run(decode_hint(HintIn(puzzle_id=0, level=3)))["data"]
        self.assertIn("يبدأ", hint["hint"])
        guess = asyncio.run(decode_guess(GuessIn(
            puzzle_id=0, text=PUZZLES[0]["answer"], hints_used=1, seconds_left=20)))["data"]
        self.assertTrue(guess["correct"])
        self.assertGreater(guess["points"], 0)

    def test_group_ffa_flow(self):
        room = asyncio.run(decode_create(CreateIn(name="أ")))["data"]
        code = room["code"]
        asyncio.run(decode_join(JoinIn(code=code, name="ب")))
        started = asyncio.run(decode_start(code, CreateIn(name="أ")))["data"]
        self.assertEqual(started["phase"], "playing")
        self.assertEqual(started["seconds_left"], 30)
        hinted = asyncio.run(decode_room_hint(code, RoomHintIn(name="ب")))["data"]
        self.assertEqual(len(hinted["my_hints"]), 1)
        # جواب الجولة الحالية من البنك مباشرة للاختبار
        from app.picture_decode import ROOMS, BY_ID
        answer = BY_ID[ROOMS[code]["puzzle_ids"][ROOMS[code]["round"]]]["answer"]
        wrong = asyncio.run(decode_room_guess(code, RoomGuessIn(name="ب", text="شيء بعيد جدا")))["data"]
        self.assertFalse(wrong["correct"])
        right = asyncio.run(decode_room_guess(code, RoomGuessIn(name="أ", text=answer)))["data"]
        self.assertTrue(right["correct"])
        right2 = asyncio.run(decode_room_guess(code, RoomGuessIn(name="ب", text=answer)))["data"]
        self.assertEqual(right2["phase"], "reveal")
        self.assertEqual(right2["answer"], answer)
        self.assertGreater(right2["scores"]["أ"], right2["scores"]["ب"])
        state = asyncio.run(decode_state(code, "أ"))["data"]
        self.assertEqual(state["code"], code)

    def test_closeness_feedback_without_reveal(self):
        from app.picture_decode import closeness, PUZZLES
        first = PUZZLES[0]
        self.assertEqual(closeness(first["answer"].split()[0], first), "near")
        self.assertEqual(closeness("طائرة ورقية بعيدة", first), "far")

    def test_hidden_mode_bank_untouched(self):
        self.assertGreaterEqual(len(BANK), 341)


if __name__ == "__main__":
    unittest.main()
