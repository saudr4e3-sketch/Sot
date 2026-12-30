"""اختبارات بنوك وحكم جلسة حنكة: سلامة البيانات قبل اللعب.

تشغيل: cd backend && python -m unittest tests.test_banks -v
"""
import re
import unittest
from pathlib import Path

from app.drawing_game import WORDS, WORDS_QUARANTINE, guess_matches as fannia_match
from app.picture_game import (
    BANK, BANK_QUARANTINE, _key, _pick_for, _truth,
    guess_matches as picture_match, parse_free_question,
)

FRONTEND = Path(__file__).resolve().parents[2] / "frontend" / "src" / "app"


class PictureBank(unittest.TestCase):
    def test_no_duplicates_or_missing(self):
        names = [_key(b["name"]) for b in BANK]
        self.assertEqual(len(names), len(set(names)))
        for b in BANK:
            self.assertTrue(b["name"] and b["emoji"] and b["hint"] and b["image"])
            self.assertTrue(b["attrs"])
            self.assertIn(b["diff"], (1, 2, 3))
            self.assertTrue(b["cat"])

    def test_quarantine_only_duplicates(self):
        # المكرر القديم انعزل، ولا عنصر ناقص تسرب للبنك
        self.assertTrue(all(q["reason"] == "اسم مكرر" for q in BANK_QUARANTINE))

    def test_bank_grew(self):
        self.assertGreaterEqual(len(BANK), 270)

    def test_referee_questions(self):
        self.assertEqual(parse_free_question("هل يؤكل؟"), ("edible", False))
        self.assertEqual(parse_free_question("هل صورتي تنوكل؟"), ("edible", False))
        self.assertEqual(parse_free_question("مو كبير؟"), ("big", True))
        self.assertEqual(parse_free_question("هل هو صغير؟"), ("big", True))
        self.assertEqual(parse_free_question("هل لونه أحمر؟"), ("color:أحمر", False))
        self.assertIsNone(parse_free_question("وش رايك بالجو اليوم؟"))

    def test_color_unknown_is_not_a_wrong_answer(self):
        unknown = next(b for b in BANK if not b["color"])
        self.assertIsNone(_truth(unknown, "color:أحمر"))
        red = next(b for b in BANK if b["color"] == "أحمر")
        self.assertTrue(_truth(red, "color:أحمر"))
        self.assertFalse(_truth(red, "color:أزرق"))

    def test_guess_aliases_and_spelling(self):
        lamp = next(b for b in BANK if b["name"] == "مصباح")
        self.assertTrue(picture_match("كشاف", lamp))
        self.assertTrue(picture_match("مصباحح", lamp))
        self.assertFalse(picture_match("سيارة", lamp))

    def test_no_repeat_picks(self):
        picks = [_pick_for("لاعب-اختبار", set())["id"] for _ in range(20)]
        self.assertEqual(len(picks), len(set(picks)))


class DrawingBank(unittest.TestCase):
    def test_words_valid_and_grew(self):
        self.assertGreaterEqual(len(WORDS), 155)
        words = [w["word"] for w in WORDS]
        self.assertEqual(len(words), len(set(words)))
        for w in WORDS:
            self.assertTrue(w["word"] and w["cat"])
            self.assertIn(w["diff"], (1, 2, 3))
        self.assertEqual(WORDS_QUARANTINE, [])

    def test_approximate_guess(self):
        school = next(w for w in WORDS if w["word"] == "مدرسة")
        self.assertTrue(fannia_match("مدرسه", school))
        self.assertTrue(fannia_match("المدرسة", school))
        self.assertFalse(fannia_match("مستشفى", school))


class TakhmeenBank(unittest.TestCase):
    def test_puzzles_unique_and_complete(self):
        src = (FRONTEND / "takhmeen" / "page.tsx").read_text(encoding="utf-8")
        answers = re.findall(r"answer: '([^']+)'", src)
        self.assertGreaterEqual(len(answers), 100)
        self.assertEqual(len(answers), len(set(answers)), "إجابات مكررة في تخمين الصور")
        self.assertEqual(src.count("hint2: '"), len(answers))


class HomeUi(unittest.TestCase):
    def test_no_fake_stats_or_hero(self):
        src = (FRONTEND / "page.tsx").read_text(encoding="utf-8")
        for fake in ("184392", "52810", "27456", "LIVE_STATS", "LEADERBOARD_DATA",
                     "زايد، اخطف النجوم"):
            self.assertNotIn(fake, src)
        for game in ("مزاد المحنكين", "تحدي الصور", "تخمين الصور", "حصة الفنية"):
            self.assertIn(game, src)


if __name__ == "__main__":
    unittest.main()


class FanniaVisualFixes(unittest.TestCase):
    def test_rounds_six(self):
        from app.drawing_game import ROUNDS
        self.assertEqual(ROUNDS, 6)

    def test_swap_gives_four_new(self):
        from app.drawing_game import _new_room, _options
        room = _new_room("مختبر-بديلة", True)
        first = {w["id"] for w in room["options"]}
        _options(room, exclude_ids=first)
        second = {w["id"] for w in room["options"]}
        self.assertEqual(len(second), 4)
        self.assertFalse(first & second)

    def test_bot_drawings_cover_common_words(self):
        from app.drawing_game import BOT_DRAWINGS
        for word in ("مفتاح", "بيت", "مدرسة", "مسجد", "سيارة", "قطة", "جمل", "قهوة"):
            self.assertIn(word, BOT_DRAWINGS)
            self.assertGreaterEqual(len(BOT_DRAWINGS[word]), 3)


class GuestAndSeasonal(unittest.TestCase):
    def test_guest_first_screen_and_404(self):
        home = (FRONTEND / "page.tsx").read_text(encoding="utf-8")
        self.assertIn("العب كضيف الآن", home)
        self.assertIn("ديمو ضد البوت", home)
        nf = (FRONTEND / "not-found.tsx").read_text(encoding="utf-8")
        self.assertIn("ضيّعت الجلسة؟", nf)
        self.assertIn('href="/"', nf)

    def test_seasonal_banks(self):
        cats = {b["cat"] for b in BANK}
        self.assertTrue({"رمضان", "يوم وطني", "كأس عالم"} <= cats)
        self.assertGreaterEqual(len(BANK), 300)
        wcats = {w["cat"] for w in WORDS}
        self.assertTrue({"رمضان", "يوم وطني", "كأس عالم"} <= wcats)
        self.assertGreaterEqual(len(WORDS), 180)
        src = (FRONTEND / "takhmeen" / "page.tsx").read_text(encoding="utf-8")
        for cat in ("رمضان", "يوم وطني", "كأس عالم"):
            self.assertIn(f"cat: '{cat}'", src)

    def test_referee_explains(self):
        from app.picture_game import guess_feedback
        lamp = next(b for b in BANK if b["name"] == "مصباح")
        self.assertIn("قرّبت", guess_feedback("مصباححح", lamp))
        self.assertIn("تصنيف", guess_feedback("سيارة", lamp))


class ImposterGame(unittest.TestCase):
    def test_bot_room_flow_and_secret_hiding(self):
        import asyncio
        from app.imposter_game import CreateReq, TextReq, clue, create, revenge, vote
        st = asyncio.run(create(CreateReq(name="مختبر", with_bots=True)))["data"]
        self.assertEqual(len(st["players"]), 4)
        self.assertIn(st["my_role"], ("imposter", "honest"))
        self.assertTrue(st["my_word"] and st["cat"])
        self.assertIsNone(st["secret_word"])
        st = asyncio.run(clue(st["code"], TextReq(name="مختبر", text="تلميح عام")))["data"]
        self.assertEqual(st["phase"], "vote")
        self.assertEqual(st["votes"], {})  # تصويت سري قبل الكشف
        target = next(p for p in st["players"] if p != "مختبر")
        st = asyncio.run(vote(st["code"], TextReq(name="مختبر", text=target)))["data"]
        self.assertIn(st["phase"], ("result", "imposter_guess"))
        if st["phase"] == "result":
            st = asyncio.run(revenge(st["code"], __import__("app.imposter_game", fromlist=["NameReq"]).NameReq(name="مختبر")))["data"]
            self.assertEqual(st["round"], 2)
            self.assertEqual(st["phase"], "clue")
