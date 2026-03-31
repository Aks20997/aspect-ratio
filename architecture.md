# AdaptRatio: Architecture Overview

This document provides a high-level overview of the **AI-Powered PSD Aspect Ratio Adapter** architecture. It describes how elements are extracted, visually classified, anchoring constraints determined, layout plans generated, and outputs composite rendered.

---

## Processing Flow Diagram

The diagram below visualizes the lifecycle of a single adaptation request from PSD upload to final image exports:

```mermaid
graph TD
    A[User PSD File] -->|Upload| B[Upload API Route]
    B -->|Save Raw Buffer| C[(/tmp/uploads/)]
    B -->|Parse Metadata| D[@webtoon/psd Parser]
    
    D -->|Extract Visible Layers| E[Layer Extractor]
    E -->|Convert raw RGBA to PNG| F[(/tmp/layers/)]
    
    F -->|Visual Vision Tags| G[AI Classifier]
    D -->|Spatial Positions| H[AI Structural Analyzer]
    
    G & H -->|Generate Rules & Anchors| I[Layout Planner]
    I -->|Heuristic or LLM math| J[Layout Plan JSON]
    
    J -->|Compositing| K[Sharp Renderer]
    bg[Background Asset] -->|Resize & Gaussian Blur| L[Expanded Background]
    L -->|Base Layer| K
    
    K -->|Composite Foregrounds| M[(/tmp/outputs/)]
    M -->|File Stream| N[User Gallery & Downloads]
```

---

## Component Directories

The project's codebase is structured into self-contained modules:

| Folder / File Path | Purpose | Primary Controls |
| :--- | :--- | :--- |
| [architecture.md](file:///c:/Users/MSI/Desktop/Ankit/aspect-ratio/architecture.md) | High-level system overview. | This file. |
| `doc/` | Sub-system deep-dive documentation. | Contains pipeline, renderer, and AI docs. |
| `app/api/` | Next.js API Routes (Backend Endpoints). | Upload, stream generation, and downloads. |
| `lib/psd/` | PSD decoding and parsing engine. | Reads PSD files and extracts layers. |
| `lib/ai/` | LLM registry, provider SDK wrappers, and prompts. | Custom API credentials, model selectors, fallback rules. |
| `lib/engine/` | Layout scaling algebra and Sharp rendering canvas. | Alignment coordinates, padding, background blurs, compositing. |
| `lib/pipeline/` | Pipeline Orchestrator. | Sequential logic coordinating parser $\rightarrow$ visual output. |
| `components/` | React dashboard UI widgets. | Uploader, tracker log, settings form. |
| `tmp/` | Ignored storage directories for active sessions. | Temporary PSD files, layers, and rendered PNG files. |

---

## Detailed System Documentation

For deep-dives into specific sub-systems, refer to:
1. [doc/api_and_pipeline.md](file:///c:/Users/MSI/Desktop/Ankit/aspect-ratio/doc/api_and_pipeline.md): Next.js endpoints, SSE log streaming, and localStorage API credential routing.
2. [doc/layout_and_renderer.md](file:///c:/Users/MSI/Desktop/Ankit/aspect-ratio/doc/layout_and_renderer.md): Geometric positioning math, content vertical stacking, background blurs, and compositing layer orders.
3. [doc/ai_and_registry.md](file:///c:/Users/MSI/Desktop/Ankit/aspect-ratio/doc/ai_and_registry.md): LLM provider registry, vision prompting schemas, custom model overrides, and deterministic regex heuristics.


<!-- Simulated update: docs: update design layout flow diagram in architecture -->


<!-- Simulated update: docs: update design layout flow diagram in architecture -->
