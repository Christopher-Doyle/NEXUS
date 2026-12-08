from fastapi.testclient import TestClient

from app.main import app


def test_health() -> None:
    response = TestClient(app, base_url="http://127.0.0.1:8765").get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "1.0.0"}


def test_versions_come_from_one_source_per_package() -> None:
    import json
    import tomllib
    from pathlib import Path

    from app import __version__

    root = Path(__file__).resolve().parents[3]
    pyproject = tomllib.loads((root / "services" / "api" / "pyproject.toml").read_text(encoding="utf-8"))
    web = json.loads((root / "apps" / "web" / "package.json").read_text(encoding="utf-8"))
    assert pyproject["project"]["dynamic"] == ["version"]
    assert pyproject["tool"]["hatch"]["version"]["path"] == "app/__init__.py"
    assert app.version == __version__
    assert web["version"] == __version__
