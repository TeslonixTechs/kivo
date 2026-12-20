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
    OllamaResponseError,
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

    def test_quality_report_marks_uncited_content_and_removed_citations(self):
        generated = {
            "overview": "Mitochondria produce ATP.",
            "sourceRefs": [{
                "sourceId": "made-up-source",
                "location": "Page 4",
            }],
            "sections": [{
                "heading": "Mitochondria",
                "content": "Mitochondria produce ATP.",
                "sourceRefs": [],
            }],
        }
        with patch("kivo_ai.generation._call_ollama", return_value=generated):
            guide = generate_study_guide(
                title="Cell biology",
                difficulty="Beginner",
                mode="comprehensive",
                academic={},
                source="Mitochondria produce ATP.",
                source_documents=SOURCE_DOCUMENTS,
            )

        quality = guide["qualityReport"]
        self.assertEqual(quality["citationCoverage"], {
            "citedItems": 0,
            "totalItems": 2,
            "percent": 0,
        })
        self.assertEqual(quality["invalidCitationsRemoved"], 1)
        self.assertEqual(len(quality["uncitedItems"]), 2)

    @patch("kivo_ai.generation._call_ollama")
    def test_generated_guide_keeps_real_material_pages(self, call_model):
        call_model.return_value = {
            "overview": "Mitochondria produce ATP.",
            "sourceRefs": [{
                "sourceId": "lecture-file-page-4",
                "location": "Page 4",
            }],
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
        self.assertEqual(guide["qualityReport"]["citationCoverage"]["percent"], 100)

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
        self.assertEqual(
            result["qualityReport"]["citationCoverage"]["percent"],
            100,
        )

    @patch("kivo_ai.generation._call_ollama")
    def test_rejects_question_count_mismatch(self, call_model):
        call_model.return_value = {
            "questions": [{
                "prompt": "What does this process produce?",
                "options": ["ATP", "DNA", "RNA", "Water"],
                "answer": 0,
                "explanation": "The source states this.",
            }],
        }

        with self.assertRaisesRegex(OllamaResponseError, "returned 1 questions; 2 were requested"):
            generate_questions(
                title="Cell biology",
                difficulty="Beginner",
                question_type="MCQ",
                count=2,
                source="Cellular respiration produces ATP.",
                source_sections=[],
                source_documents=[],
            )

    @patch("kivo_ai.generation._call_ollama")
    def test_rejects_duplicate_mcq_options(self, call_model):
        call_model.return_value = {
            "questions": [{
                "prompt": "What does this process produce?",
                "options": ["ATP", "ATP", "RNA", "Water"],
                "answer": 0,
                "explanation": "The source states this.",
            }],
        }

        with self.assertRaisesRegex(OllamaResponseError, "malformed MCQ"):
            generate_questions(
                title="Cell biology",
                difficulty="Beginner",
                question_type="MCQ",
                count=1,
                source="Cellular respiration produces ATP.",
                source_sections=[],
                source_documents=[],
            )

    @patch("kivo_ai.generation._call_ollama")
    def test_batches_large_question_requests_and_deduplicates(self, call_model):
        call_model.side_effect = [
            {
                "questions": [
                    {
                        "prompt": f"Batch 1 Question {index}?",
                        "options": ["A) One", "B) Two", "C) Three", "D) Four"],
                        "answer": "B",
                        "explanation": "Grounded explanation.",
                    }
                    for index in range(5)
                ],
            },
            {
                "questions": [
                    {
                        "prompt": "Batch 1 Question 0?",
                        "options": ["One", "Two", "Three", "Four"],
                        "answer": 1,
                        "explanation": "Duplicate prompt should be skipped.",
                    },
                    {
                        "prompt": "Batch 2 Question A?",
                        "options": ["Alpha", "Beta", "Gamma", "Delta"],
                        "answer": "0",
                        "explanation": "Grounded explanation.",
                    },
                    {
                        "prompt": "Batch 2 Question B?",
                        "options": ["North", "South", "East", "West"],
                        "answer": 2,
                        "explanation": "Grounded explanation.",
                    },
                ],
            },
        ]

        result = generate_questions(
            title="Cell biology",
            difficulty="Beginner",
            question_type="MCQ",
            count=7,
            source="Cellular respiration produces ATP.",
            source_sections=[],
            source_documents=[],
        )

        self.assertEqual(len(result["questions"]), 7)
        self.assertEqual(result["questions"][0]["answer"], 1)
        self.assertEqual(result["questions"][0]["options"], ["One", "Two", "Three", "Four"])
        self.assertEqual(result["questions"][5]["answer"], 0)
        self.assertEqual(call_model.call_count, 2)

    @patch("kivo_ai.generation.urlopen")
    def test_ollama_call_strips_markdown_code_fences(self, urlopen_mock):
        urlopen_mock.return_value = BytesIO(
            b'{"message":{"content":"```json\\n{\\"ok\\":true}\\n```"}}'
        )

        result = _call_ollama("Return JSON.")

        self.assertTrue(result["ok"])

    @patch("kivo_ai.generation.urlopen")
    def test_ollama_oom_returns_actionable_error(self, urlopen_mock):
        from urllib.error import HTTPError

        urlopen_mock.side_effect = HTTPError(
            "http://127.0.0.1:11434/api/chat",
            500,
            "Internal Server Error",
            hdrs=None,
            fp=BytesIO(b'{"error":"unable to allocate CPU_REPACK buffer"}'),
        )
        with self.assertRaises(OllamaError) as raised:
            _call_ollama("Generate a study guide.")

        self.assertEqual(raised.exception.status_code, 503)
        self.assertIn("ran out of available memory", str(raised.exception))

    @patch("kivo_ai.generation.urlopen")
    def test_ollama_status_normalizes_latest_tag(self, urlopen_mock):
        from kivo_ai.generation import ollama_status

        urlopen_mock.return_value = BytesIO(
            b'{"models":[{"name":"qwen2.5:3b-instruct:latest"}]}'
        )
        with patch.dict("os.environ", {"OLLAMA_MODEL": "qwen2.5:3b-instruct"}):
            status = ollama_status()

        self.assertTrue(status["available"])
        self.assertTrue(status["modelAvailable"])
        self.assertIn("qwen2.5:3b-instruct:latest", status["installedModels"])


if __name__ == "__main__":
    unittest.main()
