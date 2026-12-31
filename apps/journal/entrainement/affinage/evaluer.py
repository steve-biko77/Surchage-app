"""Mesure un modele affine : python evaluer.py sorties/luth-a [--fichier essais-affinage.txt] [--prive]
Sans --fichier : tous les essais deja connus (reglage). Le fichier scelle ne s'ouvre qu'a la fin, une fois."""
import argparse, json, statistics, time, torch
from commun import ICI, invite, juste, lire_reponse
from transformers import AutoModelForCausalLM, AutoTokenizer
A = argparse.ArgumentParser(); A.add_argument("modele"); A.add_argument("--fichier"); A.add_argument("--prive", action="store_true"); A.add_argument("--max", type=int, default=400); o = A.parse_args()
ap = "cuda" if torch.cuda.is_available() else "cpu"; chemin = ICI / o.modele if (ICI / o.modele).exists() else o.modele
tok = AutoTokenizer.from_pretrained(chemin); m = AutoModelForCausalLM.from_pretrained(chemin, dtype=torch.bfloat16 if ap == "cuda" and torch.cuda.is_bf16_supported() else torch.float32).to(ap).eval()
fin = [i for i in {tok.eos_token_id, tok.get_vocab().get("<|im_end|>")} if i is not None]
def repondre(t, attente=None):
    e = tok(invite(tok, t, attente), return_tensors="pt", add_special_tokens=False).to(ap); t0 = time.time()
    with torch.no_grad(): s = m.generate(input_ids=e["input_ids"], attention_mask=e["attention_mask"], max_new_tokens=o.max, do_sample=False, eos_token_id=fin, pad_token_id=tok.pad_token_id)
    return tok.decode(s[0, e["input_ids"].shape[1]:], skip_special_tokens=True), time.time() - t0
B = {}; T = []
def noter(nom, L):
    bon = casse = 0; rates = []
    for t, attente, ok, att in L:
        b, d = repondre(t, attente); r = lire_reponse(b); T.append(d); casse += r is None
        if ok(r): bon += 1
        else: rates.append(dict(message=t, attendu=att, obtenu=r or b[:300]))
    B[nom] = dict(bon=bon, total=len(L), pourcent=round(100 * bon / max(1, len(L))), json_casse=casse, rates=rates); print(f"{nom} : {bon}/{len(L)} = {B[nom]['pourcent']} %  (JSON casse : {casse})", flush=True)
if o.prive:
    L = [json.loads(l) for l in (ICI / "prive" / "mes-phrases.jsonl").read_text("utf8").splitlines() if l.strip()][::3]; cle = lambda r: sorted(e["genre"] for e in r["elements"])
    noter("prive", [(x["message"], x["attente"], lambda r, x=x: r is not None and r["intention"] == x["reponse"]["intention"] and cle(r) == cle(x["reponse"]), x["reponse"]) for x in L])
else:
    F = [ICI / o.fichier] if o.fichier else sorted(ICI.parent.glob("essais-*.txt"))
    for f in F: noter(f.stem, [(t, None, lambda r, x=x: juste(r, x), x) for t, x in (l.split(" | ") for l in f.read_text("utf8").splitlines() if l.strip())])
    if not o.fichier:
        L = [x for x in map(json.loads, open(ICI / "donnees" / "reglage.jsonl", encoding="utf8")) if x["attente"]][:60]; propre = lambda r: [(e["genre"], e["texte"].lower(), e["quand"].lower()) for e in r["elements"]]
        noter("contexte", [(x["message"], x["attente"], lambda r, x=x: r is not None and propre(r) == propre(x["reponse"]), x["reponse"]) for x in L])
B["temps_median_s"] = round(statistics.median(T), 2); B["appareil"] = ap; print("temps median", B["temps_median_s"], "s sur", ap)
# Les phrases privees ne sortent jamais du dossier prive/.
S = ICI / "prive" / "mesure.json" if o.prive else ICI / o.modele / f"mesure-{(o.fichier or 'connus').replace('.txt', '')}.json"
S.write_text(json.dumps(B, indent=1, ensure_ascii=False), "utf8"); print("Detail dans", S)
