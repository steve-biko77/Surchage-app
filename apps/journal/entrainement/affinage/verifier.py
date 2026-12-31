"""Etat du PC avant de commencer. Copie la sortie dans RETOUR.md."""
import platform, shutil, subprocess, sys
print("systeme   ", platform.platform(), "| python", sys.version.split()[0]); print("disque    ", shutil.disk_usage(".").free // 2**30, "Go libres (il en faut 25)")
try: print("nvidia-smi", subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total,memory.free,driver_version", "--format=csv,noheader"], capture_output=True, text=True, check=True).stdout.strip())
except Exception as e: print("nvidia-smi introuvable :", e)
try:
    import torch; print("torch     ", torch.__version__, "| carte vue :", torch.cuda.is_available())
    if torch.cuda.is_available():
        go = torch.cuda.get_device_properties(0).total_memory / 2**30; print(f"carte      {torch.cuda.get_device_name()} {go:.1f} Go | bf16 {torch.cuda.is_bf16_supported()}")
        print("conseil   ", "--lot 16" if go > 11 else "--lot 8 --cumul 2" if go > 7 else "--lot 4 --cumul 4" if go > 5 else "--lot 2 --cumul 8 --long 512", "(point de depart, pas une certitude)")
    else: print("torch est installe sans la carte : reinstalle-le avec la commande CUDA de https://pytorch.org/get-started/locally/")
except ImportError: print("torch absent")
