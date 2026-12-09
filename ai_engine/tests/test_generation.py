import json
import unittest
from io import BytesIO
from urllib.error import URLError
from unittest.mock import patch

from kivo_ai.generation import (
    _validate_citations,
    build_study_guide_prompt,
    _call_ollama,
    OllamaError,
    generate_questions,
    generate_study_guide,
)


SOURCE_DOCUMENTS = [{
    "id": "lecture-file",
    "name": "Biology lecture.pdf",
    "role": "lecture",
    "segments": [{
        "sourceId": "lecture-file-page-4",
        "location": "Page 4",
        "text": "Mitochondria produce ATP through cellular respiration.",
    }],
    "limitations": [],
}]


class LocalGenerationTests(unittest.TestCase):
    @patch.dict("os.environ", {
        "OLLAMA_BASE_URL": "http://127.0.0.1:11434",
        "OLLAMA_MODEL": "qwen2.5:3b-instruct",
    })
    @patch("kivo_ai.generation.urlopen")
    def test_ollama_call_uses_local_chat_json_mode(self, urlopen_mock):
        urlopen_mock.return_value = BytesIO(
            b'{"message":{"content":"{\\"ok\\":true}"}}'
        )

        result = _call_ollama("Generate a study guide.")

        request = urlopen_mock.call_args.args[0]
        body = json.loads(request.data.decode("utf-8"))
        self.assertEqual(request.full_url, "http://127.0.0.1:11434/api/chat")
        self.assertEqual(body["model"], "qwen2.5:3b-instruct")
        self.assertEqual(body["format"], "json")
        self.assertTrue(result["ok"])

    @patch("kivo_ai.generation.urlopen", side_effect=URLError("offline"))
    def test_unavailable_ollama_fails_instead_of_using_extractive_fallback(self, _urlopen_mock):
        with self.assertRaises(OllamaError) as raised:
            _call_ollama("Generate a study guide.")

        self.assertEqual(raised.exception.status_code, 503)
        self.assertIn("Start Ollama", str(raised.exception))

    def test_prompt_uses_selected_study_mode(self):
        prompt = build_study_guide_prompt(
            title="Cell biology",
            difficulty="Beginner",
            mode="understanding",
            academic={"course": "Biology"},
            source_text="SOURCE CONTENT",
        )

        self.assertIn("Teach for understanding", prompt)
        self.assertIn("SOURCE CONTENT", prompt)
        self.assertIn("Biology", prompt)

    def test_invalid_citations_are_removed_and_unique_page_is_normalized(self):
        generated = {
            "sections": [{
                "sourceRefs": [
                    {"sourceId": "lecture-file-page-4", "location": "Page 99"},
                    {"sourceId": "invented-id", "location": "Page 4"},
                ],
            }],
        }

        removed = _validate_citations(
            generated,
            {"lecture-file-page-4": {"Page 4"}},
        )

        self.assertEqual(removed, 1)
        self.assertEqual(
            generated["sections"][0]["sourceRefs"],
            [{"sourceId": "lecture-file-page-4", "location": "Page 4"}],
        )

    @patch("kivo_ai.generation._call_ollama")
    def test_generated_guide_keeps_real_material_pages(self, call_model):
        call_model.return_value = {
            "overview": "Mitochondria produce ATP.",
            "sections": [{
                "heading": "Mitochondria",
                "content": "Mitochondria produce ATP through cellular respiration.",
                "sourceRefs": [{
                    "sourceId": "lecture-file-page-4",
                    "location": "Page 4",
                }],
            }],
            "terms": [{
                "term": "ATP",
                "meaning": "The cell's main energy-carrying molecule.",
            }],
        }

        guide = generate_study_guide(
            title="Cell biology",
            difficulty="Beginner",
            mode="understanding",
            academic={"course": "Biology"},
            source="Mitochondria produce ATP through cellular respiration.",
            source_documents=SOURCE_DOCUMENTS,
        )

        self.assertEqual(guide["sections"][0]["sourceRefs"][0]["location"], "Page 4")
        self.assertEqual(guide["references"][0]["name"], "Biology lecture.pdf")
        self.assertEqual(guide["references"][0]["locations"], ["Page 4"])
        self.assertEqual(guide["terms"][0]["term"], "ATP")
        self.assertEqual(guide["noteMode"], "understanding")

    @patch("kivo_ai.generation._call_ollama")
    def test_questions_keep_source_citations(self, call_model):
        call_model.return_value = {
            "questions": [{
                "prompt": "What does this process produce?",
                "options": ["ATP", "DNA", "RNA", "Water"],
                "answer": 0,
                "topic": "Cellular respiration",
                "explanation": "The cited lecture states that cellular respiration produces ATP.",
                "sourceRefs": [{
                    "sourceId": "lecture-file-page-4",
                    "location": "Page 4",
                }],
            }],
        }

        result = generate_questions(
            title="Cell biology",
            difficulty="Beginner",
            question_type="MCQ",
            count=1,
            source="Cellular respiration produces ATP.",
            source_sections=[{
                "content": "Mitochondria produce ATP through cellular respiration.",
                "sourceRefs": [{
                    "sourceId": "lecture-file-page-4",
                    "location": "Page 4",
                }],
            }],
            source_documents=SOURCE_DOCUMENTS,
        )

        self.assertEqual(
            result["questions"][0]["sourceRefs"],
            [{"sourceId": "lecture-file-page-4", "location": "Page 4"}],
        )


if __name__ == "__main__":
    unittest.main()
