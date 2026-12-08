"""GET /api/v1/models: installed local Ollama models for the model picker."""

from collections.abc import Callable, Generator

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.db import Base, get_db, make_engine
from app.main import app
from app.ollama import list_models, model_group

ENDPOINT = "http://127.0.0.1:11434"

# Shape documented for Ollama's GET /api/tags.
TAGS = {
    "models": [
        {
            "name": "qwen3.5:9b",
            "model": "qwen3.5:9b",
            "modified_at": "2026-11-02T10:15:00.000000000+02:00",
            "size": 6_600_000_000,
            "digest": "a" * 64,
            "details": {
                "parent_model": "",
                "format": "gguf",
                "family": "qwen3",
                "families": ["qwen3"],
                "parameter_size": "9.2B",
                "quantization_level": "Q4_K_M",
            },
        },
        {
            "name": "llama3.2:3b",
            "model": "llama3.2:3b",
            "modified_at": "2026-10-20T08:00:00Z",
            "size": 2_019_393_189,
            "details": {"family": "llama", "parameter_size": "3.2B", "quantization_level": "Q4_K_M"},
        },
        {"name": "qwen3.5:4b", "details": {"family": "qwen3", "parameter_size": "4B"}},
    ]
}


@pytest.fixture
def ollama(monkeypatch) -> Callable[[Callable[[httpx.Request], httpx.Response]], list[dict]]:
    """Route the adapter's httpx.Client through a mock transport and record its options."""

    def install(handler: Callable[[httpx.Request], httpx.Response]) -> list[dict]:
        calls: list[dict] = []
        real_client = httpx.Client

        def client(**kwargs):
            calls.append(kwargs)
            return real_client(transport=httpx.MockTransport(handler), **kwargs)

        monkeypatch.setattr("app.ollama.httpx.Client", client)
        return calls

    return install


def test_reachable_lists_installed_models_with_details(ollama) -> None:
    calls = ollama(lambda request: httpx.Response(200, json=TAGS))
    catalog = list_models(ENDPOINT, "qwen3.5:9b")
    assert catalog.status == "ready"
    assert catalog.reachable is True
    assert catalog.configured_installed is True
    assert [model.name for model in catalog.models] == ["llama3.2:3b", "qwen3.5:4b", "qwen3.5:9b"]
    qwen = catalog.models[2]
    assert qwen.group == "qwen3.5"
    assert qwen.family == "qwen3"
    assert qwen.parameter_size == "9.2B"
    assert qwen.quantization == "Q4_K_M"
    assert qwen.size_bytes == 6_600_000_000
    assert qwen.modified_at == "2026-11-02T10:15:00.000000000+02:00"
    assert qwen.selectable is True
    # Missing optional fields are tolerated as unknown, not invented.
    sparse = catalog.models[1]
    assert (sparse.quantization, sparse.size_bytes, sparse.modified_at) == (None, None, None)
    # Same local-only transport rules as the existing status check.
    assert calls[0]["trust_env"] is False
    assert calls[0]["timeout"].connect == 1.0


def test_unreachable_ollama_is_reported_without_raising(ollama) -> None:
    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    ollama(refuse)
    catalog = list_models(ENDPOINT, "qwen3.5:9b")
    assert catalog.status == "unreachable"
    assert catalog.reachable is False
    assert catalog.models == []
    assert catalog.configured_model == "qwen3.5:9b"
    assert catalog.configured_installed is False
    assert "not running" in catalog.message


def test_running_ollama_without_models_is_empty(ollama) -> None:
    ollama(lambda request: httpx.Response(200, json={"models": []}))
    catalog = list_models(ENDPOINT, "")
    assert (catalog.status, catalog.reachable, catalog.models) == ("empty", True, [])


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, content=b"not json"),
        httpx.Response(200, json={"models": "qwen"}),
        httpx.Response(200, json=["qwen3.5:9b"]),
        httpx.Response(500, json={"error": "boom"}),
    ],
    ids=["not-json", "models-not-a-list", "top-level-list", "server-error"],
)
def test_malformed_responses_are_invalid_not_errors(ollama, response: httpx.Response) -> None:
    ollama(lambda request: response)
    catalog = list_models(ENDPOINT, "")
    assert catalog.status == "invalid"
    assert catalog.reachable is True
    assert catalog.models == []


def test_malformed_entries_are_skipped_and_unsaveable_names_flagged(ollama) -> None:
    entries = [
        None,
        {"name": ""},
        {"name": 7},
        {"name": "x" * 201},
        {"model": "phi4:14b", "size": -5, "details": "oops"},
        {"name": "custom model:latest", "size": True},
    ]
    ollama(lambda request: httpx.Response(200, json={"models": entries}))
    catalog = list_models(ENDPOINT, "")
    assert [model.name for model in catalog.models] == ["custom model:latest", "phi4:14b"]
    phi = catalog.models[1]
    assert (phi.size_bytes, phi.family, phi.selectable) == (None, None, True)
    # Settings reject names with spaces, so the picker must not offer to save it.
    assert catalog.models[0].selectable is False
    assert catalog.models[0].size_bytes is None


def test_non_local_endpoint_is_never_contacted(ollama) -> None:
    calls = ollama(lambda request: httpx.Response(200, json=TAGS))
    catalog = list_models("https://models.example.com", "")
    assert catalog.status == "unreachable"
    assert calls == []


def test_model_group_uses_the_repository_name() -> None:
    assert model_group("qwen3.5:9b") == "qwen3.5"
    assert model_group("library/llama3.2:latest") == "llama3.2"
    assert model_group("mistral") == "mistral"


def test_models_endpoint_reports_configured_model(tmp_path, ollama) -> None:
    ollama(lambda request: httpx.Response(200, json=TAGS))
    engine = make_engine(f"sqlite:///{tmp_path / 'models.db'}")
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)

    def test_db() -> Generator[Session, None, None]:
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = test_db
    try:
        client = TestClient(app, base_url="http://127.0.0.1:8765")
        headers = {"x-nexus-intent": "local"}
        assert client.patch("/api/v1/settings", headers=headers, json={"ollama_model": "llama3.2:3b"}).status_code == 200
        response = client.get("/api/v1/models")
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ready"
        assert body["configured_model"] == "llama3.2:3b"
        assert body["configured_installed"] is True
        assert {model["group"] for model in body["models"]} == {"llama3.2", "qwen3.5"}
        # The read-only route keeps the local Host boundary.
        assert TestClient(app, base_url="http://example.com").get("/api/v1/models").status_code == 403
    finally:
        app.dependency_overrides.clear()
