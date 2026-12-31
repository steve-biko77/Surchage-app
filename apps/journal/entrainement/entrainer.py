import json,base64,time,random,sys
import numpy as np, jax, jax.numpy as jnp, optax
import gen
TAGS=["O","W","BT","IT","BF","IF","BP","IP","BI","II"]; INT=["contenu","corrige","retire","question","rien"]
B=4096; D=32; H=64; L=56; K=18
def h(s):
    x=2166136261
    for c in s.encode(): x=((x^c)*16777619)&0xffffffff
    return 1+x%(B-1)
C={}
def traits(w):
    if w in C: return C[w]
    import re; w2=re.sub(r"\d","#",w); m="<"+w2+">"
    f=[h("="+w2)]+[h(m[i:i+n]) for n in(3,4) for i in range(len(m)-n+1)]
    f=(f[:K]+[0]*K)[:K]; C[w]=f; return f
def lot(n):
    X=np.zeros((n,L,K),np.int32);M=np.zeros((n,L),np.float32);Y=np.zeros((n,L),np.int32);I=np.zeros(n,np.int32)
    for i in range(n):
        while 1:
            t,g,k=gen.exemple()
            if 0<len(t): break
        t,g=t[:L],g[:L]
        for j,w in enumerate(t): X[i,j]=traits(w)
        M[i,:len(t)]=1; Y[i,:len(t)]=[TAGS.index(a) for a in g]; I[i]=INT.index(k)
    return X,M,Y,I
def init(k):
    ks=jax.random.split(k,8); g=lambda k,s,f:jax.random.normal(k,s)*f
    return dict(E=g(ks[0],(B,D),.1),c0=g(ks[1],(3,D,H),.12),b0=jnp.zeros(H),c1=g(ks[2],(3,H,H),.08),b1=jnp.zeros(H),c2=g(ks[3],(3,H,H),.08),b2=jnp.zeros(H),T=g(ks[4],(H,len(TAGS)),.1),bT=jnp.zeros(len(TAGS)),N=g(ks[5],(2*H,len(INT)),.1),bN=jnp.zeros(len(INT)))
def conv(x,w,d): 
    p=jnp.pad(x,((0,0),(d,d),(0,0))); return p[:,:-2*d]@w[0]+x@w[1]+p[:,2*d:]@w[2]
def av(p,X,M,k=None):
    on=(X>0).astype(jnp.float32); 
    if k is not None: on=on*jax.random.bernoulli(k,.88,on.shape)
    e=(p["E"][X]*on[...,None]).sum(2)/jnp.sqrt(jnp.maximum(on.sum(2),1))[...,None]*M[...,None]
    a=jax.nn.relu(conv(e,p["c0"],1)+p["b0"])*M[...,None]
    a=a+jax.nn.relu(conv(a,p["c1"],2)+p["b1"])*M[...,None]
    a=a+jax.nn.relu(conv(a,p["c2"],4)+p["b2"])*M[...,None]
    if k is not None: a=a*jax.random.bernoulli(jax.random.fold_in(k,1),.9,a.shape)/.9
    mo=a.sum(1)/M.sum(1)[:,None]; mx=a.max(1)
    return a@p["T"]+p["bT"], jnp.concatenate([mo,mx],-1)@p["N"]+p["bN"]
def perte(p,X,M,Y,I,k):
    t,n=av(p,X,M,k); a=optax.softmax_cross_entropy_with_integer_labels(t,Y); return (a*M).sum()/M.sum()+.35*optax.softmax_cross_entropy_with_integer_labels(n,I).mean()
N=int(sys.argv[1]) if len(sys.argv)>1 else 2600
op=optax.chain(optax.clip_by_global_norm(1.),optax.adamw(optax.warmup_cosine_decay_schedule(0,4e-3,200,N,1e-5),weight_decay=1e-3))
p=init(jax.random.PRNGKey(3)); s=op.init(p)
@jax.jit
def pas(p,s,X,M,Y,I,k):
    l,g=jax.value_and_grad(perte)(p,X,M,Y,I,k); u,s=op.update(g,s,p); return optax.apply_updates(p,u),s,l
t0=time.time()
for i in range(N):
    p,s,l=pas(p,s,*lot(128),jax.random.PRNGKey(i))
    if i%400==0: print(i,float(l),round(time.time()-t0),flush=True)
X,M,Y,I=lot(4000); t,n=av(p,X,M); print("jetons",float(((t.argmax(-1)==Y)*M).sum()/M.sum()),"intention",float((n.argmax(-1)==I).mean()))
out={"v":1,"B":B,"D":D,"H":H,"K":K,"tags":TAGS,"intentions":INT,"poids":{}}; o=0
for k,v in p.items():
    v=np.asarray(v); e=float(np.abs(v).max())/127 or 1.; q=np.round(v/e).astype(np.int8); out["poids"][k]={"f":list(v.shape),"e":e,"d":base64.b64encode(q.tobytes()).decode()}
verbes={}
for a in gen.V:
    inf=a[0].replace(" sur","").replace(" à","").replace("s'entraîner","m'entraîner")
    for x in a[1:4]:
        w=gen.norm(x).replace("m'","").split(" "); w=[y for y in w if y not in("me","sur","a","m","ai")]
        if w: verbes.setdefault(w[0],inf)
out["verbes"]=verbes
json.dump(out,open("../lib/agent/modele.json","w"),ensure_ascii=False,separators=(",",":")); import os; print("Ko",os.path.getsize("../lib/agent/modele.json")//1024)
