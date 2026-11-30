# Deploy RoadWatch on Railway

RoadWatch runs as a single Docker service. FastAPI serves the built React site
and its API from one HTTPS address. A CPU worker processes uploaded videos, and
a persistent volume holds SQLite, weights, uploads, frames, and output videos.

The hosted app uses one shared password for a trusted group. Everyone with
access can see the same jobs, footage, GPS, and hazard records. A new volume
starts with an empty job and hazard database. The three simulation routes are
included in the image.

## 1. Connect the GitHub repository

From the Git repository root, stage the deployment changes and check the
staged files before committing. Push the branch you want to deploy.

```powershell
git add -u -- README.md roadwatch/README.md roadwatch/backend/app roadwatch/frontend
git add -- roadwatch/Dockerfile roadwatch/.dockerignore roadwatch/docs/deployment.md
git diff --cached --stat
git commit -m "Prepare RoadWatch for hosted deployment"
git push -u origin HEAD
```

In Railway, create a project from that GitHub repository and select the branch.
Set the service **Root Directory** to `/roadwatch`. Railway detects the
`Dockerfile` in that directory. Keep one
replica so the SQLite database and in-process worker share the same service.
[Railway dashboard](https://railway.com/dashboard) · [Root-directory setup](https://docs.railway.com/deployments/monorepo)

Railway Hobby has a $5/month minimum that includes $5 of resource usage. Compute,
storage, and network use count toward your bill. Start with short clips and use
the service metrics to gauge resource use.
[Railway pricing](https://docs.railway.com/pricing/plans)

## 2. Configure and deploy the service

| Railway setting | Value |
| --- | --- |
| Service variable | `ROADWATCH_ACCESS_PASSWORD` set to a long, random ASCII password |
| Volume mount path | `/var/lib/roadwatch` |
| Healthcheck Path | `/healthz` |
| Replicas | `1` |

Generate the password in a password manager and paste it into **Variables** in
Railway. Attach the volume to the RoadWatch service and deploy the staged changes.
Leave the Start Command at its Docker default, which listens on Railway’s `PORT`.
Wait for the service to become healthy.
[Railway volumes](https://docs.railway.com/volumes) · [Health checks](https://docs.railway.com/deployments/healthchecks)

## 3. Provision the pothole model

Use a trusted YOLO checkpoint whose terms cover your deployment. The local
project uses Samdutse’s YOLOv8 pothole checkpoint. Review the checkpoint
permissions and Ultralytics licensing terms before sharing hosted inference.
[Checkpoint model card](https://huggingface.co/Samdutse/pothole-yolov8) · [Ultralytics licensing](https://www.ultralytics.com/license)

Put your approved `best.pt` in `roadwatch/models/` locally. Run these commands
from the Git repository root and select the RoadWatch project, environment,
and volume when prompted. Volume commands use paths relative to the volume
root. [Railway CLI installation](https://docs.railway.com/cli)

```powershell
npm.cmd install -g @railway/cli
railway login
railway link
railway volume files upload ".\roadwatch\models\best.pt" /models/best.pt
railway volume files list /models
```

The file is now visible to the container at `/var/lib/roadwatch/models/best.pt`.
The API discovers it on the next status check and loads it on the first job.
[Railway volume file commands](https://docs.railway.com/cli/volume)

## 4. Open the live website

Under **Settings → Networking → Public Networking**, select **Generate Domain**.
Open the HTTPS URL and sign in with username `roadwatch` and the password from
step 2. Open **Settings** in RoadWatch and confirm the weights show as ready.
Upload a short MP4 and its GPS CSV in **Detection Studio**, wait for processing,
then publish the detections and open **Hazard Map**. Reload `/map` directly to
check that the page also loads from a shared link.
[Railway public networking](https://docs.railway.com/networking/public-networking)

The hosted upload cap defaults to 100 MiB per file. Redeploy when the queue is
idle because the worker keeps the active queue in memory. Existing completed
jobs and files persist on the volume. If a deploy interrupts a job, upload the
clip again.

## Optional local Docker check

Run from the Git repository root with Docker Desktop using Linux containers and
`roadwatch/models/best.pt` present. This uses a separate named volume for data.

```powershell
docker build -t roadwatch ./roadwatch
$roadwatchWeights = (Resolve-Path '.\roadwatch\models\best.pt').Path
$env:ROADWATCH_ACCESS_PASSWORD = [guid]::NewGuid().ToString('N')
docker run --rm -p 127.0.0.1:8000:8000 `
  --mount 'type=volume,source=roadwatch-data,target=/var/lib/roadwatch' `
  --mount "type=bind,source=$roadwatchWeights,target=/weights/best.pt,readonly" `
  --env ROADWATCH_ACCESS_PASSWORD `
  --env ROADWATCH_MODEL_PATH=/weights/best.pt roadwatch
```

Open <http://127.0.0.1:8000>. Use `roadwatch` and the generated password, which
you can retrieve with `$env:ROADWATCH_ACCESS_PASSWORD` after stopping the
container, or set a known test password before running it.
