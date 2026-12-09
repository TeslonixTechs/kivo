"""Source-grounded educational generation helpers."""

from __future__ import annotations

import re
from collections import Counter


STOP_WORDS = {
    "about", "after", "again", "also", "among", "because", "before", "being",
    "between", "both", "could", "during", "from", "have", "however", "into",
    "its", "only", "other", "should", "some", "such", "than", "that", "their",
    "then", "there", "these", "they", "this", "through", "under", "using",
    "when", "where", "which", "while", "with", "within", "would",
}


def split_sentences(source: str) -> list[str]:
    text = re.sub(r"\s+", " ", source).strip()
    if not text:
        return []
    sentences = re.split(r"(?<=[.!?])\s+", text)
    return [
        sentence.strip()
        for sentence in sentences
        if len(sentence.strip()) >= 20
    ]


def split_sections(source: str) -> list[str]:
    normalized = source.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not normalized:
        return []
    paragraphs = [
        re.sub(r"\s+", " ", part).strip()
        for part in re.split(r"\n\s*\n", normalized)
        if part.strip()
    ]
    if len(paragraphs) > 1:
        return paragraphs

    sentences = split_sentences(normalized)
    return [
        " ".join(sentences[start:start + 3])
        for start in range(0, len(sentences), 3)
    ]


def heading_for(source: str, index: int) -> str:
    words = re.findall(r"[A-Za-z][A-Za-z'-]{3,}", source)
    ranked = Counter(
        word.lower()
        for word in words
        if word.lower() not in STOP_WORDS
    )
    if ranked:
        candidates = [word for word, _ in ranked.most_common(12)]
        if index < len(candidates):
            return candidates[index].title()
    return f"Study Topic {index + 1}"


def extract_key_terms(source: str, limit: int = 4) -> list[dict[str, str]]:
    sentences = split_sentences(source)
    candidates = []
    for word in re.findall(r"\b[A-Z][A-Za-z'-]{3,}\b", source):
        if word.lower() not in STOP_WORDS:
            candidates.append(word)
    if not candidates:
        candidates = [
            word.title()
            for word in re.findall(r"\b[A-Za-z][A-Za-z'-]{5,}\b", source)
            if word.lower() not in STOP_WORDS
        ]

    terms: list[dict[str, str]] = []
    for term in dict.fromkeys(candidates):
        sentence = next(
            (
                item
                for item in sentences
                if re.search(rf"\b{re.escape(term)}\b", item, re.IGNORECASE)
            ),
            "",
        )
        if not sentence:
            continue
        terms.append({"term": term, "meaning": sentence[:180].rstrip(" .") + "."})
        if len(terms) >= limit:
            break
    return terms


def _source_segments(source: str, source_documents: list[dict] | None) -> list[dict]:
    segments = []
    for document in source_documents or []:
        for segment in document.get("segments", []):
            text = str(segment.get("text") or "").strip()
            if not text:
                continue
            segments.append({
                "sourceId": str(segment.get("sourceId") or document.get("id") or "S1"),
                "documentId": str(document.get("id") or document.get("name") or "S1"),
                "name": str(document.get("name") or "Uploaded material"),
                "role": str(document.get("role") or "other"),
                "location": str(segment.get("location") or "Document"),
                "text": text,
            })

    if segments:
        return segments
    return [
        {
            "sourceId": "S1",
            "documentId": "S1",
            "name": "Uploaded material",
            "role": "lecture",
            "location": location,
            "text": paragraph,
        }
        for index, paragraph in enumerate(split_sections(source))
        for location in [f"Document, section {index + 1}"]
    ]


def build_study_guide(
    source: str,
    *,
    title: str,
    difficulty: str,
    source_documents: list[dict] | None = None,
    academic: dict | None = None,
    mode: str = "comprehensive",
) -> dict:
    source = source.strip()
    segments = _source_segments(source, source_documents)
    if not segments:
        raise ValueError("No material text was provided")

    guide_sections = []
    for segment in segments:
        sentences = split_sentences(segment["text"])
        chunks = [
            " ".join(sentences[start:start + 4])
            for start in range(0, len(sentences), 4)
        ] or [segment["text"]]
        for chunk_index, chunk in enumerate(chunks):
            citation = [{
                "sourceId": segment["sourceId"],
                "location": segment["location"],
            }]
            guide_sections.append({
                "heading": heading_for(chunk, chunk_index),
                "content": chunk,
                "points": split_sentences(chunk),
                "keyTerms": extract_key_terms(chunk),
                "sourceRefs": citation,
                "_role": segment["role"],
            })

    if not guide_sections:
        raise ValueError("The uploaded material did not contain usable text")

    overview = " ".join(split_sentences(" ".join(
        section["content"] for section in guide_sections
    ))[:3])
    if not overview:
        overview = guide_sections[0]["content"][:500]

    references_by_id: dict[str, dict] = {}
    for segment in segments:
        reference = references_by_id.setdefault(segment["documentId"], {
            "sourceId": segment["documentId"],
            "name": segment["name"],
            "role": segment["role"],
            "locations": [],
        })
        if segment["location"] not in reference["locations"]:
            reference["locations"].append(segment["location"])

    lecture_scope = list(dict.fromkeys(
        section["heading"]
        for section in guide_sections
        if section["_role"] == "lecture"
    ))
    supplementary_details = list(dict.fromkeys(
        section["heading"]
        for section in guide_sections
        if section["_role"] in {"textbook", "reference"}
    ))
    visible_sections = [
        {key: value for key, value in section.items() if key != "_role"}
        for section in guide_sections
    ]
    limitations = [
        "The local Kivo engine organizes extracted source text; it does not generate new explanations or independently fact-check claims.",
        "Automatic contradiction detection is not available; compare conflicting sources manually.",
        "The selected note mode is recorded but does not yet change the local engine's extraction behavior.",
    ]
    for document in source_documents or []:
        for limitation in document.get("limitations", []):
            limitations.append(f"{document.get('name') or 'Source'}: {limitation}")

    return {
        "title": f"{title}: Study Guide",
        "introduction": overview,
        "overview": overview,
        "difficulty": difficulty,
        "noteMode": mode,
        "academic": academic or {},
        "learningObjectives": [],
        "sections": visible_sections,
        "classificationTables": [],
        "clinicalCorrelations": [],
        "mustUnderstand": [],
        "examinationFocus": {"items": [], "commonTraps": []},
        "markers": [],
        "revisionSummary": [],
        "reconciliation": {
            "lectureScope": lecture_scope,
            "supplementaryDetails": supplementary_details,
            "disagreements": [],
        },
        "references": list(references_by_id.values()),
        "limitations": list(dict.fromkeys(limitations)),
        "terms": [
            term
            for term in extract_key_terms(source or " ".join(
                segment["text"] for segment in segments
            ), limit=12)
        ],
    }


def build_questions(
    source: str,
    *,
    title: str,
    difficulty: str,
    question_type: str,
    count: int,
    source_sections: list[dict] | None = None,
) -> dict:
    source = source.strip()
    if not source:
        raise ValueError("No material text was provided")

    count = min(max(count, 1), 50)
    question_material = []
    for section in source_sections or []:
        citations = [
            {
                "sourceId": str(reference.get("sourceId") or ""),
                "location": str(reference.get("location") or ""),
            }
            for reference in section.get("sourceRefs", [])
            if reference.get("sourceId")
        ]
        question_material.extend(
            (sentence, citations)
            for sentence in split_sentences(str(section.get("content") or ""))
        )
    if not question_material:
        question_material = [
            (sentence, [])
            for sentence in split_sentences(source)
        ]
    if not question_material:
        raise ValueError("The uploaded material did not contain usable sentences")

    questions = []
    for index in range(count):
        answer, source_refs = question_material[index % len(question_material)]
        answer = answer.strip()
        topic = heading_for(answer, index)

        if question_type.upper() == "THEORY":
            questions.append({
                "prompt": f"Explain {topic.lower()} according to the uploaded material.",
                "options": [],
                "answer": 0,
                "topic": topic,
                "modelAnswer": answer,
                "explanation": answer,
                "sourceRefs": source_refs,
            })
            continue

        other_answers = [
            item[0]
            for item in question_material
            if item[0] != answer
        ]
        options = [answer]
        for candidate in other_answers:
            short_candidate = candidate[:220].rstrip(" .") + "."
            if short_candidate not in options:
                options.append(short_candidate)
            if len(options) == 4:
                break
        while len(options) < 4:
            options.append("The source does not support this statement.")
        options = options[:4]
        answer_index = index % 4
        if answer_index != 0:
            options[0], options[answer_index] = options[answer_index], options[0]
        questions.append({
            "prompt": f"Which statement correctly describes {topic.lower()} in \"{title}\"?",
            "options": options,
            "answer": answer_index,
            "topic": topic,
            "explanation": answer,
            "sourceRefs": source_refs,
        })
    return {"questions": questions}


def evaluate_answer(answer: str, model_answer: str) -> dict:
    answer_words = [
        word.lower()
        for word in re.findall(r"[A-Za-z][A-Za-z'-]{2,}", answer)
        if word.lower() not in STOP_WORDS
    ]
    expected_words = [
        word.lower()
        for word in re.findall(r"[A-Za-z][A-Za-z'-]{2,}", model_answer)
        if word.lower() not in STOP_WORDS
    ]
    if not expected_words:
        return {"score": 0.0, "matched": [], "missing": []}
    expected_set = set(expected_words)
    answer_set = set(answer_words)
    matched = sorted(expected_set & answer_set)
    missing = sorted(expected_set - answer_set)
    coverage = len(matched) / len(expected_set)
    precision = len(matched) / len(answer_set) if answer_set else 0.0
    score = max(0.0, min(1.0, 0.7 * coverage + 0.3 * precision))
    return {"score": round(score, 4), "matched": matched, "missing": missing}
