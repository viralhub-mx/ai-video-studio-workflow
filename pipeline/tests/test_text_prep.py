"""Test cho cấu hình giọng, bảng phát âm, ánh xạ mốc chữ và hệ số tốc độ (không gọi mạng).

Chạy:  .venv/bin/python -m unittest discover -s pipeline/tests -v
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from text_prep import (  # noqa: E402
    DEFAULT_TTS_CONFIG,
    apply_pronunciations,
    load_env_file,
    load_pronunciations,
    load_tts_config,
    remap_words,
)
from tts_engines import alignment_to_words, shift_words  # noqa: E402


def alignment_for(text, step=0.1):
    n = len(text)
    return {"characters": list(text),
            "character_start_times_seconds": [i * step for i in range(n)],
            "character_end_times_seconds": [(i + 1) * step for i in range(n)]}


ECOM_RULES = load_pronunciations(DEFAULT_TTS_CONFIG.parent / "pronunciations.json")


class SpeedFactorTests(unittest.TestCase):
    def test_divides_by_speed_factor_1_10(self):
        # Audio gốc 1.1s rút còn 1.0s sau atempo=1.10 → mốc 1.1 phải thành 1.0.
        out = shift_words([{"word": "a", "start": 0.55, "end": 1.1}], offset=0.0, speed=1.10)
        self.assertEqual(out, [{"word": "a", "start": 0.5, "end": 1.0}])

    def test_offset_added_after_division(self):
        out = shift_words([{"word": "a", "start": 2.2, "end": 3.3}], offset=10.0, speed=1.10)
        self.assertEqual(out[0]["start"], 12.0)
        self.assertEqual(out[0]["end"], 13.0)

    def test_speed_one_is_identity_plus_offset(self):
        out = shift_words([{"word": "a", "start": 0.3, "end": 0.7}], offset=0.25, speed=1.0)
        self.assertEqual(out, [{"word": "a", "start": 0.55, "end": 0.95}])


class PronunciationTests(unittest.TestCase):
    def test_default_table_first_rule_is_ecom(self):
        self.assertEqual((ECOM_RULES[0].src, ECOM_RULES[0].dst), ("Ecom", "E-com"))

    def test_case_insensitive_and_word_boundary(self):
        p = apply_pronunciations("Học viện Ecom, ECOM và ecom. Ecommerce eCom", ECOM_RULES)
        self.assertEqual(p.tts_text, "Học viện E-com, E-com và E-com. Ecommerce E-com")
        self.assertTrue(p.changed)

    def test_original_text_untouched(self):
        p = apply_pronunciations("Học viện Ecom", ECOM_RULES)
        self.assertEqual(p.original, "Học viện Ecom")

    def test_no_rules_no_change(self):
        p = apply_pronunciations("Xin  chào", [])
        self.assertEqual(p.tts_text, "Xin chào")
        self.assertFalse(p.changed)

    def test_rule_validation(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "p.json"
            f.write_text(json.dumps({"rules": [{"from": "hai từ", "to": "x"}]}), encoding="utf-8")
            with self.assertRaises(ValueError):
                load_pronunciations(f)
            f.write_text(json.dumps({"rules": [{"from": "x", "to": " "}]}), encoding="utf-8")
            with self.assertRaises(ValueError):
                load_pronunciations(f)

    def test_missing_file_means_no_rules(self):
        self.assertEqual(load_pronunciations("/khong/ton/tai.json"), [])


class RemapWordsTests(unittest.TestCase):
    def test_alignment_maps_back_to_original_word(self):
        p = apply_pronunciations("Chào Học viện Ecom.", ECOM_RULES)
        tts_words = alignment_to_words(alignment_for(p.tts_text))
        self.assertEqual(tts_words[-1]["word"], "E-com.")
        words = remap_words(tts_words, p)
        self.assertEqual([w["word"] for w in words], ["Chào", "Học", "viện", "Ecom."])
        self.assertEqual((words[-1]["start"], words[-1]["end"]), (tts_words[-1]["start"], tts_words[-1]["end"]))

    def test_replacement_with_spaces_merges_timestamps(self):
        from text_prep import PronRule
        import re
        rules = [PronRule("AI", "ây ai", re.compile(r"(?<!\w)AI(?!\w)", re.IGNORECASE))]
        p = apply_pronunciations("Dùng AI bán hàng", rules)
        self.assertEqual(p.tts_text, "Dùng ây ai bán hàng")
        tts_words = alignment_to_words(alignment_for(p.tts_text))
        words = remap_words(tts_words, p)
        self.assertEqual([w["word"] for w in words], ["Dùng", "AI", "bán", "hàng"])
        self.assertEqual(words[1]["start"], tts_words[1]["start"])  # "ây"
        self.assertEqual(words[1]["end"], tts_words[2]["end"])  # "ai"

    def test_count_mismatch_returns_none_for_whisper_fallback(self):
        p = apply_pronunciations("Học viện Ecom", ECOM_RULES)
        self.assertIsNone(remap_words([{"word": "x", "start": 0, "end": 1}], p))
        self.assertIsNone(remap_words(None, p))

    def test_full_chain_remap_then_speed(self):
        p = apply_pronunciations("Ecom hay", ECOM_RULES)
        words = shift_words(remap_words(alignment_to_words(alignment_for(p.tts_text, step=0.11)), p), 1.0, 1.10)
        self.assertEqual(words[0]["word"], "Ecom")
        self.assertAlmostEqual(words[0]["end"], 1.0 + 5 * 0.11 / 1.10, places=3)  # "E-com" = 5 ký tự


class ConfigTests(unittest.TestCase):
    def test_default_config_values(self):
        cfg = load_tts_config(env={})
        el = cfg["elevenlabs"]
        self.assertEqual(cfg["engine"], "elevenlabs")
        self.assertEqual(el["voice_id"], "ueSxRO0nLF1bj93J2hVt")
        self.assertEqual(el["model_id"], "eleven_v4")
        self.assertEqual(el["output_format"], "mp3_44100_192")
        self.assertEqual(el["speed_factor"], 1.10)
        self.assertEqual(el["voice_settings"], {"stability": 0.65, "similarity_boost": 0.8, "style": 0.05,
                                                "use_speaker_boost": True})
        self.assertTrue(Path(cfg["pronunciations_file"]).exists())
        self.assertNotIn("api_key", json.dumps(cfg).lower())

    def test_env_overrides(self):
        cfg = load_tts_config(env={"ELEVENLABS_VOICE_ID": "v2", "ELEVENLABS_MODEL_ID": "m2",
                                   "ELEVENLABS_OUTPUT_FORMAT": "wav_44100", "ELEVENLABS_SPEED_FACTOR": "1.05",
                                   "ELEVENLABS_VOICE_SETTINGS": '{"stability": 0.5}'})
        el = cfg["elevenlabs"]
        self.assertEqual((el["voice_id"], el["model_id"], el["output_format"], el["speed_factor"]),
                         ("v2", "m2", "wav_44100", 1.05))
        self.assertEqual(el["voice_settings"], {"stability": 0.5})


class EnvFileTests(unittest.TestCase):
    def test_loads_only_prefixed_keys_without_overriding(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "s.env"
            f.write_text('# chú thích\nOTHER_SECRET=zzz\nexport ELEVENLABS_API_KEY="sk_fake"\n'
                         "ELEVENLABS_VOICE_ID='keep-me-not'\n", encoding="utf-8")
            env = {"ELEVENLABS_VOICE_ID": "existing"}
            loaded = load_env_file(f, env=env)
        self.assertEqual(loaded, ["ELEVENLABS_API_KEY"])
        self.assertEqual(env["ELEVENLABS_API_KEY"], "sk_fake")
        self.assertEqual(env["ELEVENLABS_VOICE_ID"], "existing")
        self.assertNotIn("OTHER_SECRET", env)


if __name__ == "__main__":
    unittest.main()
