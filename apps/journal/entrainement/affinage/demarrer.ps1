# Installe l'environnement d'affinage (Windows, carte NVIDIA). A lancer depuis ce dossier.
$ErrorActionPreference = "Stop"
if (-not (Get-Command nvidia-smi -ErrorAction SilentlyContinue)) { Write-Host "nvidia-smi introuvable : pas de carte NVIDIA, ou pilote absent. On s'arrete la."; exit 1 }
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader
if (-not (Test-Path .venv)) { python -m venv .venv; if ($LASTEXITCODE) { exit 1 } }
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install -q --upgrade pip
# Le torch par defaut sous Windows ignore la carte : il faut l'index CUDA.
# Si cette adresse ne convient plus, prendre la commande donnee par https://pytorch.org/get-started/locally/
& $py -m pip install torch --index-url https://download.pytorch.org/whl/cu132
if ($LASTEXITCODE) { Write-Host "torch CUDA non installe : voir https://pytorch.org/get-started/locally/"; exit 1 }
& $py -m pip install -q "transformers>=5" peft accelerate
if ($LASTEXITCODE) { exit 1 }
$env:PYTHONUTF8 = "1"
& $py verifier.py
