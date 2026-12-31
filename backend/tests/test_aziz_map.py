import pathlib, unittest
from app.basta_game import _huroof_win
ROOT=pathlib.Path(__file__).resolve().parents[2]
class AzizMapTest(unittest.TestCase):
    def test_green_top_bottom_orange_left_right_bfs(self):
        g={"size":5,"owners":[None]*25,"winning_path":[]}
        for i in (2,7,12,17,22): g["owners"][i]=0
        self.assertTrue(_huroof_win(g,0)); self.assertEqual(g["winning_path"],[2,7,12,17,22])
        g={"size":5,"owners":[None]*25,"winning_path":[]}
        for i in (10,11,12,13,14): g["owners"][i]=1
        self.assertTrue(_huroof_win(g,1)); self.assertEqual(g["winning_path"],[10,11,12,13,14])
    def test_stage_and_map_present(self):
        basta=(ROOT/"frontend/src/app/basta/page.tsx").read_text()
        home=(ROOT/"frontend/src/app/page.tsx").read_text()
        css=(ROOT/"frontend/src/styles/globals.css").read_text()
        for x in ("aziz-stage","aziz-buzzer","aziz-cup","انكشف الجواب عند المقدّم"): self.assertIn(x,basta)
        self.assertNotIn("خريطة 1/1 لكل لعبة",home)  # حذفها سعود: مالها داعي
        for x in ("aziz-pick","aziz-shake","aziz-confetti","hanka-reduced"): self.assertIn(x,css)
if __name__=="__main__": unittest.main()

class AzizPrioritiesTest(unittest.TestCase):
    def test_steal_timer_stats_numbers_and_coverage(self):
        from app.basta_game import _huroof_new,_huroof_pick,_huroof_buzz,state_for
        room={"settings":{"size":5,"classic":False,"jokers":0,"categories":["جغرافيا"],"numbers_mode":True,"steal_timer":True,"team_names":["أخضر","برتقالي"],"team_colors":["#16A34A","#F97316"]},"g":None,"phase":"lobby","game":"huroof","mode":"device","host":"أخضر","players":[{"name":"أخضر","team":0},{"name":"برتقالي","team":1}],"scores":{},"team_scores":[0,0],"used":set(),"code":"TEST1","buzzer_code":"123456","round":1,"result":"","broadcast":False}
        _huroof_new(room); room["phase"]="playing"
        self.assertEqual(room["g"]["numbers"],list(range(1,26)))
        _huroof_pick(room,0,0)
        self.assertEqual(room["g"]["question"]["cat"],"جغرافيا")
        import time; before=time.time(); _huroof_buzz(room,"أخضر",0)
        self.assertLessEqual(room["g"]["deadline"]-before,10.2)
        st=state_for(room,"أخضر","host")
        self.assertEqual(st["g"]["summary"][0]["buzz"],1)
        self.assertGreaterEqual(st["g"]["question"]["coverage"],1)
    def test_classic_hides_numbers(self):
        from app.basta_game import _huroof_new
        room={"settings":{"size":5,"classic":True,"jokers":0,"numbers_mode":True},"g":None,"phase":"lobby"}
        _huroof_new(room); self.assertEqual(room["g"]["numbers"],[])
