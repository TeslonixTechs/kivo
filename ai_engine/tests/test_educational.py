import unittest

from kivo_ai.educational import (
    build_questions,
    build_study_guide,
    evaluate_answer,
)


SOURCE = (
    "The heart pumps blood through the circulatory system. "
    "The atria receive blood before it enters the ventricles. "
    "The ventricles contract to send blood into arteries."
)


class EducationalEngineTests(unittest.TestCase):
    def test_study_guide_is_source_grounded(self) -> None:
        guide = build_study_guide(
            SOURCE,
            title="Human Anatomy",
            difficulty="Intermediate",
        )

        self.assertIn("Human Anatomy", guide["title"])
        self.assertTrue(guide["sections"])
        self.assertIn("heart", guide["overview"].lower())

    def test_study_guide_preserves_source_locations_and_roles(self) -> None:
        guide = build_study_guide(
            "The heart pumps blood through the circulatory system.",
            title="Human Anatomy",
            difficulty="Intermediate",
            source_documents=[
                {
                    "id": "lecture-source",
                    "name": "Lecture.pdf",
                    "role": "lecture",
                    "segments": [{
                        "sourceId": "lecture-page-2",
                        "location": "Page 2",
                        "text": "The heart pumps blood through the circulatory system.",
                    }],
                    "limitations": ["Scanned diagrams were not analyzed."],
                },
                {
                    "id": "textbook-source",
                    "name": "Textbook.pdf",
                    "role": "textbook",
                    "segments": [{
                        "sourceId": "textbook-page-9",
                        "location": "Page 9",
                        "text": "The ventricles contract to send blood into arteries.",
                    }],
                },
            ],
            mode="examination",
        )

        self.assertEqual(
            guide["sections"][0]["sourceRefs"],
            [{"sourceId": "lecture-page-2", "location": "Page 2"}],
        )
        self.assertEqual(
            [reference["sourceId"] for reference in guide["references"]],
            ["lecture-source", "textbook-source"],
        )
        self.assertEqual(guide["references"][0]["locations"], ["Page 2"])
        self.assertTrue(guide["reconciliation"]["lectureScope"])
        self.assertTrue(guide["reconciliation"]["supplementaryDetails"])
        self.assertIn(
            "Lecture.pdf: Scanned diagrams were not analyzed.",
            guide["limitations"],
        )
        self.assertEqual(guide["noteMode"], "examination")

    def test_mcq_generation_has_valid_answer_indexes(self) -> None:
        generated = build_questions(
            SOURCE,
            title="Human Anatomy",
            difficulty="Intermediate",
            question_type="MCQ",
            count=3,
        )

        self.assertEqual(len(generated["questions"]), 3)
        for question in generated["questions"]:
            self.assertEqual(len(question["options"]), 4)
            self.assertIn(question["answer"], range(4))
            self.assertTrue(question["explanation"])

    def test_theory_generation_has_model_answer(self) -> None:
        generated = build_questions(
            SOURCE,
            title="Human Anatomy",
            difficulty="Beginner",
            question_type="Theory",
            count=2,
        )

        for question in generated["questions"]:
            self.assertEqual(question["options"], [])
            self.assertTrue(question["modelAnswer"])

    def test_questions_keep_citations_from_the_source_section(self) -> None:
        generated = build_questions(
            SOURCE,
            title="Human Anatomy",
            difficulty="Beginner",
            question_type="Theory",
            count=1,
            source_sections=[{
                "content": "The heart pumps blood through the circulatory system.",
                "sourceRefs": [{
                    "sourceId": "lecture-page-2",
                    "location": "Page 2",
                }],
            }],
        )

        self.assertEqual(
            generated["questions"][0]["sourceRefs"],
            [{"sourceId": "lecture-page-2", "location": "Page 2"}],
        )

    def test_answer_evaluation_reports_coverage(self) -> None:
        result = evaluate_answer(
            "The heart pumps blood.",
            "The heart pumps blood through arteries.",
        )

        self.assertGreater(result["score"], 0)
        self.assertIn("heart", result["matched"])

    def test_rejects_empty_source(self) -> None:
        with self.assertRaises(ValueError):
            build_study_guide("", title="Empty", difficulty="Beginner")


if __name__ == "__main__":
    unittest.main()
