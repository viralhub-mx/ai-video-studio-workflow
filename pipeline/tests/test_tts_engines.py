"""Test đơn vị cho pipeline/tts_engines.py — dùng phản hồi giả lập, KHÔNG gọi mạng, KHÔNG cần khoá thật.

Chạy:  .venv/bin/python -m unittest discover -s pipeline/tests -v
"""
import base64
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from tts_engines import (  # noqa: E402
    ElevenLabsTTS,
    TTSConfigError,
    TTSRequestError,
    alignment_to_words,
    shift_words,
)

FAKE_KEY = "sk_test_FAKE_KEY_DO_NOT_LEAK_123"
FAKE_AUDIO = b"ID3\x04\x00fake-mp3-bytes"


def make_alignment(text: str, step: float = 0.1) -> dict:
    chars = list(text)
    return {
        "characters": chars,
        "character_start_times_seconds": [round(i * step, 3) for i in range(len(chars))],
        "character_end_times_seconds": [round((i + 1) * step, 3) for i in range(len(chars))],
    }


class FakeHttp:
    """Ghi lại request và trả lần lượt các phản hồi giả lập."""

    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, url, headers, body, timeout):
        self.calls.append({"url": url, "headers": headers, "body": json.loads(body.decode("utf-8"))})
        return self.responses.pop(0)


def ok_response(text="Xin chào bạn", with_alignment=True):
    data = {"audio_base64": base64.b64encode(FAKE_AUDIO).decode()}
    if with_alignment:
        data["alignment"] = make_alignment(text)
        data["normalized_alignment"] = make_alignment(text)
    return 200, json.dumps(data).encode()


class AlignmentTests(unittest.TestCase):
    def test_groups_characters_into_vietnamese_words(self):
        words = alignment_to_words(make_alignment("Học viện Ecom."))
        self.assertEqual([w["word"] for w in words], ["Học", "viện", "Ecom."])
        self.assertEqual(words[0], {"word": "Học", "start": 0.0, "end": 0.3})
        self.assertEqual(words[1], {"word": "viện", "start": 0.4, "end": 0.8})
        self.assertEqual(words[2]["start"], 0.9)

    def test_multiple_and_edge_spaces(self):
        words = alignment_to_words(make_alignment("  a   bc "))
        self.assertEqual([w["word"] for w in words], ["a", "bc"])

    def test_bad_alignment_returns_none(self):
        self.assertIsNone(alignment_to_words(None))
        self.assertIsNone(alignment_to_words({}))
        self.assertIsNone(alignment_to_words({"characters": ["a"], "character_start_times_seconds": [],
                                              "character_end_times_seconds": [0.1]}))
        self.assertIsNone(alignment_to_words(make_alignment("   ")))

    def test_shift_words_applies_speed_then_offset(self):
        out = shift_words([{"word": "a", "start": 0.97, "end": 1.94}], offset=2.0, speed=0.97)
        self.assertEqual(out, [{"word": "a", "start": 3.0, "end": 4.0}])


class ElevenLabsConfigTests(unittest.TestCase):
    def test_missing_key_raises_clear_error(self):
        with self.assertRaises(TTSConfigError) as cm:
            ElevenLabsTTS(env={"ELEVENLABS_VOICE_ID": "v1"})
        self.assertIn("ELEVENLABS_API_KEY", str(cm.exception))
        self.assertIn("--tts-engine vieneu", str(cm.exception))

    def test_missing_voice_raises_without_leaking_key(self):
        with self.assertRaises(TTSConfigError) as cm:
            ElevenLabsTTS(env={"ELEVENLABS_API_KEY": FAKE_KEY})
        self.assertNotIn(FAKE_KEY, str(cm.exception))

    def test_reads_env_and_defaults(self):
        tts = ElevenLabsTTS(env={"ELEVENLABS_API_KEY": FAKE_KEY, "ELEVENLABS_VOICE_ID": "voiceABC"})
        self.assertEqual(tts.voice_id, "voiceABC")
        self.assertEqual(tts.model_id, "eleven_v4")
        self.assertEqual(tts.output_format, "mp3_44100_128")
        self.assertEqual(tts.audio_ext, ".mp3")

    def test_repr_never_contains_key(self):
        tts = ElevenLabsTTS(env={"ELEVENLABS_API_KEY": FAKE_KEY, "ELEVENLABS_VOICE_ID": "v"})
        self.assertNotIn(FAKE_KEY, repr(tts))
        self.assertNotIn(FAKE_KEY, str(tts))


class ElevenLabsSynthTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def make(self, http, **kw):
        env = {"ELEVENLABS_API_KEY": FAKE_KEY, "ELEVENLABS_VOICE_ID": "voiceABC"}
        return ElevenLabsTTS(env=env, http_post=http, **kw)

    def test_request_shape(self):
        http = FakeHttp([ok_response()])
        self.make(http).synth("Xin chào bạn", self.dir / "l1", previous_text="Trước", next_text="Sau")
        call = http.calls[0]
        self.assertEqual(
            call["url"],
            "https://api.elevenlabs.io/v1/text-to-speech/voiceABC/with-timestamps?output_format=mp3_44100_128",
        )
        self.assertEqual(call["headers"]["xi-api-key"], FAKE_KEY)
        self.assertEqual(call["body"], {"text": "Xin chào bạn", "model_id": "eleven_v4", "language_code": "vi",
                                        "previous_text": "Trước", "next_text": "Sau"})

    def test_no_language_code_for_multilingual_v2(self):
        http = FakeHttp([ok_response()])
        self.make(http, model_id="eleven_multilingual_v2").synth("Xin chào bạn", self.dir / "l1")
        self.assertNotIn("language_code", http.calls[0]["body"])

    def test_writes_audio_and_returns_words(self):
        http = FakeHttp([ok_response("Xin chào bạn")])
        res = self.make(http).synth("Xin chào bạn", self.dir / "l1")
        self.assertEqual(res.audio_path, self.dir / "l1.mp3")
        self.assertEqual(res.audio_path.read_bytes(), FAKE_AUDIO)
        self.assertEqual([w["word"] for w in res.words], ["Xin", "chào", "bạn"])

    def test_missing_alignment_means_whisper_fallback(self):
        http = FakeHttp([ok_response(with_alignment=False)])
        res = self.make(http).synth("Xin chào", self.dir / "l1")
        self.assertIsNone(res.words)

    def test_retries_on_429_then_succeeds(self):
        http = FakeHttp([(429, b'{"detail":{"message":"busy"}}'), ok_response()])
        import tts_engines
        orig, tts_engines.time.sleep = tts_engines.time.sleep, lambda s: None
        try:
            res = self.make(http).synth("Xin chào bạn", self.dir / "l1")
        finally:
            tts_engines.time.sleep = orig
        self.assertEqual(len(http.calls), 2)
        self.assertTrue(res.audio_path.exists())

    def test_http_error_message_has_detail_but_no_key(self):
        http = FakeHttp([(401, b'{"detail":{"status":"invalid_api_key","message":"Invalid API key"}}')])
        with self.assertRaises(TTSRequestError) as cm:
            self.make(http).synth("Xin chào", self.dir / "l1")
        msg = str(cm.exception)
        self.assertIn("401", msg)
        self.assertIn("Invalid API key", msg)
        self.assertNotIn(FAKE_KEY, msg)

    def test_malformed_response(self):
        http = FakeHttp([(200, b'{"nope": 1}')])
        with self.assertRaises(TTSRequestError):
            self.make(http).synth("Xin chào", self.dir / "l1")


if __name__ == "__main__":
    unittest.main()
