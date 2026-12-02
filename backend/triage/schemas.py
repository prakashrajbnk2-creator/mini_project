from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Role = Literal["dispatcher", "reviewer", "researcher", "clinician"]
DeploymentMode = Literal["test", "shadow", "assist", "live"]


class SignInRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user: str = Field(min_length=1, max_length=80)
    role: Role
    client_ts: str
    idempotency_key: str


class KnowledgeBaseStatus(BaseModel):
    version: str
    rules_total: int
    rules_reviewed: int


class SessionResponse(BaseModel):
    user: str
    role: Role
    deployment_mode: DeploymentMode
    region: str
    languages: list[str]
    kb: KnowledgeBaseStatus
    cad_enabled: bool
    can_answer: bool = False
    adapter_kind: str | None = None
    asr_confidence_threshold: float | None = None


PresenceStatus = Literal["online", "away", "offline"]


class PresenceMember(BaseModel):
    staff_id: str
    display_name: str
    role: Role
    status: PresenceStatus
    revision: int


class PresenceRoster(BaseModel):
    members: list[PresenceMember]
    current_status: PresenceStatus


class PresenceHeartbeatRequest(BaseModel):
    active: bool
    client_ts: str
    idempotency_key: str


class PresenceStatusRequest(BaseModel):
    status: Literal["automatic", "away"]
    client_ts: str
    idempotency_key: str


class PresenceWriteResponse(BaseModel):
    status: PresenceStatus


class SystemMetrics(BaseModel):
    system: Literal["B0", "B1", "B2", "B3"]
    coverage: float | None = None
    accuracy: float | None = None
    under_triage_rate: float | None = None
    over_triage_rate: float | None = None
    severe_miss_count: int | None = None
    ece: float | None = None
    citation_validity: float | None = None
    hallucination_rate: float | None = None
    escalation_precision: float | None = None
    escalation_recall: float | None = None
    clean_accuracy: float | None = None
    noisy_accuracy: float | None = None
    override_rate: float | None = None
    available: bool


class EvaluationSummary(BaseModel):
    systems: list[SystemMetrics]
    wer_by_noise: dict[Literal[1, 2, 3], float | None]


class FieldSummary(BaseModel):
    total: int = 0
    agreed: int = 0
    differed: int = 0
    handed_off: int = 0
    severe_miss: int = 0


class FieldReviewData(BaseModel):
    calls: list[dict[str, object]]
    summary: FieldSummary
    min_count: int | None = None
