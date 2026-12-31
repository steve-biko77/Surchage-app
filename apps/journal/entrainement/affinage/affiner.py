"""Affine un petit modele francais (LoRA), puis enregistre le modele fusionne dans sorties/<nom>.
  python affiner.py --nom luth-a                      # le vrai entrainement, carte graphique obligatoire
  python affiner.py --nom essai --pas 60              # passage rapide pour verifier que tout tient
  python affiner.py --nom blanc --a-blanc --pas 20    # sans carte ni telechargement : verifie le code seulement"""
import argparse, json, math, random, time, torch
from commun import ICI, invite
A = argparse.ArgumentParser(); a = A.add_argument
a("--modele", default="kurakurai/Luth-0.6B-Instruct"); a("--nom", required=True); a("--pas", type=int, default=0); a("--epoques", type=float, default=2); a("--lot", type=int, default=16); a("--cumul", type=int, default=1)
a("--taux", type=float, default=2e-4); a("--rang", type=int, default=16); a("--long", type=int, default=768); a("--a-blanc", action="store_true"); o = A.parse_args()
carte = torch.cuda.is_available()
if not carte and not o.a_blanc: raise SystemExit("Pas de carte graphique visible par torch. Lance verifier.py, corrige l'installation, ne lance pas l'entrainement sur le processeur.")
appareil = "cuda" if carte else "cpu"; torch.manual_seed(3); random.seed(3)
lire = lambda n: [json.loads(l) for l in open(ICI / "donnees" / f"{n}.jsonl", encoding="utf8")]
E, V = lire("entrainement"), lire("reglage")

from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import LoraConfig, get_peft_model
if o.a_blanc:
    from tokenizers import Tokenizer, models, pre_tokenizers, decoders, trainers
    from transformers import PreTrainedTokenizerFast, Qwen3Config
    t = Tokenizer(models.BPE()); t.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False); t.decoder = decoders.ByteLevel()
    t.train_from_iterator((x["message"] + json.dumps(x["reponse"], ensure_ascii=False) for x in E[:4000]), trainers.BpeTrainer(vocab_size=1500, special_tokens=["<|im_start|>", "<|im_end|>", "<pad>"], initial_alphabet=pre_tokenizers.ByteLevel.alphabet()))
    tok = PreTrainedTokenizerFast(tokenizer_object=t, eos_token="<|im_end|>", pad_token="<pad>")
    tok.chat_template = "{% for m in messages %}<|im_start|>{{ m.role }}\n{{ m.content }}<|im_end|>\n{% endfor %}{% if add_generation_prompt %}<|im_start|>assistant\n{% endif %}"
    m = AutoModelForCausalLM.from_config(Qwen3Config(vocab_size=len(tok), hidden_size=64, intermediate_size=128, num_hidden_layers=4, num_attention_heads=4, num_key_value_heads=2, head_dim=16, eos_token_id=tok.eos_token_id, pad_token_id=tok.pad_token_id))
    type_ = torch.float32
else:
    type_ = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float32
    tok = AutoTokenizer.from_pretrained(o.modele); m = AutoModelForCausalLM.from_pretrained(o.modele, dtype=type_)
if tok.pad_token_id is None: tok.pad_token = tok.eos_token
FIN = "<|im_end|>" if "<|im_end|>" in tok.get_vocab() else tok.eos_token
m.config.use_cache = False
m = get_peft_model(m, LoraConfig(r=o.rang, lora_alpha=2 * o.rang, lora_dropout=.05, target_modules="all-linear", task_type="CAUSAL_LM")).to(appareil); m.print_trainable_parameters()
for p in m.parameters():
    if p.requires_grad: p.data = p.data.float()  # les petites matrices s'entrainent en pleine precision
print("type", type_, "| familles de couches adaptees :", sorted({n.split(".lora_A")[0].split(".")[-1] for n, _ in m.named_parameters() if ".lora_A" in n}))

def coder(x):
    q = tok(invite(tok, x["message"], x["attente"]), add_special_tokens=False)["input_ids"]; r = tok(json.dumps(x["reponse"], ensure_ascii=False) + FIN, add_special_tokens=False)["input_ids"]
    return q + r, [-100] * len(q) + r  # seule la reponse compte dans l'erreur
trop = 0
def paquet(L):
    global trop
    C = [coder(x) for x in L]; trop += sum(len(c[0]) > o.long for c in C); C = [c for c in C if len(c[0]) <= o.long] or [([tok.pad_token_id], [-100])]; n = max(len(c[0]) for c in C)
    f = lambda i, v: torch.tensor([c[i] + [v] * (n - len(c[i])) for c in C], device=appareil)
    return dict(input_ids=f(0, tok.pad_token_id), labels=f(1, -100), attention_mask=torch.tensor([[1] * len(c[0]) + [0] * (n - len(c[0])) for c in C], device=appareil))
def passe(L):
    with torch.autocast(appareil, dtype=type_, enabled=type_ != torch.float32): return m(**paquet(L)).loss
def erreur():
    m.eval()
    with torch.no_grad(): v = [passe(V[i:i + o.lot]).item() for i in range(0, min(len(V), 200), o.lot)]
    m.train(); return sum(v) / len(v)

lentes = {"linear_attention"} & set(getattr(m.config, "layer_types", None) or [])
if lentes and not o.a_blanc: print("ATTENTION : ce modele a des couches a attention lineaire. Sans flash-linear-attention et causal-conv1d (donc sous WSL2), l'entrainement sera extremement lent.")
P = o.pas or int(len(E) * o.epoques / (o.lot * o.cumul)); opt = torch.optim.AdamW([p for p in m.parameters() if p.requires_grad], lr=o.taux, weight_decay=.01)
sch = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1, (s + 1) / max(1, P * .05)) * (.05 + .95 * (1 + math.cos(math.pi * min(1, s / P))) / 2))
S = ICI / "sorties" / o.nom; S.mkdir(parents=True, exist_ok=True); J = []; t0 = time.time(); ordre = []; m.train()
for s in range(P):
    for _ in range(o.cumul):
        if len(ordre) < o.lot: ordre = random.sample(range(len(E)), len(E))
        L = [E[ordre.pop()] for _ in range(o.lot)]
        try: l = passe(L)
        except torch.cuda.OutOfMemoryError: raise SystemExit(f"Memoire de la carte pleine. Relance avec --lot {max(1, o.lot // 2)} --cumul {o.cumul * 2}")
        if not torch.isfinite(l): raise SystemExit(f"Erreur infinie au pas {s} : baisse --taux")
        (l / o.cumul).backward()
    torch.nn.utils.clip_grad_norm_([p for p in m.parameters() if p.requires_grad], 1.); opt.step(); sch.step(); opt.zero_grad(set_to_none=True)
    if s % max(1, P // 40) == 0 or s == P - 1:
        d = dict(pas=s, erreur=round(l.item(), 4), reglage=round(erreur(), 4) if s % max(1, P // 8) == 0 or s == P - 1 else None, secondes=round(time.time() - t0)); J.append(d); print(d, f"sur {P}", flush=True)
m = m.merge_and_unload(); m.config.use_cache = True; m.save_pretrained(S); tok.save_pretrained(S)
(S / "journal.json").write_text(json.dumps(dict(reglages=vars(o), type=str(type_), carte=torch.cuda.get_device_name() if carte else None, memoire_max_go=round(torch.cuda.max_memory_allocated() / 2**30, 1) if carte else None, exemples_trop_longs=trop, courbe=J), indent=1, ensure_ascii=False), "utf8")
print("Enregistre dans", S)
