# RoadWatch

Local-first AI road-hazard detection and mapping platform. Processes dashcam
footage **on this machine only** with a locally loaded YOLO model, associates
detections with GPS, consolidates repeats into deduplicated hazard records,
renders them on a Leaflet map (satellite imagery by default, switchable to a
labelled satellite view or street view), and simulates driving a demo route to
raise non-repeating hazard alerts.

> **Prototype.** All ML inference, video, GPS and hazard data stay local.
> The only external traffic is map tiles — Esri satellite by default,
> switchable to OpenStreetMap street view (a loaded map reveals your viewport
> to the tile provider). Alerts are experimental and must not be the sole
> basis for driving decisions.

## Hackathon quick start

From the repository root, run Docker Compose with Linux containers.

```sh
docker compose up --build
```

Open **http://localhost:8000** for the RoadWatch dashboard. The dashboard,
hazard map, and demo route playback work with a fresh clone. Startup requires
no `.env` file or secret keys. The first Docker build needs internet access.
The optional root `.env.example` lists port, model folder, and upload limit
overrides.

### Enable pothole detection

1. Put a trusted YOLO pothole checkpoint at `roadwatch/models/best.pt`.
   The project uses the checkpoint referenced below. Review the model’s
   terms before redistributing it. [Model card](https://huggingface.co/Samdutse/pothole-yolov8)
2. Compose mounts that directory read-only at `/weights`, so the API sees
   the checkpoint at `/weights/best.pt`. RoadWatch detects the file on its
   next status check and loads it into the CPU worker when the first video
   is processed. You can add the file while Compose is running.
3. In **Detection Studio**, upload `potholedRoad.mp4` and
   `roadwatch/data/demo/potholedRoad_gps.csv` from the repository. Process the
   clip, then publish its GPS-tagged detections to **Hazard Map**.

Without a checkpoint, RoadWatch displays **Model not loaded** and disables
video inference until the file is available. SQLite, uploads, and output
files are stored in the `roadwatch-data` Docker volume. Run
`docker compose down` to stop the app and keep this data.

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
