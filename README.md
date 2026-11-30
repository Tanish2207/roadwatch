# RoadWatch

Local-first AI road-hazard detection and mapping platform. Processes dashcam
footage **on this machine only** with a locally loaded YOLO model, associates
detections with GPS, consolidates repeats into deduplicated hazard records,
renders them on a Leaflet map (satellite imagery by default, switchable to a
labelled satellite view or street view), and simulates driving a demo route to
raise non-repeating hazard alerts.

> **Prototype.** All ML inference, video, GPS and hazard data stay local.
> Docker Compose downloads the default model during first startup. Map tiles
> come from Esri or OpenStreetMap. A loaded map reveals your viewport to the
> tile provider. Alerts are experimental and must not be the sole basis for
> driving decisions.

## Hackathon quick start

From the repository root, run Docker Compose with Linux containers.

```sh
docker compose up --build
```

Open **http://localhost:8000** for the RoadWatch dashboard. The dashboard,
hazard map, and demo route playback work with a fresh clone. Startup requires
no `.env` file or secret keys. The first Docker build needs internet access.
The optional root `.env.example` lists the available overrides.

### Try pothole detection

On first startup, RoadWatch downloads and verifies the default YOLO checkpoint
in the background and saves it to `roadwatch/models/best.pt` on your machine.
Compose mounts the directory at `/weights`, and the CPU worker reads the file
on the first video job. An existing checkpoint is reused on later starts.
[Checkpoint model card](https://huggingface.co/Samdutse/pothole-yolov8)

When the header says **Model ready**, open **Detection Studio** and upload
`potholedRoad.mp4` and `roadwatch/data/demo/potholedRoad_gps.csv` from the
repository. Process the clip, then publish the detections to **Hazard Map**.

If a download fails, the dashboard shows **Model setup required** and the
map and route simulation remain available. Check `docker compose logs roadwatch`,
then run `docker compose restart roadwatch` to retry. You can also place your
own trusted `.pt` in `roadwatch/models/`. If you set `ROADWATCH_MODEL_PATH`,
use the path inside the container, such as `/weights/custom.pt`. Set
`ROADWATCH_AUTO_DOWNLOAD_MODEL=false` in a root `.env` to skip the automatic
download.

SQLite, uploads, and output files are stored in the `roadwatch-data` Docker
volume. `docker compose down` stops the app and keeps this data.

## Repository layout

| Path | Contents |
| --- | --- |
| [`roadwatch/backend/`](roadwatch/backend/) | FastAPI app: upload → local YOLO inference → GPS matching → aggregation → hazard map API → simulation alert API, plus test suite |
| [`roadwatch/frontend/`](roadwatch/frontend/) | React 19 + TypeScript + Vite dashboard: detection studio, hazard map (Leaflet + satellite tiles, clustering), route simulation, settings |
| [`roadwatch/data/demo/`](roadwatch/data/demo/) | Seeded demo GPS CSV + three synthetic simulation routes |
| [`roadwatch/scripts/`](roadwatch/scripts/) | Demo data generators (GPS CSV, routes) + `clear_database.py` to empty the app database |
| `main.py` / `main.ipynb` | Model training / exploration notebook |
| `RoadWatch_End_to_End_Developer_Brief.pdf` | Project specification |

## Local development without Docker

```powershell
# Backend (port 8000)
cd roadwatch\backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Frontend (port 5173, proxies /api → :8000)
cd ..\frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Full setup, model-weight provisioning, API
reference, GPS format and milestone details: **[roadwatch/README.md](roadwatch/README.md)**.

## Hosted deployment

The [deployment guide](roadwatch/docs/deployment.md) covers running the web app,
API, CPU inference, and persistent storage together on Railway.

## Tests

```powershell
cd roadwatch\backend && python -m pytest   # unit + smoke + map/simulation API tests
cd ..\frontend && npm test                 # vitest: geo utils, map, simulation UI
```

The Docker build uses the application source and demo routes. Model weights,
`.env` files, local databases, footage, and processed outputs stay outside
the image.
