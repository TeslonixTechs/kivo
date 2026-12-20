# Kivo AI learning prototype

This is the Python educational service used by Kivo's Node/Express API for
study-guide and question requests. It uses a locally hosted Ollama instruction
model to generate explanations and practice questions. The experimental GPT
checkpoint remains separate because it is not capable enough for educational
use.

## What is included

- `kivo_ai/tokenizer.py`: a readable character tokenizer and an educational
  byte-pair (subword) tokenizer with unknown, BOS, and EOS IDs.
- `kivo_ai/model.py`: a decoder-only Transformer with token/position embeddings,
  causal multi-head self-attention, feed-forward blocks, and next-token loss.
- `kivo_ai/train.py`: a seeded training loop with AdamW, train/validation loss,
  automatic CUDA selection, checkpoint saving, and text sampling.
- `data/tiny_education.txt`: original, CC0 demonstration text; no external
  dataset download is required.
- `tests/`: tokenizer, forward/backpropagation, and generation checks.

The tokenizer is intentionally character-level rather than a production
Hugging Face subword tokenizer: that makes each text-to-number mapping visible
while learning the fundamentals.

## Setup (Windows PowerShell)

```powershell
cd ai_engine
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Install Ollama for Windows, start it, and download the default model:

```powershell
ollama pull qwen2.5:3b-instruct
Copy-Item .env.example .env
```

`OLLAMA_MODEL` and related settings can be changed in `ai_engine\.env`. The
model runs locally; source material is not sent to an external model provider.
The default 3B model is intended for machines with limited memory. Close other
memory-heavy apps if generation runs out of memory.

Use a Python release supported by the installed PyTorch build if you are not
using Python 3.14. CUDA is optional; the scripts select it when PyTorch reports
that it is available. To check:

```powershell
python -c "import torch; print(torch.__version__); print(torch.cuda.is_available())"
```

## Train Kivo-0 (experimental)

From `ai_engine`:

```powershell
python -m kivo_ai.train train --steps 500
```

The small default model trains on CPU too, though it may take a little while.
Reduce the work for a quick smoke test:

```powershell
python -m kivo_ai.train train --steps 2 --eval-interval 1 --block-size 32 --cpu
```

Train the same prototype with subword tokenization instead:

```powershell
python -m kivo_ai.train train --steps 2 --eval-interval 1 --block-size 32 --vocab-size 300 --tokenizer bpe --cpu --output checkpoints\kivo-0-bpe.pt
```

The subword checkpoint can be sampled with the normal command:

```powershell
python -m kivo_ai.train sample --checkpoint checkpoints\kivo-0-bpe.pt --prompt "AI" --tokens 200 --cpu
```

The checkpoint is saved to `checkpoints/kivo-0.pt`, which is ignored by Git.
Generate more text from it:

```powershell
python -m kivo_ai.train sample --prompt "AI" --tokens 200
```

Run the focused tests:

```powershell
python -m unittest discover -s tests -v
```

## Run the educational API

Start the standalone API:

```powershell
python -m uvicorn kivo_ai.api:app --host 127.0.0.1 --port 8000 --reload
```

Health check:

```powershell
curl http://127.0.0.1:8000/v1/health
```

The API provides locally generated source-aware study guides, MCQ/theory
questions, and answer evaluation. Study guides preserve and validate provided
source IDs, locations, and source roles. Generated explanations are not
independently fact-checked; automatic contradiction detection, OCR, and diagram
understanding are not implemented. The experimental GPT checkpoint is not
used for study content; it is not yet a capable or evaluated instruction model.

Generated guides and questions include a `qualityReport` with citation
coverage, uncited items, and citations removed because they did not match
uploaded source locations. Citation coverage measures whether references are
present and valid; it is not a measure of factual accuracy.

The API health check reports the Ollama model state. Generation returns an
explicit service error when Ollama or the configured model is unavailable; it
does not silently fall back to extractive output or Gemini.

To select it from the Kivo Node backend, use:

```dotenv
AI_PROVIDER=kivo
KIVO_AI_URL=http://127.0.0.1:8000
```

To use Kivo instead of the default Gemini provider, set `AI_PROVIDER=kivo` in
`backend/.env` and run `npm run dev:kivo` from the repository root. This starts
the frontend, Node API, and Python service together after installing the Python
dependencies and pulling the configured Ollama model.

## Instruction fine-tuning

The project includes a validated JSONL instruction dataset and a fine-tuning
stage that starts from a saved base checkpoint:

```powershell
python -m kivo_ai.fine_tune `
  --base checkpoints\kivo-0.pt `
  --data data\instructions.jsonl `
  --output checkpoints\kivo-instruct.pt `
  --steps 100 `
  --batch-size 4 `
  --cpu
```

The trainer reports training loss, validation loss, and validation perplexity
for each evaluation interval. The JSONL format is:

```json
{"instruction":"Define a weight.","context":"Neural networks","response":"A weight controls how strongly a signal affects another signal.","source":"project-authored"}
```

`source` should identify the author or dataset license; it is metadata and is
not used as an automatic license waiver. Review and license any replacement
instruction data before training.

## Learning map

1. **AI / ML / deep learning:** AI is the broad goal; machine learning learns
   patterns from examples; deep learning uses multi-layer neural networks.
2. **Parameters and training:** weights and biases are trainable parameters.
   The trainer computes cross-entropy, backpropagates gradients, and updates
   parameters with gradient descent via AdamW.
3. **Tokenization:** inspect the vocabulary and IDs created from the local text.
4. **Transformer:** trace token/position embeddings through causal attention and
   feed-forward layers in `model.py`.
5. **Training:** train from random initialization on the included original text.

This is a mechanics demo, not a capable language model or educational assistant.
The tiny corpus will cause overfitting and incoherent output. Larger legally
reviewed datasets, evaluation, instruction tuning, document understanding, and
student-answer assessment are future research stages, not implemented features.
Ollama provides generation while the team develops and evaluates its own
instruction-tuned Kivo model.
