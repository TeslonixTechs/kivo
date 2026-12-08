"""FastAPI entry point for the standalone Kivo educational engine."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field
import torch

from kivo_ai.model import TinyGPT
from kivo_ai.tokenizer import BytePairTokenizer, CharacterTokenizer

from kivo_ai.educational import build_questions, build_study_guide, evaluate_answer


app = FastAPI(
    title="Kivo AI Educational Engine",
    version="0.1.0",
    description="Source-aware extractive study guides and question generation for Kivo.",
)


class StudyGuideRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    title: str = "Study kit"
    difficulty: str = "Intermediate"
    source: str = ""
    source_documents: list[dict] = Field(default_factory=list, alias="sourceDocuments")
    academic: dict = Field(default_factory=dict)
    mode: str = "comprehensive"


class QuestionRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    count: int = Field(default=10, ge=1, le=50)
    title: str = "Study kit"
    difficulty: str = "Intermediate"
    type: str = "MCQ"
    source: str = ""
    source_sections: list[dict] = Field(default_factory=list, alias="sourceSections")
    source_documents: list[dict] = Field(default_factory=list, alias="sourceDocuments")


class AnswerRequest(BaseModel):
    answer: str
    model_answer: str = Field(alias="modelAnswer")


class ModelGenerateRequest(BaseModel):
    prompt: str
    tokens: int = Field(default=80, ge=1, le=300)
    temperature: float = Field(default=0.8, gt=0)
    top_k: int | None = Field(default=8, ge=1)


@app.get("/v1/health")
def health() -> dict:
    checkpoint = Path(__file__).resolve().parents[1] / "checkpoints" / "kivo-0.pt"
    return {
        "ok": True,
        "engine": "kivo-educational",
        "model_checkpoint_available": checkpoint.is_file(),
        "instruction_checkpoint_available": (
            (checkpoint.parent / "kivo-instruct.pt").is_file()
        ),
    }


@app.post("/v1/study-guide")
def study_guide(request: StudyGuideRequest) -> dict:
    try:
        guide = build_study_guide(
            request.source,
            title=request.title,
            difficulty=request.difficulty,
            source_documents=request.source_documents,
            academic=request.academic,
            mode=request.mode,
        )
        return {"provider": "kivo", "guide": guide}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/v1/analyze")
def analyze(request: StudyGuideRequest) -> dict:
    return study_guide(request)


@app.post("/v1/questions")
def questions(request: QuestionRequest) -> dict:
    try:
        return build_questions(
            request.source,
            title=request.title,
            difficulty=request.difficulty,
            question_type=request.type,
            count=request.count,
            source_sections=request.source_sections,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/v1/evaluate-answer")
def evaluate(request: AnswerRequest) -> dict:
    return evaluate_answer(request.answer, request.model_answer)


@app.post("/v1/model-generate")
def model_generate(request: ModelGenerateRequest) -> dict:
    checkpoint_path = (
        Path(__file__).resolve().parents[1]
        / "checkpoints"
        / "kivo-instruct.pt"
    )
    if not checkpoint_path.is_file():
        raise HTTPException(
            status_code=503,
            detail="No instruction-tuned checkpoint is available.",
        )
    try:
        checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
        tokenizer_type = checkpoint.get("tokenizer_type", "character")
        if tokenizer_type == "bpe":
            merge_ranks = {
                (left, right): rank
                for left, right, rank in checkpoint.get("merge_ranks", [])
            }
            tokenizer = BytePairTokenizer(checkpoint["vocabulary"], merge_ranks)
        else:
            tokenizer = CharacterTokenizer(checkpoint["vocabulary"])
        model = TinyGPT(**checkpoint["model_config"])
        model.load_state_dict(checkpoint["model_state"])
        model.eval()
        prompt_ids = tokenizer.encode(request.prompt, add_bos=True)
        generated = model.generate(
            torch.tensor([prompt_ids], dtype=torch.long),
            request.tokens,
            temperature=request.temperature,
            top_k=request.top_k,
        )
        text = tokenizer.decode(generated[0].tolist())
        return {
            "provider": "kivo-model",
            "text": text,
            "checkpoint": checkpoint_path.name,
            "training_type": checkpoint.get("training_type"),
        }
    except (OSError, RuntimeError, ValueError, KeyError) as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not run the instruction checkpoint: {error}",
        ) from error
