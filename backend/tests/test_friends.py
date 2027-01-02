"""اختبارات ID والأصدقاء والدعوات والإشعارات وحفظ الغرف."""
import asyncio
import copy
import unittest

from app import main
from app.room_store import decode, encode


def run(coro):
    return asyncio.get_event_loop_policy().new_event_loop().run_until_complete(coro)


class FakeStorage:
    def __init__(self):
        self.data = {}

    async def save(self, key, data):
        self.data[key] = copy.deepcopy(data)
        return True

    async def load(self, key):
        return copy.deepcopy(self.data.get(key))

    async def delete(self, key):
        return self.data.pop(key, None) is not None

    async def list_keys(self, pattern="*"):
        if pattern == "*":
            return [k for k in self.data if not k.startswith(("ACCT-", "PLAYERID-", "ROOMS-"))]
        prefix = pattern.rstrip("*")
        return [k for k in self.data if k.startswith(prefix)]

    async def exists(self, key):
        return key in self.data

    async def clear(self):
        self.data.clear()
        return True


class FriendsFlow(unittest.TestCase):
    def setUp(self):
        self.old = main.storage
        main.storage = FakeStorage()
        main.PRESENCE.clear()
        main.CHAT_MESSAGES.clear()

    def tearDown(self):
        main.storage = self.old

    def _register(self, name):
        return run(main.auth_register(main.AuthRequest(username=name, password="pass1234")))["data"]

    def test_id_search_request_accept_invite(self):
        a = self._register("saudtest")
        b = self._register("mesharitest")
        self.assertRegex(a["player_id"], r"^SOT-\d{6}$")
        self.assertNotEqual(a["player_id"], b["player_id"])
        # ID ثابت بعد الدخول من جديد
        again = run(main.auth_login(main.AuthRequest(username="saudtest", password="pass1234")))["data"]
        self.assertEqual(again["player_id"], a["player_id"])
        a = again
        # بحث برقم ID وبالاسم
        found = run(main.friends_search(main.FriendSearchRequest(
            username="saudtest", token=a["token"], query=b["player_id"])))["data"]
        self.assertEqual(found[0]["username"], "mesharitest")
        found2 = run(main.friends_search(main.FriendSearchRequest(
            username="saudtest", token=a["token"], query="meshari")))["data"]
        self.assertEqual(found2[0]["player_id"], b["player_id"])
        # طلب يظهر دعوة واردة + إشعار عند الثاني، والتكرار ممنوع
        sent = run(main.friends_request(main.FriendTargetRequest(
            username="saudtest", token=a["token"], target=b["player_id"])))["data"]
        self.assertEqual(sent["status"], "pending")
        with self.assertRaises(Exception):
            run(main.friends_request(main.FriendTargetRequest(
                username="saudtest", token=a["token"], target="mesharitest")))
        with self.assertRaises(Exception):  # نفسه
            run(main.friends_request(main.FriendTargetRequest(
                username="saudtest", token=a["token"], target=a["player_id"])))
        state_b = run(main.friends_state(main.TokenRequest(
            username="mesharitest", token=b["token"])))["data"]
        self.assertEqual(len(state_b["incoming_requests"]), 1)
        self.assertEqual(state_b["unread"], 1)
        self.assertEqual(state_b["notifications"][0]["type"], "friend_request")
        # قبول: صداقة عند الطرفين وإشعار للمرسل وحالة متصل
        rid = state_b["incoming_requests"][0]["id"]
        run(main.friends_respond(main.FriendRespondRequest(
            username="mesharitest", token=b["token"], request_id=rid, accept=True)))
        state_a = run(main.friends_state(main.TokenRequest(
            username="saudtest", token=a["token"])))["data"]
        self.assertEqual([f["username"] for f in state_a["friends"]], ["mesharitest"])
        self.assertTrue(state_a["friends"][0]["online"])
        self.assertIsNotNone(state_a["friends"][0]["last_seen"])
        # دعوة غرفة بضغطة تصل إشعارًا برابط مباشر
        run(main.friends_invite_room(main.RoomInviteRequest(
            username="saudtest", token=a["token"], friend="mesharitest",
            game="حروف مع سعود", room_code="ABC12", url="/basta?code=ABC12")))
        state_b = run(main.friends_state(main.TokenRequest(
            username="mesharitest", token=b["token"])))["data"]
        invite = state_b["notifications"][0]
        self.assertEqual(invite["type"], "room_invite")
        self.assertEqual(invite["action_url"], "/basta?code=ABC12")

    def test_reject_privacy_block_remove(self):
        a = self._register("alphaone")
        b = self._register("betaone")
        c = self._register("gammaone")
        # خصوصية: قافل الطلبات
        run(main.friends_privacy(main.PrivacyRequest(
            username="betaone", token=b["token"], who_can_add="nobody", show_presence=False)))
        with self.assertRaises(Exception):
            run(main.friends_request(main.FriendTargetRequest(
                username="alphaone", token=a["token"], target="betaone")))
        run(main.friends_privacy(main.PrivacyRequest(
            username="betaone", token=b["token"], who_can_add="everyone", show_presence=False)))
        # رفض
        run(main.friends_request(main.FriendTargetRequest(
            username="alphaone", token=a["token"], target="betaone")))
        state_b = run(main.friends_state(main.TokenRequest(
            username="betaone", token=b["token"])))["data"]
        rid = state_b["incoming_requests"][0]["id"]
        run(main.friends_respond(main.FriendRespondRequest(
            username="betaone", token=b["token"], request_id=rid, accept=False)))
        state_a = run(main.friends_state(main.TokenRequest(
            username="alphaone", token=a["token"])))["data"]
        self.assertEqual(state_a["friends"], [])
        self.assertEqual(state_a["outgoing_requests"], [])
        # حظر يمنع الطلب ويخفي من البحث، وفك الحظر يرجع
        run(main.friends_block(main.FriendTargetRequest(
            username="betaone", token=b["token"], target="alphaone")))
        with self.assertRaises(Exception):
            run(main.friends_request(main.FriendTargetRequest(
                username="alphaone", token=a["token"], target="betaone")))
        found = run(main.friends_search(main.FriendSearchRequest(
            username="alphaone", token=a["token"], query="betaone")))["data"]
        self.assertEqual(found, [])
        run(main.friends_unblock(main.FriendTargetRequest(
            username="betaone", token=b["token"], target="alphaone")))
        # قبول ثم إلغاء صداقة من الطرفين
        run(main.friends_request(main.FriendTargetRequest(
            username="gammaone", token=c["token"], target="alphaone")))
        state_a = run(main.friends_state(main.TokenRequest(
            username="alphaone", token=a["token"])))["data"]
        run(main.friends_respond(main.FriendRespondRequest(
            username="alphaone", token=a["token"],
            request_id=state_a["incoming_requests"][0]["id"], accept=True)))
        run(main.friends_remove(main.FriendTargetRequest(
            username="alphaone", token=a["token"], target="gammaone")))
        state_c = run(main.friends_state(main.TokenRequest(
            username="gammaone", token=c["token"])))["data"]
        self.assertEqual(state_c["friends"], [])


class RoomStoreCodec(unittest.TestCase):
    def test_roundtrip_sets_and_int_keys(self):
        room = {"used": {"a", "b"}, "g": {"powers": {0: {"erase": True}, 1: {"erase": False}},
                                           "wins": {0: 2, 1: 1}}, "players": [{"name": "سعود"}]}
        back = decode(encode(room))
        self.assertEqual(back, room)
        self.assertIsInstance(back["used"], set)
        self.assertIn(0, back["g"]["powers"])


if __name__ == "__main__":
    unittest.main()


class FriendChatFlow(unittest.TestCase):
    def setUp(self):
        self.old = main.storage
        main.storage = FakeStorage()
        main.PRESENCE.clear(); main.CHAT_MESSAGES.clear(); main.CHAT_TYPING.clear()
        main.CHAT_THREAD_CACHE.clear(); main.CHAT_PAIR_CACHE.clear(); main.CHAT_SUBS.clear()
    def tearDown(self):
        main.storage = self.old
    def _register(self, name):
        return run(main.auth_register(main.AuthRequest(username=name, password="pass1234")))["data"]
    def test_durable_history_read_typing_notification_block(self):
        a = self._register("chata"); b = self._register("chatb"); c = self._register("chatc")
        # غير صديق ممنوع
        with self.assertRaises(Exception):
            run(main.friend_chat_send(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb", text="هلا")))
        run(main.friends_request(main.FriendTargetRequest(username="chata", token=a["token"], target="chatb")))
        sb = run(main.friends_state(main.TokenRequest(username="chatb", token=b["token"])))["data"]
        run(main.friends_respond(main.FriendRespondRequest(username="chatb", token=b["token"], request_id=sb["incoming_requests"][0]["id"], accept=True)))
        run(main.friend_chat_typing(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb", typing=True)))
        st = run(main.friend_chat_state(main.FriendChatRequest(username="chatb", token=b["token"], friend="chata")))["data"]
        self.assertTrue(st["typing"]); self.assertTrue(st["friend"]["online"])
        sent = run(main.friend_chat_send(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb", text="هلا مشاري", client_id="c-1")))["data"]
        self.assertIsNotNone(sent["message"]["delivered_at"]); self.assertIsNone(sent["message"]["read_at"])
        # إعادة إرسال بنفس client_id لا تكرر الرسالة (إرسال تفاؤلي آمن)
        dup = run(main.friend_chat_send(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb", text="هلا مشاري", client_id="c-1")))["data"]
        self.assertEqual(dup["message"]["id"], sent["message"]["id"])
        sb = run(main.friends_state(main.TokenRequest(username="chatb", token=b["token"])))["data"]
        self.assertEqual(sb["chat_unread"], 1); self.assertEqual(sb["friends"][0]["unread_chat"], 1)
        self.assertEqual(sb["notifications"][0]["action_url"], "/?chat=chata")
        opened = run(main.friend_chat_state(main.FriendChatRequest(username="chatb", token=b["token"], friend="chata")))["data"]
        self.assertIsNotNone(opened["messages"][-1]["read_at"])
        # تاريخ دائم من التخزين وصح قراءة يرجع للمرسل
        again = run(main.friend_chat_state(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb")))["data"]
        self.assertEqual(again["messages"][-1]["text"], "هلا مشاري")
        self.assertIsNotNone(again["messages"][-1]["read_at"])
        sb = run(main.friends_state(main.TokenRequest(username="chatb", token=b["token"])))["data"]
        self.assertEqual(sb["chat_unread"], 0)
        # خصوصية آخر ظهور
        run(main.friends_privacy(main.PrivacyRequest(username="chatb", token=b["token"], who_can_add="everyone", show_presence=False)))
        st = run(main.friend_chat_state(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb")))["data"]
        self.assertFalse(st["friend"]["online"]); self.assertIsNone(st["friend"]["last_seen"])
        # حظر يوقف المراسلة
        run(main.friends_block(main.FriendTargetRequest(username="chatb", token=b["token"], target="chata")))
        with self.assertRaises(Exception):
            run(main.friend_chat_send(main.FriendChatRequest(username="chata", token=a["token"], friend="chatb", text="بعد الحظر")))

    def test_small_events_and_cached_typing_send(self):
        a = self._register("speeda"); b = self._register("speedb")
        run(main.friends_request(main.FriendTargetRequest(username="speeda", token=a["token"], target="speedb")))
        sb = run(main.friends_state(main.TokenRequest(username="speedb", token=b["token"])))["data"]
        run(main.friends_respond(main.FriendRespondRequest(username="speedb", token=b["token"], request_id=sb["incoming_requests"][0]["id"], accept=True)))
        # فتح المحادثة يعبّي كاش التحقق والخيط
        run(main.friend_chat_state(main.FriendChatRequest(username="speeda", token=a["token"], friend="speedb")))
        q = asyncio.Queue(); main.CHAT_SUBS.setdefault(main._chat_key("speeda", "speedb"), set()).add(q)
        loads = []
        orig_load = main.storage.load
        async def counting_load(key):
            loads.append(key)
            if key == main._acct_key("speedb"):
                # البث يسبق تحميل حساب المستقبل للإشعار: الحدث بالطابور أصلًا
                self.assertGreater(q.qsize(), 0)
            return await orig_load(key)
        main.storage.load = counting_load
        try:
            run(main.friend_chat_typing(main.FriendChatRequest(username="speeda", token=a["token"], friend="speedb", typing=True)))
            self.assertEqual(loads, [])  # كتابة بلا أي رحلة قاعدة
            ev = q.get_nowait()
            self.assertEqual(ev, {"type": "typing", "from": "speeda", "typing": True})
            run(main.friend_chat_send(main.FriendChatRequest(username="speeda", token=a["token"], friend="speedb", text="سريع", client_id="s-1")))
            ev = q.get_nowait()
            self.assertEqual(ev["type"], "message"); self.assertEqual(ev["message"]["text"], "سريع")
            self.assertNotIn("messages", ev)  # حدث صغير لا حالة كاملة
            # الإرسال الثاني: لا تحميل حسابين ولا خيط، فقط حساب المستقبل للإشعار
            loads.clear()
            run(main.friend_chat_send(main.FriendChatRequest(username="speeda", token=a["token"], friend="speedb", text="ثانية", client_id="s-2")))
            self.assertEqual(loads, [main._acct_key("speedb")])
        finally:
            main.storage.load = orig_load
            main.CHAT_SUBS.get(main._chat_key("speeda", "speedb"), set()).discard(q)


class SocialAuditFixes(unittest.TestCase):
    def setUp(self):
        self.old = main.storage
        main.storage = FakeStorage()
        main.PRESENCE.clear(); main.CHAT_MESSAGES.clear()
    def tearDown(self):
        main.storage = self.old
    def test_diagnostics_hides_database_url(self):
        import os
        os.environ["DATABASE_URL"] = "postgresql://u:p@host/db"
        snap = main.get_diagnostics_snapshot()
        self.assertNotIn("postgresql://", str(snap["environment_variables"]))
    def test_legacy_chat_cannot_impersonate_or_read(self):
        run(main.auth_register(main.AuthRequest(username="legacyone", password="pass1234")))
        with self.assertRaises(Exception):
            run(main.send_chat(main.ChatRequest(sender="legacyone", recipient="x", text="هلا")))
        with self.assertRaises(Exception):
            run(main.get_chat(me="legacyone", friend="x"))
    def test_presence_needs_token(self):
        run(main.auth_register(main.AuthRequest(username="presone", password="pass1234")))
        main.PRESENCE.clear()
        run(main.heartbeat(main.PresenceRequest(name="presone")))
        self.assertNotIn("presone", main.PRESENCE)
    def test_gzip_skips_stream_paths(self):
        seen = {}
        async def inner(scope, receive, send):
            seen["path"] = scope["path"]
        mw = main._NoGzipStreamMiddleware(inner)
        run(mw({"type": "http", "path": "/friends/chat/stream",
                "headers": [(b"accept-encoding", b"gzip")]}, None, None))
        self.assertEqual(seen["path"], "/friends/chat/stream")
