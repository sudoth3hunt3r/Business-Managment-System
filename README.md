# Saree Manager — Local Testing Guide

## Prerequisites
- Node.js 20+
- Docker Desktop
- Git

---

## Option A — Local dev mode (fastest, no Docker)

Run backend and frontend in separate terminals. Data saves to `./local-data/` folder.

### Terminal 1 — Backend API
```bash
cd backend
npm install
cp .env.example .env        # S3_BUCKET is empty → uses local files
npm run dev
# → API running at http://localhost:8080
# → Health check: http://localhost:8080/health
```

### Terminal 2 — Frontend (Vite dev server)
```bash
cd frontend
npm install
npm run dev
# → App running at http://localhost:3000
# → /api/* requests proxied to :8080 automatically
```

Open http://localhost:3000 — the full app is running.

---

## Option B — Docker (mirrors production exactly)

Build and run the same Docker image that deploys to Lambda.

```bash
# Build the image
docker build -t saree-app .

# Run it
docker run -p 8080:8080 \
  -e NODE_ENV=development \
  -e S3_BUCKET= \
  -v $(pwd)/local-data:/app/local-data \
  saree-app

# Open http://localhost:8080
```

---

## Option C — Docker Compose (one command)

```bash
docker compose up --build
# → App at http://localhost:8080
# → Data persisted in ./local-data/
```

---

## Test the API with curl

```bash
# Health check
curl http://localhost:8080/health

# Create a purchase (stocks up inventory)
curl -X POST http://localhost:8080/api/purchases \
  -H "Content-Type: application/json" \
  -d '{
    "supplierName": "Kanchipuram Silks",
    "sareeType": "Kanjivaram silk",
    "quantity": 10,
    "costPerUnit": 3100,
    "transportCost": 500,
    "paymentStatus": "paid"
  }'

# Create a sale (reduces inventory)
curl -X POST http://localhost:8080/api/sales \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Kamala Sirisena",
    "channel": "peer",
    "sareeType": "Kanjivaram silk",
    "quantity": 2,
    "salePricePerUnit": 4500,
    "costPricePerUnit": 3150
  }'

# Check inventory (should show 8 remaining)
curl http://localhost:8080/api/inventory

# Sales summary for current month
curl http://localhost:8080/api/sales/summary

# Add a customer
curl -X POST http://localhost:8080/api/customers \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Viharamahadevi Girls School",
    "phone": "+94 11 2345678",
    "channel": "school",
    "schoolName": "Viharamahadevi Balika",
    "contactPerson": "Mrs. Perera"
  }'

# List all customers
curl http://localhost:8080/api/customers
```

---

## Where local data is saved

```
local-data/
├── sales/
│   └── year=2025/month=06/
│       └── sale_<uuid>.json
├── purchases/
│   └── year=2025/month=06/
│       └── purchase_<uuid>.json
├── customers/
│   └── customer_<uuid>.json
└── inventory/
    └── inventory_state.json
```

This mirrors the exact S3 key structure used in production.

---

## GitHub Secrets to configure before pushing

| Secret | Where to get it |
|---|---|
| `AWS_ROLE_ARN` | IAM → Roles → github-deploy-role → ARN |

Go to: GitHub repo → Settings → Secrets and variables → Actions → New repository secret

---

## GitHub Environments to create

1. Go to repo Settings → Environments
2. Create `staging` — no protection rules (auto-deploys)
3. Create `production` — add yourself as Required reviewer

This gives you the manual approval gate before prod deploys.
