"""NEXUS API."""

# Single source of the backend version. pyproject.toml reads it through Hatch,
# and the FastAPI app, /health and /ready report it.
__version__ = "1.0.0"
