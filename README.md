<div align="center">

<img src="apps/frontend/public/favicon.svg" alt="VitaFlow Logo" width="72" height="72" />

# VitaFlow

### Smart Healthcare Appointment, AI Triage, Telehealth & Pharmacy Platform

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.3.5-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.11-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![LangGraph](https://img.shields.io/badge/LangGraph-Agentic_AI-1C3C3C?style=flat-square)](https://www.langchain.com/langgraph)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io/)
[![Kafka](https://img.shields.io/badge/Apache_Kafka-3.7_KRaft-231F20?style=flat-square&logo=apachekafka&logoColor=white)](https://kafka.apache.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

VitaFlow is a full-stack clinical operations and telehealth platform combining a **modular-monolith Spring Boot API**, **specialized FastAPI + LangGraph AI microservices**, and a **React 19 + TypeScript SPA**. It unifies AI-assisted symptom triage, concurrency-safe appointment booking, live waiting queues, peer-to-peer WebRTC video consultations, automated clinical summaries, signed PDF e-prescriptions, medical records management, and an integrated pharmacy.

[Architecture](#architecture) · [Core Features](#core-features) · [Engineering & Resilience](#engineering--resilience) · [Database Design](#database-design) · [Tech Stack](#tech-stack) · [API Reference](#api-reference) · [Quick Start](#quick-start) · [Testing & QA](#testing--quality-assurance)

</div>

> **Medical Disclaimer:** VitaFlow is a portfolio project. All AI triage classifications, queue recommendations, and consultation summaries are **advisory only**; licensed clinicians retain full authority over all medical decisions.

### At a Glance

| Applications | Backend Scale | Frontend Scale | Data & Messaging | AI Workflows |
| :---: | :---: | :---: | :---: | :---: |
| **4** collaborating apps (`frontend`, `backend`, `ai-service`, `chatbot`) | **245** Java 21 files · **8** packages · **26** REST controllers | **101** TS/TSX modules · **57** CSS Modules | **30** JPA entities · **36** Flyway scripts (`V1`–`V33`) · Redis 7 · Kafka 3.7 | **5-node** clinical summarizer · **10-node** RAG chatbot |

---

## Architecture

VitaFlow avoids premature microservices overhead on core transactional data while isolating stateless AI/LLM workloads in Python. The **Spring Boot backend** owns every ACID invariant (bookings, queue claims, prescriptions, payments, stock, and audit logs), while **FastAPI + LangGraph** handles triage, transcript condensation, history briefs, queue prioritization, and conversational assistants.

### 1. System & Deployment Topology

```mermaid
flowchart LR
    subgraph Client["Client Tier"]
        U["Browser SPA<br/>React 19 + TypeScript + Vite 8<br/>:5173"]
    end

    subgraph Edge["Application Tier"]
        B["Spring Boot 3.3.5 API<br/>Modular Monolith (Java 21)<br/>:8080"]
        AI["FastAPI AI Service<br/>Triage · Summaries · Queue · Live Chat<br/>:8001"]
        RAG["Standalone RAG Chatbot<br/>10-Node LangGraph + Hybrid Search<br/>:8000 (optional)"]
    end

    subgraph Data["Data & Event Tier"]
        PG[("PostgreSQL 16<br/>Flyway V1-V33<br/>:5432")]
        R[("Redis 7<br/>Slot Holds · WebRTC Signals<br/>:6379")]
        K["Apache Kafka 3.7 (KRaft)<br/>Outbox Event Bus<br/>:9092"]
        S3[("MinIO / Silo S3<br/>Receipt PDFs (optional)<br/>:9000")]
    end

    subgraph Ext["External Providers (Optional with Fallbacks)"]
        PAY["Razorpay Gateway"]
        MSG["Gmail SMTP · Meta WhatsApp"]
        CLD["Cloudinary Vault"]
        LLM["Gemini / OpenRouter LLMs"]
    end

    U -->|"REST / JWT / WebRTC Signaling"| B
    U -->|"SSE Chat (/ai/chatbot/*)"| AI
    U -.->|"Optional SSE (/api/chatbot/*)"| RAG
    U <-.->|"P2P Media (STUN/TURN)"| U

    B -->|"REST (with safety floor)"| AI
    AI -->|"Live DB Reads"| B

    B -->|"JPA / FOR UPDATE"| PG
    B -->|"Lettuce + Lua Scripts"| R
    B -.->|"Transactional Outbox"| K
    B -.->|"S3 Object Storage"| S3

    B -.-> PAY
    B -.-> MSG
    B -.-> CLD
    AI -.-> LLM
    RAG -.-> LLM
```

#### Reading the Diagram
- **Control Plane vs. Media Plane:** All REST calls, JWT auth, and WebRTC signaling messages flow through Spring Boot (`:8080`), while live video, audio, and screen-share media flow **peer-to-peer** between browsers over `RTCPeerConnection` (STUN + optional TURN).
- **Solid vs. Dashed Edges:** Solid lines represent the core request path. Dashed lines represent optional integrations or asynchronous paths that degrade cleanly when unconfigured (see [Engineering & Resilience](#engineering--resilience)).
- **Why Separate Python AI Services:** LangGraph orchestration, Pydantic validation, BM25/dense retrieval, and LLM SDKs live naturally in Python without bloating the JVM backend — and if `ai-service` is down, the backend falls back to deterministic rules and templates instead of failing clinical workflows.
- **Event Decoupling via Kafka:** Payment confirmations and receipt dispatches persist an `OutboxEvent` in the same PostgreSQL transaction before publishing through Apache Kafka KRaft (`:9092`), or directly in-process when Kafka is disabled.

#### Environment Routing Matrix

| Environment | Frontend Origin | `/api/*` Target | `/ai/*` Target | Chatbot Target |
| :--- | :--- | :--- | :--- | :--- |
| **Production (Vercel + Render)** | Vercel Edge URL | Render Backend (`/api/:path*` via `vercel.json`) | Render AI Service (`/:path*` via `vercel.json`) | `/ai/chatbot` (overridable via `VITE_CHATBOT_API_URL`) |
| **Local Vite Dev (`vite.config.ts`)** | `http://localhost:5173` | `http://127.0.0.1:8080` | `http://127.0.0.1:8001` (strips `/ai` prefix) | `http://127.0.0.1:8001/chatbot` or `:8000` |
| **Docker Compose (`--profile full`)** | `http://localhost:5173` | `http://backend:8080` | `http://ai-service:8001` | `http://ai-service:8001/chatbot` |
| **Automated Tests** | `jsdom` / Playwright | H2 PostgreSQL-mode (`healthcare_test`) | `MockRestServiceServer` / fallback | `TestClient` + SQLite |

---

### 2. Modular-Monolith Backend Architecture (`apps/backend`)

All 245 Java 21 source files follow a strict layered architecture organized into vertical domain modules rather than giant horizontal packages:

```mermaid
flowchart TB
    REQ["HTTP Request + Bearer JWT"] --> SEC["Security Filter Chain<br/>JwtAuthenticationFilter · @PreAuthorize · Rate Limit"]
    SEC --> CTRL["REST Controllers (26)<br/>DTO Validation · OpenAPI"]

    subgraph Domains["Vertical Domain Modules (8 Packages)"]
        AUTH["auth<br/>JWT · Refresh Rotation · OTP"]
        USER["user<br/>Profiles · GDPR/HIPAA"]
        CLINIC["clinic<br/>Doctors · Windows · Queue<br/>WebRTC · Triage · Rx · Vault"]
        PHARM["pharmacy<br/>Catalog · Cart · Orders · Tax PDF"]
        PAY["payment<br/>Razorpay · Refunds · Outbox"]
        NOTIF["notification<br/>In-App Feed · Email · WhatsApp"]
    end

    CTRL --> Domains
    Domains --> SHARED["config & common<br/>Security · OpenAPI · Kafka · Errors · ApiResponse"]
    Domains --> DB[("PostgreSQL 16<br/>Repositories + Pessimistic Locks")]
    Domains --> CACHE[("Redis 7<br/>Soft Holds · Signals · Rate Limits")]
    PAY --> OUTBOX["OutboxPublisherService<br/>Kafka / Direct Async Fallback"]
```

| Package | Responsibility |
| :--- | :--- |
| **`auth`** | Registration, login, 15-min HS256 JWTs, 7-day SHA-256 rotating refresh tokens, 3 password-reset flows (link, 6-digit OTP, instant), and rate limiting (`HTTP 429`). |
| **`user`** | Patient health profiles, emergency contacts, and GDPR/HIPAA data export + soft-delete (`ComplianceController`). |
| **`clinic`** | Hospitals, doctor schedules/leaves, 1-hour `appointment_windows`, live waiting queue, early invitations, WebRTC signaling, AI triage safety floor, medical records vault, and signed PDF e-prescriptions. |
| **`pharmacy`** | Medicine catalog, one-click prescription-to-cart, atomic stock deduction, fulfillment tracking, and GST tax invoice PDFs. |
| **`payment`** | Razorpay order creation, constant-time HMAC-SHA256 verification, replay protection, 4-tier refund computation, consultation receipt PDFs, and transactional outbox. |
| **`notification`** | Persistent in-app notifications, Gmail SMTP email (`JavaMailSender`), HTTPS fallback, and Meta WhatsApp Cloud API delivery. |
| **`config` / `common`** | Spring Security configuration, CORS, OpenAPI/Swagger metadata, Kafka/Redis wiring, unified `ApiResponse` wrapper, and global exception handling. |

---

### 3. Concurrency-Safe Booking & Payment Sequence

Booking a slot across concurrent users combines **three layers of protection**: a Redis soft-hold during checkout, HMAC-verified payment replay protection, and a PostgreSQL pessimistic lock (`SELECT ... FOR UPDATE`) on both the slot and its 1-hour capacity window.

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient
    participant FE as React SPA
    participant R as Redis 7
    participant API as Spring Boot API
    participant RP as Razorpay
    participant DB as PostgreSQL 16
    participant OB as Outbox / Kafka / Email

    P->>FE: Select doctor, window & slot
    FE->>API: Acquire hold on slot
    API->>R: SET NX EX (600s soft-hold)
    R-->>API: Hold granted (or 409 Conflict)

    FE->>API: POST /api/v1/payments/create-order
    API->>RP: Create order (server-side price + promo)
    RP-->>API: razorpayOrderId
    API-->>FE: Order payload

    P->>RP: Complete payment
    FE->>API: POST /api/v1/payments/verify
    API->>API: Constant-time HMAC-SHA256 & replay check
    API->>DB: Mark payment PAID

    FE->>API: POST /api/v1/appointments
    API->>DB: BEGIN + SELECT ... FOR UPDATE (slot & window)
    API->>DB: Verify capacity & insert Appointment + OutboxEvent
    API->>DB: COMMIT
    API->>R: Atomic Lua release of soft-hold
    API-->>FE: 201 Confirmed Appointment

    DB-->>OB: Poll / publish OutboxEvent
    OB->>OB: Generate OpenPDF receipt & send Email/WhatsApp
```

**Why this matters:**
- Two users clicking the same slot simultaneously cannot both pay — Redis `SET NX EX` rejects the second checkout immediately.
- Even if a hold expires mid-payment, PostgreSQL `FOR UPDATE` guarantees neither the slot nor the 1-hour `AppointmentWindow` capacity can be overbooked.
- Replaying a `razorpayPaymentId` across orders is rejected, while duplicate verify calls for the same `razorpayOrderId` stay idempotent.
- Writing `OutboxEvent` inside the booking/payment transaction prevents slow SMTP, Kafka, or WhatsApp calls from blocking checkout or dropping receipts on crash.

---

### 4. Appointment & Live Waiting Queue Lifecycle

Future visits stay isolated in `SCHEDULED` so they never clutter a doctor's active queue until 15 minutes before the window opens. Every queue transition executes under pessimistic locking and appends an immutable row to `queue_audit_events`.

```mermaid
stateDiagram-v2
    [*] --> SCHEDULED : Booking confirmed
    SCHEDULED --> CHECK_IN_OPEN : 15 min before window
    SCHEDULED --> EARLY_INVITED : Doctor sends early invite
    EARLY_INVITED --> WAITING : Patient accepts invite
    EARLY_INVITED --> SCHEDULED : Declined or expired
    CHECK_IN_OPEN --> WAITING : Patient checks in
    WAITING --> CLAIMED : Doctor claims (FOR UPDATE)
    CLAIMED --> WAITING : Doctor releases back to queue
    CLAIMED --> IN_PROGRESS : Video / in-person visit starts
    IN_PROGRESS --> COMPLETED : Visit finalized (+ Rx & AI summary)
    CLAIMED --> NO_SHOW : Patient unreachable
    SCHEDULED --> CANCELLED : Patient cancels (4-tier refund)
    CHECK_IN_OPEN --> CANCELLED : Patient cancels (4-tier refund)
    COMPLETED --> [*]
    NO_SHOW --> [*]
    CANCELLED --> [*]
```

---

### 5. WebRTC Telehealth Consultation Flow

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient Browser
    actor D as Doctor Browser
    participant API as Spring Boot API
    participant R as Redis Sorted Sets
    participant AI as FastAPI AI Service

    P->>P: Acknowledge pre-join privacy & consent gate
    D->>D: Acknowledge pre-join privacy & consent gate
    P->>API: POST /consultations/appointments/{id}/signal (PEER_READY)
    API->>R: Append signal event
    D->>API: Poll /signals (SDP_OFFER / SDP_ANSWER / ICE_CANDIDATE)
    P->>D: P2P RTCPeerConnection (Bidirectional Audio · Video · Screen Share)
    Note over P,D: Automatically falls back to animated canvas/audio<br/>if no camera or microphone is detected
    P->>API: Live CHAT & Web Speech TRANSCRIPT_CHUNK events
    D->>API: POST /consultations/appointments/{id}/end
    API->>AI: POST /summarize-consultation (transcript + clinician notes)
    AI-->>API: Structured summary (clinician overrides preserved)
    API-->>D: Saved summary & consultation COMPLETED
```

---

### 6. Clinical AI & Dual-Chatbot LangGraph Pipelines

VitaFlow intentionally separates **clinical summarization**, **live-DB assistance**, and **knowledge-grounded RAG**:

#### A. 5-Node Consultation Summarizer (`apps/ai-service/graph.py`)

When a consultation ends, `route_transcript_compression` selects the right strategy based on transcript length — skipping compression for short calls and using map-reduce for very long ones — before enforcing strict clinical guardrails:

```mermaid
flowchart LR
    S(["START"]) --> C["1. clean_and_normalize_transcript"]
    C -->|"very long"| MR["2a. map_reduce_condense_transcript"]
    C -->|"medium"| CD["2b. condense_transcript"]
    C -->|"short / empty"| SYN["3. synthesize_clinical_summary"]
    MR --> SYN
    CD --> SYN
    SYN --> G["4. verify_and_enforce_guardrails<br/>(clinician-first · no hallucinated vitals)"]
    G --> E(["END"])
```

#### B. 10-Node Agentic RAG Chatbot (`apps/chatbot/backend/app/chatbot/graph/workflow.py`)

Every query passes through prompt-injection screening and unconditional emergency detection before touching retrieval, tools, or generation:

```mermaid
flowchart LR
    S(["START"]) --> IG["1. input_guard<br/>(injection & PII screen)"]
    IG -->|"blocked"| SP["10. safety_postprocessor<br/>(badge · citations · disclaimer)"]
    IG -->|"safe"| EM["2. emergency_detector<br/>(112 / 108 / 911 priority)"]
    EM -->|"emergency"| SP
    EM -->|"non-emergency"| QU["3. query_understanding"]
    QU --> RT["4. router"]
    RT -->|"direct chat"| AG["8. answer_generator"]
    RT -->|"needs data"| RET["5. retriever<br/>(Dense + BM25 + RRF)"]
    RET --> DG["6. document_grader<br/>(CRAG relevance check)"]
    DG -->|"retry"| RET
    DG -->|"relevant"| TE["7. tool_executor<br/>(read-only RBAC tools)"]
    TE --> AG
    AG --> GV["9. grounding_verifier"]
    GV --> SP
    SP --> E(["END"])
```

- **`apps/ai-service/chatbot.py` (embedded live assistant):** Streams SSE responses backed directly by live Spring Boot APIs (doctors, hospitals, pharmacy catalog, and authenticated patient appointments).
- **`apps/chatbot` (standalone RAG service):** Runs the full 10-node LangGraph workflow above with hybrid retrieval (dense cosine + BM25 + Reciprocal Rank Fusion), CRAG grading retries, prompt-injection defense, and user-scoped memory.

---

## Core Features

| Area | Highlights |
| :--- | :--- |
| **Auth, RBAC & Recovery (`auth`)** | Strict `PATIENT`, `DOCTOR`, `PHARMACIST`, and `ADMIN` portals (`@PreAuthorize` + React `ProtectedRoute`); 15-min HS256 JWTs + 7-day SHA-256 rotating refresh tokens; **3 password-reset flows** (6-digit email OTP, single-use reset link, configurable instant reset); `HTTP 429` rate limiting and identical frontend/backend password strength enforcement. |
| **Discovery & Scheduling (`clinic`)** | Searchable directory of `APPROVED` doctors and 30,000+ seeded PMJAY hospitals (`hospitals.csv`); recurring weekly schedule templates (`doctor_schedule_templates`), 30-day forward slot generation (`is_active` toggle in `V33`), leave calendar (`V28`), and admin review with `REJECTED`/`SUSPENDED` reapply workflow. |
| **Live Queue & Windows (`clinic`)** | 1-hour `appointment_windows` (default capacity `6`) with Redis soft-holds and `FOR UPDATE` locking; automatic `CHECK_IN_OPEN` 15 min prior; atomic doctor claim/release, early consultation invitations, and immutable `queue_audit_events`. |
| **WebRTC Telehealth (`clinic`)** | P2P `RTCPeerConnection` (STUN + optional TURN) with Redis signaling, pre-join privacy consent gate, screen sharing, durable in-call chat, Web Speech API live captions, and automatic animated canvas/audio fallback when no camera/mic is available. |
| **Clinical AI & Chatbots** | Symptom triage (`/triage-assess`) wrapped by a deterministic safety floor that can only **upgrade** urgency; 5-node consultation summarizer; pre-visit patient history briefs; AI waiting-room queue advisor; dual SSE chatbot options (live-DB and 10-node hybrid RAG). |
| **E-Prescriptions & Pharmacy** | Itemized prescriptions with multi-timing meal instructions and OpenPDF output bearing a SHA-256 verification seal; immutable `SIGNED` prescriptions (`VOIDED` replacement row linked via `void_of`); public medicine catalog, one-click Rx-to-cart, atomic stock deduction, fulfillment tracking, and GST tax invoice PDFs. |
| **Payments & Refunds (`payment`)** | Razorpay order creation, promo codes, constant-time HMAC-SHA256 verification with replay protection, 4-tier cancellation refunds (`100% / 50% / 25% / 0%`), OpenPDF receipts, and transactional outbox dispatch. |
| **Records Vault, Alerts & Admin** | Medical records vault (`BLOOD_REPORT`, `MRI`, `XRAY`, `PRESCRIPTION`, `OTHER`) with modal preview and Cloudinary/local-disk storage; persistent notification drawer with audio chime, browser alerts, Gmail SMTP, and Meta WhatsApp Cloud API; admin KPI dashboard, streaming CSV exports, and GDPR/HIPAA export + soft-delete. |

---

## Engineering & Resilience

| Engineering Concern | Implementation in VitaFlow |
| :--- | :--- |
| **Zero-Credential Local Boot** | Redis, Kafka, MinIO S3, Cloudinary, Gmail SMTP, WhatsApp, Razorpay, and LLM providers (Gemini / OpenRouter) all detect missing keys and degrade cleanly to in-memory, local-disk, console-log, test-mode, or deterministic rule-based fallbacks. |
| **Concurrency & Double-Booking Prevention** | `appointment_windows` and doctor queue `claim` operations combine JPA `@Lock(PESSIMISTIC_WRITE)` (`FOR UPDATE`) with Redis Lua-scripted slot holds so concurrent requests cannot overbook a window or double-claim a patient. |
| **Token Refresh Deduplication** | `apps/frontend/src/services/api.ts` shares a single in-flight `refreshPromise` for silent `401` refreshes, preventing parallel requests from triggering competing refresh-token rotations. |
| **Booking Draft Persistence** | `services/bookingDraft.ts` persists in-progress booking state per user in `localStorage` for 24 hours while explicitly stripping payment secrets. |
| **Transactional Outbox** | Payment confirmations and receipt dispatches write `OutboxEvent` rows inside the same DB transaction (`OutboxEventService` / `OutboxPublisherService`), decoupling Kafka, SMTP, and MinIO S3 delivery from checkout latency. |
| **Clinical AI Guardrails** | `TriageService` enforces a deterministic keyword/vital safety floor so an LLM cannot downgrade emergencies; `ConsultationService` + `graph.py` enforce clinician-first precedence and reject hallucinated vitals. |
| **Additive Schema Evolution** | All 30 JPA entities evolve strictly through 36 additive, idempotent Flyway PostgreSQL scripts (`V1__baseline.sql` through `V33__doctor_slot_active_flag.sql`). |

---

## Database Design

Core clinical and authentication tables link via scalar `UUID` foreign keys to keep module boundaries explicit, while pharmacy commerce entities use JPA `@ManyToOne` / `@OneToMany` associations across **30 entities** (`V1`–`V33`).

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "owns"
    users ||--o{ password_reset_tokens : "requests"
    users ||--o| doctors : "clinician_profile"
    users ||--o{ user_notifications : "receives"
    users ||--o{ triage_assessments : "submits"
    users ||--o{ triage_attachments : "uploads"
    users ||--o| pharmacy_carts : "owns"
    users ||--o{ pharmacy_commerce_orders : "places"

    hospitals ||--o{ doctors : "affiliates"
    doctors ||--o{ doctor_schedule_templates : "defines"
    doctors ||--o{ doctor_leaves : "schedules"
    doctors ||--o{ doctor_slots : "generates"
    doctors ||--o{ appointment_windows : "opens"

    doctor_slots ||--o{ appointments : "books"
    appointment_windows ||--o{ appointments : "groups"
    triage_assessments ||--o{ appointments : "informs"
    appointments ||--o| consultation_sessions : "hosts"
    appointments ||--o{ prescriptions : "issues"
    appointments ||--o{ queue_audit_events : "logs"
    appointments ||--o{ early_consultation_invitations : "triggers"

    payment_orders ||--o{ outbox_events : "emits"
    pharmacy_carts ||--o{ pharmacy_cart_items : "contains"
    pharmacy_commerce_orders ||--o{ pharmacy_commerce_order_items : "contains"
    medicine_catalog ||--o{ pharmacy_cart_items : "referenced_by"
```

---

## Tech Stack

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 6, Vite 8, React Router 7, CSS Modules, Motion 15, Framer Motion 14, GSAP 3.15, Lucide React, `oxlint` |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Security 6, JJWT 0.12.6, Spring Data JPA, Flyway, OpenPDF 2.0.3, Razorpay Java SDK 1.4.8, Spring Kafka, Spring Mail, Cloudinary HTTP44, Apache Commons CSV 1.11, Springdoc OpenAPI 2.6.0, Lombok 1.18.36 |
| **AI & Chatbot** | Python 3.11, FastAPI, Uvicorn, Pydantic v2, LangChain, LangGraph, `langchain-google-genai`, `langchain-openai` (OpenRouter), `httpx` |
| **Data & Messaging** | PostgreSQL 16, Redis 7 (Lettuce + Lua), Apache Kafka 3.7 (KRaft), H2 (in-memory PostgreSQL mode for tests), MinIO S3 (optional) |
| **Testing & QA** | JUnit 5, Spring Security Test, JaCoCo, PITest, Vitest 5, React Testing Library, Playwright, Stryker Mutator, `mutmut`, Apache JMeter |
| **Infrastructure & CI** | Docker & Docker Compose, GitHub Actions (`.github/workflows/ci.yml`), Vercel, Render |

---

## Repository Structure

```text
VitaFlow/
├── .github/workflows/ci.yml   # CI: Backend (JDK 21 + Maven), Frontend (Vite + TS), AI Service (Python 3.11)
├── apps/
│   ├── backend/               # Spring Boot REST API (245 Java files, 8 packages, Flyway V1–V33)
│   ├── frontend/              # React 19 + TypeScript + Vite 8 SPA (101 TS/TSX modules, 57 CSS Modules)
│   ├── ai-service/            # FastAPI + LangGraph (triage, summarizer, history brief, queue advisor, live chat)
│   └── chatbot/               # Standalone 10-node LangGraph RAG chatbot & golden evaluation suite
├── docker/
│   └── docker-compose.yml     # PostgreSQL (:5432), Redis (:6379), Kafka KRaft (:9092), optional MinIO & full stack
├── scripts/                   # Helper scripts (config sync)
├── start-all.bat / .ps1       # One-command local startup script (Windows)
└── stop-all.bat / .ps1        # Clean local shutdown script preserving Docker volumes (Windows)
```

---

## API Reference

Interactive API specs are served at `http://localhost:8080/swagger-ui.html` (Backend) and `http://localhost:8001/docs` (AI Service).

### Spring Boot Backend (`:8080`)

| Domain | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Auth & Recovery** | `/api/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`, `POST /password-reset/{request,confirm,otp-request,verify-otp,confirm-otp,instant}` |
| **User & Compliance** | `/api/v1/users`, `/api/v1/compliance` | Patient health profile (`GET`/`PUT /me/profile`), GDPR/HIPAA data export & account deletion |
| **Doctors, Hospitals & Slots** | `/api/v1/doctors`, `/api/v1/hospitals`, `/api/v1/slots` | Directory search, hospital lookup, schedule templates, leaves, slot generation & availability |
| **Appointments & Queue** | `/api/v1/appointments`, `/api/v1/early-invitations` | `POST /`, `GET /me`, `GET /queue`, `GET /queue/active-waiting-room`, `POST /{id}/{check-in,claim,release}`, `PATCH /{id}`, early invitations |
| **Video Consultations** | `/api/v1/consultations` | `GET /appointments/{id}`, `POST /appointments/{id}/{start,signal,end}`, `GET /appointments/{id}/{signals,dialogue}` |
| **Triage & Prescriptions** | `/api/v1/triage`, `/api/v1/prescriptions` | AI triage assessment, prescription CRUD, digital signing, voiding, signed PDF download |
| **Medical Vault & Reviews** | `/api/v1/files`, `/api/v1/reviews` | `POST /upload`, `GET /mine`, `GET /patient/{patientId}`, `GET /{id}/download`, `DELETE /{id}`, doctor reviews |
| **Pharmacy & Payments** | `/api/v1/pharmacy`, `/api/v1/payments` | Medicine catalog, cart, checkout, order tracking, pharmacy tax invoice PDFs, Razorpay orders/verify/refunds, receipt PDFs |
| **Notifications & Admin** | `/api/v1/notifications`, `/api/v1/admin` | Notification feed & read state, doctor approval/suspension, platform analytics & CSV export |

### FastAPI AI Service (`:8001`)

| Endpoint | Purpose |
| :--- | :--- |
| `GET /health` | Reports active LLM provider (`google` / `openrouter` / `none`) and model status |
| `POST /triage-assess` | Pre-visit symptom urgency classification, specialty routing, and red-flag detection |
| `POST /summarize-consultation` | 5-node LangGraph transcript cleaning, condensation, clinical synthesis, and vitals guardrails |
| `POST /summarize-patient-history` | Pre-visit clinical brief synthesized from patient history and intake questionnaires |
| `POST /queue-advisor` | Advisory prioritization of the clinician's active waiting room |
| `POST /chatbot/message`, `POST /chatbot/stream` | Live-DB-backed conversational assistant with SSE streaming and feedback logging |

---

## Quick Start

### Prerequisites
- **Docker & Docker Compose**
- **JDK 21** (`java -version`)
- **Node.js 20+** and **npm** (`node -v`) — required for Vite 8
- **Python 3.11+** (`python3 --version` or `py --version`)

### Option A: One-Command Local Stack (Windows)
Starts Docker infrastructure (`postgres`, `redis`, `kafka`) plus local Backend (`:8080`), AI Service (`:8001`), and Vite Frontend (`:5173`):
```powershell
.\start-all.bat      # or: .\start-all.ps1
# To stop everything cleanly while preserving database volumes:
.\stop-all.bat       # or: .\stop-all.ps1
```

### Option B: Docker Compose Full Stack
```bash
docker compose -f docker/docker-compose.yml --profile full up -d --build
```

### Option C: Manual Service-by-Service Setup

1. **Start PostgreSQL (`:5432`), Redis (`:6379`) & Kafka (`:9092`):**
   ```bash
   docker compose -f docker/docker-compose.yml up -d postgres redis kafka
   ```
   *(If host port `5432` conflicts with a local Postgres install, change `"5432:5432"` to `"5434:5432"` in `docker/docker-compose.yml` and set `DB_URL` accordingly.)*
2. **Start the AI Service (`:8001`):**
   ```bash
   cd apps/ai-service
   python3 -m venv .venv && source .venv/bin/activate   # Windows: py -m venv .venv; .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8001 --reload
   ```
3. **Start the Spring Boot Backend (`:8080`):**
   ```bash
   cd apps/backend
   ./mvnw spring-boot:run   # Windows: .\mvnw.cmd spring-boot:run
   ```
4. **Start the React Frontend (`:5173`):**
   ```bash
   cd apps/frontend
   npm install
   npm run dev
   ```

Once running:
- **Frontend:** `http://localhost:5173`
- **Backend Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **AI Service Docs:** `http://localhost:8001/docs`

<details>
<summary><strong>Environment Variables & Seeded Demo Accounts</strong></summary>

Refer to `apps/backend/.env.example` and `apps/ai-service/.env.example` for full templates.

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` | `localhost:5432/healthcare` | PostgreSQL connection |
| `REDIS_HOST` / `REDIS_PORT` | `localhost` / `6379` | Redis slot holds and WebRTC signaling |
| `KAFKA_ENABLED` / `KAFKA_BOOTSTRAP_SERVERS` | `true` (dev) / `localhost:9092` | Local KRaft Kafka broker (override with SASL/SSL for Aiven) |
| `AI_SERVICE_URL` | `http://localhost:8001` | Backend target URL for `ai-service` |
| `GOOGLE_API_KEY` / `OPENROUTER_API_KEY` | *(blank)* | Optional LLM key for `ai-service` (deterministic fallback when blank) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | *(placeholder)* | Optional Razorpay test/live keys (simulated mode when placeholder) |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | *(blank)* | Gmail SMTP credentials (console fallback when blank) |
| `INSTANT_PASSWORD_RESET_ENABLED` | `true` | Enables/disables `/api/auth/password-reset/instant` |
| `BOOKING_REQUIRE_PAID_ORDER` | `true` (`false` in `test`) | Enforces paid Razorpay order gate before booking |

**Seeded Demo Accounts (`AdminSeedRunner` / `PharmacistSeedRunner` / `ClinicSeedRunner`):**

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@pulsecare.local` *(seed default)* | `admin#1234` |
| **Pharmacist** | `pharmacist@pulsecare.local` *(seed default)* | `pharma#1234` |
| **Doctor** | Any seeded doctor email (printed in backend startup logs) | `Password123!` |
| **Patient** | Self-register at `/signup` | Must satisfy strong password rules |

</details>

---

## Testing & Quality Assurance

GitHub Actions (`.github/workflows/ci.yml`) validates the Backend, Frontend, and AI Service on every push and pull request targeting `main`.

| Layer | Command | Verification Scope |
| :--- | :--- | :--- |
| **Backend** | `cd apps/backend && ./mvnw test` | JUnit 5 unit & integration suites (H2 PostgreSQL-mode) + JaCoCo coverage |
| **Frontend Build & Lint** | `cd apps/frontend && npx tsc -b && npm run lint && npm run build` | Strict TypeScript compilation, `oxlint`, and Vite production bundle |
| **Frontend Test Suites** | `cd apps/frontend && npm test && npm run test:ui` | Node TS unit tests, Vitest + Testing Library UI tests, Playwright E2E (`test:e2e`), Stryker mutation (`test:mutation`) |
| **AI Service** | `cd apps/ai-service && python3 -m compileall -q . && python3 -c "import main; assert main.app is not None"` | Byte-compilation, FastAPI import smoke test, and `unittest` / `pytest` suites |
| **RAG Chatbot** | `cd apps/chatbot && pytest` | Chatbot API, hybrid retriever, memory, and `mutmut` mutation testing |

---

## Engineering Conventions

- **Database Migrations:** Versioned strictly with Flyway (`V1`–`V33` under `apps/backend/src/main/resources/db/migration/`). Never reuse an existing version number.
- **Branches:** `feat/<area>-<desc>`, `fix/<area>-<desc>`
- **Commits:** Conventional Commits (e.g., `feat(auth): add Email OTP and Instant Reset flows`)
- **Pull Requests:** Ensure all CI checks (`Backend`, `Frontend`, `AI service`) pass before merging.
