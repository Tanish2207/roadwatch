"""Model registry: discovery and status of local YOLO weights."""
from __future__ import annotations

import hashlib
import tempfile
from http.client import HTTPException
from pathlib import Path
from threading import Thread
from urllib.request import urlopen

from app.core.config import settings
from app.core.logging import get_logger

log = get_logger(__name__)

# Filenames we accept as pothole weights, in discovery order.
_CANDIDATE_NAMES = ("best.pt", "pothole.pt", "yolo.pt")
_DEFAULT_MODEL_NAME = "best.pt"
_DEFAULT_MODEL_URL = (
    "https://huggingface.co/Samdutse/pothole-yolov8/resolve/"
    "80c43b9a2ef0f5c2aed48914041bac8191351e17/best.pt"
)
_DEFAULT_MODEL_SHA256 = "1067a09d37e4e9081164e6d6da337ad66d8ec7a884a6a194e58703beee804aa2"
_DEFAULT_MODEL_SIZE = 22_519_594
_download_thread: Thread | None = None


def discover_model_path() -> Path | None:
    """Use the configured checkpoint or discover weights in the model directories."""
    if settings.model_path:
        p = Path(settings.model_path).expanduser()
        return p if p.suffix.lower() == ".pt" and p.is_file() else None

    for directory in (settings.models_dir, Path(__file__).resolve().parent / "weights"):
        if not directory.is_dir():
            continue
        for name in _CANDIDATE_NAMES:
            candidate = directory / name
            if candidate.is_file():
                return candidate
        # Allow custom checkpoint names. Partial downloads have a .part suffix.
        for candidate in sorted(directory.glob("*.pt")):
            if candidate.is_file():
                return candidate
    return None


def model_status() -> dict:
    path = discover_model_path()
    downloading = path is None and _download_thread is not None and _download_thread.is_alive()
    hint = None
    if path is None:
        if settings.model_path:
            hint = (
                "ROADWATCH_MODEL_PATH must point to an existing .pt file. "
                "In Docker, use a path such as /weights/best.pt."
            )
        elif downloading:
            hint = (
                "Downloading the default YOLO checkpoint. "
                "Video processing will be available when it finishes."
            )
        elif settings.auto_download_model:
            hint = (
                "The YOLO checkpoint is missing. Check the Docker logs and restart the service "
                "to retry, or place best.pt in the configured model folder."
            )
        else:
            hint = "Place best.pt in roadwatch/models/ or set ROADWATCH_MODEL_PATH to your checkpoint."

    return {
        "ready": path is not None,
        "downloading": downloading,
        "filename": path.name if path else None,
        "source": _describe_source(path),
        "classes": None,  # populated once the predictor loads class names
        "hint": hint,
    }


def start_default_model_download() -> None:
    """Provision the default checkpoint in the background when requested."""
    global _download_thread
    if not settings.auto_download_model or settings.model_path or discover_model_path() is not None:
        return
    if _download_thread is not None and _download_thread.is_alive():
        return
    _download_thread = Thread(target=_download_default_model, name="rw-model-download", daemon=True)
    _download_thread.start()


def _download_default_model() -> None:
    destination = settings.models_dir / _DEFAULT_MODEL_NAME
    temporary_path = None
    try:
        log.info("Downloading the default YOLO checkpoint")
        with urlopen(_DEFAULT_MODEL_URL, timeout=20) as response, tempfile.NamedTemporaryFile(
            prefix=".best-", suffix=".part", dir=destination.parent, delete=False
        ) as output:
            temporary_path = Path(output.name)
            digest = hashlib.sha256()
            size = 0
            while chunk := response.read(1024 * 1024):
                size += len(chunk)
                if size > _DEFAULT_MODEL_SIZE:
                    raise ValueError("Checkpoint exceeds the expected size")
                output.write(chunk)
                digest.update(chunk)

        if size != _DEFAULT_MODEL_SIZE or digest.hexdigest() != _DEFAULT_MODEL_SHA256:
            raise ValueError("Checkpoint checksum mismatch")

        # Publish the verified file atomically without replacing an existing checkpoint.
        temporary_path.chmod(0o644)
        destination.hardlink_to(temporary_path)
        log.info("Default YOLO checkpoint is ready")
    except FileExistsError:
        log.info("Keeping the existing checkpoint at %s", destination)
    except (OSError, HTTPException, ValueError) as exc:
        log.warning("Default YOLO checkpoint download failed: %s", exc)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def _describe_source(path: Path | None) -> str | None:
    if path is None:
        return None
    try:
        path.relative_to(settings.models_dir)
        return "models_dir"
    except ValueError:
        pass
    try:
        path.relative_to(Path(__file__).resolve().parent)
        return "bundled"
    except ValueError:
        return "configured"
