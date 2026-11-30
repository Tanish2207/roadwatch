import hashlib
import io

import pytest

from app.ml import model_registry


@pytest.mark.parametrize("checkpoint_is_valid", [True, False])
def test_default_download_only_publishes_verified_weights(monkeypatch, tmp_path, checkpoint_is_valid):
    checkpoint = b"fake model weights"
    digest = hashlib.sha256(checkpoint).hexdigest() if checkpoint_is_valid else "invalid"
    monkeypatch.setattr(model_registry.settings, "models_dir", tmp_path)
    monkeypatch.setattr(model_registry, "_DEFAULT_MODEL_SIZE", len(checkpoint))
    monkeypatch.setattr(model_registry, "_DEFAULT_MODEL_SHA256", digest)
    monkeypatch.setattr(model_registry, "urlopen", lambda *_args, **_kwargs: io.BytesIO(checkpoint))

    model_registry._download_default_model()

    downloaded = tmp_path / "best.pt"
    if checkpoint_is_valid:
        assert downloaded.read_bytes() == checkpoint
    else:
        assert not downloaded.exists()
    assert not list(tmp_path.glob("*.part"))


def test_missing_explicit_checkpoint_reports_configuration_problem(monkeypatch, tmp_path):
    (tmp_path / "best.pt").write_bytes(b"fallback checkpoint")
    monkeypatch.setattr(model_registry.settings, "models_dir", tmp_path)
    monkeypatch.setattr(model_registry.settings, "model_path", str(tmp_path / "missing.pt"))

    status = model_registry.model_status()

    assert status["ready"] is False
    assert "ROADWATCH_MODEL_PATH" in status["hint"]
