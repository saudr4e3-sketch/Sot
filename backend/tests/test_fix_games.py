import asyncio
import time
import unittest

from fastapi import HTTPException


def run(coro):
    return asyncio.run(coro)


class PictureFixTest(unittest.TestCase):
    def _room(self):
        from app.picture_game import BANK, _new_room, join, JoinReq
        room = _new_room("أ", False)
        run(join(JoinReq(code=room["code"], name="ب")))
        by_name = {it["name"]: it for it in BANK}
        room["pictures"]["أ"] = by_name["قطة"]      # حي، بالبيت
        room["pictures"]["ب"] = by_name["دراجة"]    # وسيلة نقل، مو حي
        room["turn"] = "أ"
        return room

    def test_referee_judges_askers_picture_not_answerers(self):
        from app.picture_game import AskReq, AnswerReq, ask, answer
        room = self._room()
        # أ يسأل عن صورته (قطة: حي) وب يجاوب إي — صح، رغم صورة ب مو حية
        run(ask(room["code"], AskReq(name="أ", key="alive")))
        st = run(answer(room["code"], AnswerReq(name="ب", answer=True)))["data"]
        self.assertFalse(any("راجع إجابتك" in m["text"] for m in st["messages"]))

    def test_bot_answers_about_human_picture(self):
        from app.picture_game import BANK, BOT, AskReq, _new_room, ask
        room = _new_room("أ", True)
        by_name = {it["name"]: it for it in BANK}
        room["pictures"]["أ"] = by_name["قطة"]
        room["pictures"][BOT] = by_name["دراجة"]
        room["turn"] = "أ"
        st = run(ask(room["code"], AskReq(name="أ", key="alive")))["data"]
        answers = [m["text"] for m in st["messages"] if m["kind"] == "answer" and m["from"] == BOT]
        self.assertEqual(answers[-1], "إي ✅")

    def test_hints_one_by_one_and_reveal_changes_state(self):
        from app.picture_game import RevealReq, reveal, state_for
        room = self._room()
        room["questions_done"] = 10
        room["hint_shown"] = True
        self.assertEqual(len(state_for(room, "أ")["my_hints"]), 1)
        room["questions_done"] = 12
        self.assertEqual(len(state_for(room, "أ")["my_hints"]), 2)
        room["questions_done"] = 14
        self.assertEqual(len(state_for(room, "أ")["my_hints"]), 3)
        # كشف يدوي بدري يغيّر فعليًا: تلميح + ضبابية + نقاط
        room2 = self._room()
        before = state_for(room2, "أ")
        after = run(reveal(room2["code"], RevealReq(name="أ", level=2)))["data"]
        self.assertEqual(before["my_hints"], [])
        self.assertEqual(len(after["my_hints"]), 2)
        self.assertLess(after["reveal_blur_px"], before["reveal_blur_px"])
        self.assertLess(after["reveal_points"], before["reveal_points"])
        with self.assertRaises(HTTPException):
            run(reveal(room2["code"], RevealReq(name="أ", level=1)))


class DrawingFixTest(unittest.TestCase):
    def test_zero_seconds_transitions_and_saves_gallery_vote(self):
        from app.drawing_game import GalleryVoteReq, _new_room, gallery_vote, state_for
        room = _new_room("أ", True)
        # البوت أو أ يرسم؛ نجبر جولة رسم منتهية الوقت
        if room["phase"] == "choose":
            from app.drawing_game import _choose
            _choose(room, room["drawer"], room["options"][0]["id"])
        room["strokes"] = [{"points": [{"x": 1, "y": 2}], "color": "#111", "width": 4, "erase": False}]
        room["deadline"] = time.time() - 0.01
        st = state_for(room, "أ")
        self.assertEqual(st["round"], 2)  # انتقلت الجولة (والبوت رسامها فيبدأ الرسم)
        self.assertEqual(len(st["gallery"]), 1)
        self.assertTrue(st["gallery"][0]["strokes"])
        self.assertEqual(st["last_round"]["round"], 1)
        st = run(gallery_vote(room["code"], GalleryVoteReq(
            name="أ", round=1, category="أوضح رسمة")))["data"]
        self.assertEqual(st["gallery"][0]["votes"]["أوضح رسمة"], 1)
        self.assertEqual(st["my_gallery_votes"]["أوضح رسمة"], 1)
        with self.assertRaises(HTTPException):
            run(gallery_vote(room["code"], GalleryVoteReq(
                name="أ", round=99, category="أوضح رسمة")))

    def test_bot_drawing_state_does_not_crash(self):
        from app.drawing_game import BOT, _new_room, state_for
        room = _new_room("أ", True)
        room["drawer"] = BOT
        from app.drawing_game import _start_round
        _start_round(room)
        st = state_for(room, "أ")
        self.assertEqual(st["phase"], "draw")
        self.assertTrue(st["strokes"])


class TahneekaFixTest(unittest.TestCase):
    def _started(self, vs_bot=False):
        from app.tahneeka_game import (CATEGORIES, CreateIn, JoinIn, StartIn,
                                       tahneeka_create, tahneeka_join, tahneeka_start)
        room = run(tahneeka_create(CreateIn(name="أ", vs_bot=vs_bot)))["data"]
        if not vs_bot:
            run(tahneeka_join(JoinIn(code=room["code"], name="ب", team=1)))
        run(tahneeka_start(room["code"], StartIn(name="أ", categories=CATEGORIES[:5])))
        return room["code"]

    def test_cannot_start_with_one_team(self):
        from app.tahneeka_game import (CATEGORIES, CreateIn, StartIn,
                                       tahneeka_create, tahneeka_start)
        room = run(tahneeka_create(CreateIn(name="أ")))["data"]
        self.assertFalse(room["can_start"])
        with self.assertRaises(HTTPException) as ctx:
            run(tahneeka_start(room["code"], StartIn(name="أ", categories=CATEGORIES[:5])))
        self.assertIn("فريق واحد", ctx.exception.detail)

    def test_bot_plays_its_turn_and_empty_guess_keeps_turn(self):
        from app.tahneeka_game import GuessIn, ROOMS, state, tahneeka_guess
        code = self._started(vs_bot=True)
        with self.assertRaises(HTTPException):
            run(tahneeka_guess(code, GuessIn(name="أ", text="  ")))
        self.assertEqual(ROOMS[code]["g"]["turn"], 0)
        answer = ROOMS[code]["g"]["answers"][0]
        run(tahneeka_guess(code, GuessIn(name="أ", text=answer)))
        self.assertEqual(ROOMS[code]["g"]["turn"], 1)
        ROOMS[code]["g"]["bot_due"] = time.time() - 1
        st = state(ROOMS[code], "أ")
        self.assertTrue(any(g["name"].startswith("البوت") for g in st["g"]["guesses"]))
        self.assertEqual(st["g"]["turn"], 0)

    def test_double_lifeline_two_attempts_input_stays(self):
        from app.tahneeka_game import GuessIn, ROOMS, tahneeka_guess, tahneeka_lifeline
        code = self._started()
        st = run(tahneeka_lifeline(code, GuessIn(name="أ", text="double")))["data"]
        self.assertEqual(st["g"]["attempts_left"], 2)
        self.assertTrue(st["g"]["input_enabled"])
        st = run(tahneeka_guess(code, GuessIn(name="أ", text="شيء بعيد جدا")))["data"]
        self.assertEqual(st["g"]["turn"], 0)
        self.assertEqual(st["g"]["attempts_left"], 1)
        self.assertTrue(st["g"]["input_enabled"])
        answer = ROOMS[code]["g"]["answers"][0]
        st = run(tahneeka_guess(code, GuessIn(name="أ", text=answer)))["data"]
        self.assertTrue(st["correct"])
        self.assertEqual(st["g"]["turn"], 1)

    def test_daily_challenge_specific(self):
        from app.tahneeka_game import GuessIn, _daily, tahneeka_daily, tahneeka_daily_guess
        day = run(tahneeka_daily())["data"]
        self.assertEqual(day["answers_count"], 6)
        self.assertNotIn("answers", day)
        _, _, _, answers = _daily()
        ok = run(tahneeka_daily_guess(GuessIn(name="أ", text=answers[0])))["data"]
        self.assertTrue(ok["correct"])
        bad = run(tahneeka_daily_guess(GuessIn(name="أ", text="جواب مستحيل جدا")))["data"]
        self.assertFalse(bad["correct"])
        self.assertIn("مو من أكبر 6", bad["message"])
        with self.assertRaises(HTTPException):
            run(tahneeka_daily_guess(GuessIn(name="أ", text=" ")))


class ImposterFixTest(unittest.TestCase):
    def test_bot_clues_distinct_word_hides_default_count_clear(self):
        from app.imposter_game import CreateReq, TextReq, clue, create
        st = run(create(CreateReq(name="أ", with_bots=True)))["data"]
        self.assertEqual(st["player_count"], 4)
        self.assertEqual(st["default_total_with_bots"], 4)
        self.assertEqual(st["default_bots"], 3)
        self.assertTrue(st["word_visible"])
        self.assertIsNotNone(st["my_word"])
        bot_clues = [c for n, c in st["clues"].items() if n != "أ"]
        self.assertEqual(len(bot_clues), len(set(bot_clues)))
        st = run(clue(st["code"], TextReq(name="أ", text="تلميحي الخاص")))["data"]
        self.assertFalse(st["word_visible"])
        self.assertIsNone(st["my_word"])


if __name__ == "__main__":
    unittest.main()
