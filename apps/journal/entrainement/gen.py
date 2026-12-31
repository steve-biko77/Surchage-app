import random,re,json
R=random.Random(7)
V=[]
for l in open('verbes.txt',encoding='utf8'):
    a=l.rstrip('\n').split('|'); V.append((a[0],a[1],a[2],a[3],a[4].split(';')))
# "appele" etc. sans accents : la normalisation les retire de toute facon
NOMS="rdv dentiste;rdv coiffeur;rdv médecin;rendez-vous banque;rendez vous avec le conseiller;sport;muscu;musculation;yoga;méditation;lecture;courses;ménage;lessive;réunion avec l'équipe;réunion projet;réunion;séance de sport;footing;étirements;piscine;révision anglais;révisions;révision de maths;cours de piano;cours de guitare;cours d'anglais;entretien;entretien d'embauche;dîner chez Paul;déjeuner avec Sarah;anniversaire de Tom;apéro avec les collègues;contrôle technique;vaccin du chat;vaccin;vétérinaire;pharmacie;poubelles;vaisselle;devoirs;duolingo;trading;échecs;exam de physique;partiel de droit;kiné;ostéo;séance de kiné;pompes;20 pompes;gainage;marche;vélo;natation;boxe;danse;foot;tennis;piano;guitare;dessin;écriture;journal;compte rendu;facture edf;loyer;budget;appel avec le client;visio avec Marc;visite d'appart;livraison du canapé;garage;garderie;prière;douche froide;anglais;espagnol;code de la route;cuisine;jardinage;sieste;vitamines;arrosage des plantes;point avec le chef".split(';')
APPR="le piano;la guitare;l'espagnol;l'anglais;le japonais;l'italien;l'allemand;le chinois;l'arabe;le coréen;le portugais;la batterie;le violon;le chant;le dessin;la peinture;la photo;la cuisine;la couture;la mécanique;la programmation;python;javascript;le montage vidéo;les échecs;la comptabilité;le marketing;la bourse;le trading;l'investissement;le surf;le ski;la boxe;la natation;la danse;la poterie;le jardinage;la menuiserie;la langue des signes;l'histoire de France;la philosophie;la photographie;le dj;le solfège;la calligraphie;l'électronique;excel;photoshop;blender;la 3D".split(';')
APPRA="nager;coder;cuisiner;dessiner;conduire;danser;chanter;jouer du piano;jouer de la guitare;jouer aux échecs;gérer mon argent;investir;coudre;parler anglais;parler espagnol;programmer;méditer;surfer;skier;tricoter;monter des vidéos;négocier;mieux dormir;dire non;m'organiser;parler en public;bricoler;faire du pain".split(';')
PROJ="passer le permis;passer le permis moto;passer le bac;perdre 5 kilos;perdre 10 kg;perdre du poids;prendre du muscle;arrêter de fumer;arrêter le sucre;arrêter de procrastiner;courir un marathon;courir 10 km;courir un semi marathon;écrire un livre;écrire un roman;créer mon entreprise;monter ma boîte;monter ma boîte de livraison;monter une entreprise;monter un business;ouvrir un restaurant;ouvrir ma boutique;être bilingue en anglais;avoir de meilleures notes;lancer ma boîte;lancer mon site;créer une appli;trouver un job;trouver un stage;trouver un appartement;déménager;économiser 1000 euros;mettre de l'argent de côté;acheter une maison;voyager au japon;faire le tour du monde;devenir développeur;devenir bilingue;reprendre mes études;changer de travail;obtenir mon diplôme;réussir mon examen;avoir le toeic;lire plus;lire 20 livres;mieux manger;être plus organisé;me remettre au sport;me remettre à la guitare;me remettre à l'anglais;me mettre à la course à pied;me mettre au yoga;me mettre à la méditation;me lancer dans la photo;me muscler;apprendre par coeur le Coran;avoir mon brevet;maîtriser excel;progresser en maths;progresser aux échecs;m'améliorer en anglais;gagner en confiance;rembourser mon prêt".split(';')
IDEES="une appli pour les chats;une chaîne youtube;un podcast sur le sport;un café solidaire;organiser un voyage en Italie;organiser un week-end surprise;un site pour vendre mes dessins;un jeu de cartes;un livre de recettes de famille;une appli de covoiturage;faire un potager sur le balcon;créer un club de lecture;un court métrage;une boutique en ligne;proposer des cours en ligne;un carnet de voyage;repeindre le salon en vert;un tournoi d'échecs;lancer une newsletter;faire une série de vidéos;un tatouage;un blog sur la cuisine;une cabane au fond du jardin;ouvrir un food truck;un album photo pour mamie;une appli qui range les photos;un escape game maison".split(';')
JOURS="lundi mardi mercredi jeudi vendredi samedi dimanche".split()
MOIS="janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()
def heure():
    h=R.randint(6,22); return R.choice([f"{h}h",f"{h}h30",f"{h}h15",f"{h}h45",f"{h} h",f"{h}:30",f"{h}:00",f"{h} heures"])
def quand_h(): return R.choice([f"à {heure()}",heure(),f"vers {heure()}",f"pour {heure()}","à midi",f"avant {heure()}"])
def quand():
    j=R.choice(JOURS)
    x=R.choice(["demain","demain","demain matin","demain soir","demain après-midi","ce soir","ce matin","cet après-midi","cet aprem","aujourd'hui","après-demain",j,j,j+" matin",j+" soir",j+" prochain","la semaine prochaine","ce week-end","le week-end prochain","dans 3 jours","dans deux jours","dans une semaine",f"le {R.randint(1,31)}",f"le {R.randint(1,31)} {R.choice(MOIS)}",f"avant {j}",f"pour {j}",f"avant le {R.randint(1,31)} {R.choice(MOIS)}",f"d'ici {j}","avant ce soir","tout à l'heure","dès demain","le mois prochain",f"le {R.randint(1,28)}/{R.randint(1,12)}","avant la fin de la semaine","plus tard","cette semaine","maintenant","demain à la première heure"])
    return x+(" "+quand_h() if R.random()<.3 else "")
def recur():
    if R.random()<.05: return R.choice(["tous les jours","tous les matins"])+" sauf le "+R.choice(["week-end","dimanche"])
    a,b=R.sample(JOURS,2); c=R.choice([x for x in JOURS if x not in(a,b)])
    x=R.choice(["tous les jours","tous les jours","chaque jour","tous les matins","chaque matin","tous les soirs","chaque soir",f"tous les {a}s",f"chaque {a}",f"tous les {a}s et {b}s",f"tous les {a}s et les {b}s",f"le {a} et le {b}",f"{a} {b} {c}",f"{a}, {b} et {c}",f"chaque {a} et {b}","en semaine","tous les week-ends","chaque week-end","3 fois par semaine","deux fois par semaine","2 fois par semaine","une fois par semaine","chaque semaine","toutes les semaines","quotidiennement","le matin tous les jours","le soir tous les jours",f"chaque {a} soir",f"tous les {a}s matin","du lundi au vendredi"])
    return x+(" "+quand_h() if R.random()<.35 else "")
def duree(): return R.choice(["10 min","15 min","20 minutes","30 min","une heure","1h","2h","45 min","une demi heure","5 minutes"])
def W(s): return [(s,'W')]
def O(s): return [(s,'O')] if s else []
def vb(): return R.choice(V)
def obj(v,neuf=False): return R.choice(v[4])
def join(a,b):
    x=(a+" "+b).strip()
    if b and R.random()<.10: x+=" "+R.choice(["à mon prof","à ma soeur","à mon patron","avec Paul","avec ma mère","pour le travail","pour l'école","du voisin","de Sarah","pour mamie","de mon père","au bureau","avec les enfants","pour Noël","à la maison"])
    return x
def refl(inf): return inf.replace("s'entraîner","m'entraîner")
def act_inf():
    if R.random()<.12: return R.choice(["faire "+x for x in ["du piano","de la guitare","du dessin","du vélo","de la marche","de la natation","du jardinage","de la méditation","mon anglais","mon duolingo","mon trading"]])
    v=vb(); return join(refl(v[0]),obj(v))
def act_conj(k):
    v=vb(); return v,join(v[k],obj(v))
def el(lead,act): # elision
    voy=act[0].lower() in "aeiouhéèêyàâ" and not act.startswith(("huit",))
    if voy and re.search(r"\b(que je|de|je)$",lead): return lead[:-1]+"'"+act, True
    return lead+" "+act, False
LT_INF=["je dois","je dois","il faut","faut","faut que je pense à","il me reste à","j'ai à","je vais","penser à","ne pas oublier de","n'oublie pas de","rappelle moi de","il va falloir","il faudrait","j'aimerais","je compte","je veux","pense à me rappeler de","ajoute","ajoute une tâche","note","crée une tâche pour","je devrais","j'ai besoin de","il faut absolument","j'ai prévu de","mets","j'ai oublié de","je pense","on doit","et aussi","aussi","ensuite je dois","après faut","et il faut","je vais devoir","tâche :","à faire :","oublie pas de","faut pas que j'oublie de","oublier pas de","je dois encore","j'aurais dû","on m'a demandé de","ma mère m'a demandé de","il faut surtout","je dois absolument","","","","","",""]
LT_CONJ=["il faut que je","faut que je","il faudrait que je","faudrait que je","il va falloir que je","faut absolument que je"]
COURSES="pain;lait;oeufs;beurre;riz;pâtes;tomates;fromage;café;sucre;eau;poulet;yaourts;pommes;bananes;lessive;shampoing;couches;croquettes;farine;huile;papier toilette;jus;salade;thon;céréales".split(";")
def futur():
    v=R.choice([x for x in V if " " not in x[0]]); o=obj(v)
    if R.random()<.6: a=join(v[2],o); L="j'" if a[0] in "aeiouéêh" else "je "
    else:
        i=refl(v[0]); a=join(i,o); L="je vais "
    return ([(L,'O',1)] if L=="j'" else O(L.strip()))+[(a,'T')]
def todo():
    r=R.random(); out=[]
    if R.random()<.07:
        k=R.sample(COURSES,R.randint(2,5)); t=" ".join(k[:-1])+R.choice([" et "," "])+k[-1]
        return O(R.choice(["faut","je dois","","il faut","penser à","pense à"]))+[("acheter "+t,'T')]
    if R.random()<.05:
        v=R.choice([x for x in V if not x[0].startswith(("me ","m'","s'")) and " " not in x[0]]); i=v[0]
        return O(R.choice(["il me reste à","je dois","il faut","faut encore","reste plus qu'à","je dois encore"]))+[(("l'" if i[0] in "aeiouéêh" else R.choice(["le ","la ","les "]))+i,'T')]
    if r<.62:
        a=act_inf(); L=R.choice(LT_INF)
        if L.endswith(" de"):
            t,e=el(L,a)
            if e: out=[(L[:-1]+"'",'O',1),(a,'T')]
            else: out=O(L)+[(a,'T')]
        else: out=O(L)+[(a,'T')]
    elif r<.80:
        L=R.choice(LT_CONJ); v,a=act_conj(3)
        t,e=el(L,a); out=([(L[:-1]+"'",'O',1)] if e else O(L))+[(a,'T')]
    else:
        out=O(R.choice(["","","","","ajoute","note","j'ai","il y a","mets","faut","prévoir","et","n'oublie pas","oublie pas","oublier pas","pense à","j'ai un","j'ai une","j'ai"]))+[(R.choice(NOMS),'T')]
    if R.random()<.12: out+= [(duree(),'T+')]
    return out
def pose(s,w):
    if w is None: return s
    return W(w)+s if R.random()<.35 else s+W(w)
def tdate():
    if R.random()<.13: return pose(futur(),quand())
    x=tdate0()
    if R.random()<.05: x=x+O(R.choice(["sinon c'est mort","c'est urgent","vraiment","sans faute","si j'ai le temps","je le ferai après","mais j'ai oublié","c'est important","stp","ça traîne","mais j'ai la flemme"]))
    return x
def tdate0(): return pose(todo(),quand() if R.random()<.55 else (quand_h() if R.random()<.2 else None))
def trec(): return pose(todo(),recur())
ETRE={"allé","passé","sorti","levé","couché","m'inscrire"}
def done(first=True):
    r=R.random()
    if r<.1:
        n=R.choice(NOMS); return R.choice([[(n,'F'),("c'est fait",'O')],[(n,'F'),("fait",'O')],[("c'est fait pour",'O'),(n,'F')],[("c'est bon pour",'O'),(n,'F')],[(n,'F'),("c'est bon",'O')],[("j'ai fait mon",'O'),(n,'F')],[("j'ai coché",'O'),(n,'F')],[("fini",'O'),(n,'F')]])
    if r<.2:
        v=vb(); o=R.choice([x for x in v[4] if x] or ["ça"]); o=re.sub(r"^(le|la|les|mon|ma|mes|du|des) ","",o)
        return R.choice([[("c'est fait pour",'O'),(o,'F')],[("la tâche",'O'),(o,'F'),("est faite",'O')],[("pour",'O'),(o,'F'),("c'est réglé",'O')],[("c'est bon pour",'O'),(o,'F')]])
    if r<.27:
        a=act_inf(); return O(R.choice(["j'ai commencé par","j'ai réussi à","j'ai pu","j'ai enfin réussi à","j'ai pris le temps de","j'ai fini de","je viens de","j'ai commencé à"]))+[(a,'F')]
    if r<.32:
        v=vb(); o=R.choice([x for x in v[4] if x] or ["le dossier"])
        return [(o,'F'),(R.choice(["est fait","est faite","aussi","c'est fait","fini","terminé","ok"]),'O')]
    if r<.37: return O("j'ai")+[("fait "+R.choice(["1h de vélo","30 min de marche","2h de code","45 min de sport","une heure de piano","3h de code","une balade au parc","une belle balade","20 min de yoga","1h de révision","une séance de muscu","un peu de ménage","2 heures de maths","15 min de lecture"]),'F')]
    v=vb(); pp=v[1]; o=obj(v); a=join(pp,o)
    if v[0].split(" ")[0].endswith("er") and " " not in v[0] and R.random()<.16: a=join(v[0],o)
    if R.random()<.05: a=a+" "+R.choice(["un peu","à moitié"])
    if R.random()<.04: v=V[0]; a="été "+R.choice(["au sport","à la salle","à la poste","chez le médecin","à la banque","au marché","courir"]); pp="ete"
    adv=R.choice(["","","","","","","","tout ","un peu ","trop ","enfin ","bien ","déjà ","quand même ","aussi ","vite "])
    if v[0].startswith(("me ","m'","s'")): L="je me suis"
    elif pp in("allé",) : L="je suis"
    elif pp in("passé","sorti") and re.match(r"(à|au|chez|voir|marcher)",o or "x"): L="je suis"
    else: L="j'ai"
    if L=="je me suis" and R.random()<.3: L="je me suis"
    lead=(L+" "+adv).strip()
    if not first and R.random()<.4: lead=adv.strip()
    s=O(lead)+[(a,'F')]
    if R.random()<.12: s+=O(R.choice(["pendant 2h","pendant une heure","pendant 30 min","toute l'après-midi","toute la matinée","avec Paul","avec ma soeur"]))
    if R.random()<.3 and first: s=pose(s,R.choice(["ce matin","aujourd'hui","hier","hier soir","tout à l'heure","cet après-midi","à midi","ce midi","dans la matinée","lundi","ce week-end"]))
    return s
def proj():
    r=R.random()
    if r<.42: a="apprendre "+R.choice(APPR)
    elif r<.62: a="apprendre à "+R.choice(APPRA)
    else: a=R.choice(PROJ)
    if r>=.62 and R.random()<.15: a="savoir "+R.choice(APPRA)
    L=R.choice(["je veux","je veux","je voudrais","j'aimerais","j'aimerais bien","je dois","je souhaite","j'ai envie de","mon objectif c'est de","mon but est de","je rêve de","il faut que j'arrive à","j'ai décidé de","je compte","un jour je veux","cette année je veux","","","objectif :","nouvel objectif","je me lance :","j'ai pour projet de","je veux vraiment","il faudrait que je pense à"])
    if L.endswith(" de") and a[0] in "aeiouéêh": s=[(L[:-1]+"'",'O',1),(a,'P')]
    else: s=O(L)+[(a,'P')]
    if r>.62 and a.startswith("me ") and R.random()<.5:
        m={"me remettre":"me remette","me mettre":"me mette","me lancer":"me lance","me muscler":"me muscle"}
        for k,x in m.items():
            if a.startswith(k): s=O(R.choice(LT_CONJ))+[(a.replace(k,x),'P')]
    if R.random()<.25: s+=W(R.choice(["cette année","d'ici juin","en un an","avant l'été","d'ici la fin de l'année","en 6 mois","en 2027","rapidement","pour de bon","avant mes 30 ans"]))
    return s
def idee():
    L=R.choice(["idée :","idée","une idée :","j'ai une idée :","j'ai eu une idée","petite idée :","nouvelle idée :","et si je faisais","ce serait cool de faire","je pense à","ça serait bien","un jour j'aimerais faire","idée en vrac :","idée de cadeau :","idée de vidéo :","idée d'appli :","note une idée :","une idée comme ça :","et pourquoi pas","je réfléchis à","garde cette idée :"])
    x=R.choice(IDEES)
    if R.random()<.3: x=R.choice(['une appli','un site','un jeu','une vidéo','un carnet','un outil','un podcast','un livre'])+' pour '+R.choice([act_inf(),'apprendre '+R.choice(APPR),R.choice(PROJ),'les '+R.choice(['étudiants','enfants','sportifs','voyageurs'])])
    return O(L)+[(x,'I')]+(O(R.choice(["un jour","peut-être","plus tard"])) if R.random()<.2 else [])
BLA="il a plu toute la journée;c'était trop bien;j'étais fatigué;je suis crevé;bonne journée;grosse journée;journée de merde;journée de merde franchement;journée pourrie;j'ai raté le train;j'ai raté mon examen;j'ai perdu mes clés;j'ai oublié mon sac;je vais dormir;je vais dormir bonne nuit;j'ai fait que dormir;c'est nul;j'en ai marre;journée compliquée;bof journée;je me sens bien;je suis content de moi;j'ai mal dormi;je dors mal en ce moment;j'ai rien fait;j'ai mangé avec Paul;j'ai mangé une pizza;on a bien rigolé;il faisait super beau;j'ai croisé un vieil ami;mon frère est passé à la maison;ma soeur a eu son permis;Marc a appelé la banque;ma mère a fait les courses;Julie a fini son livre;j'ai passé une super soirée;j'ai glandé;j'ai trop procrastiné;je suis un peu stressé;je suis motivé;j'ai eu mal à la tête;le train avait du retard;mon train est à 9h;le magasin était fermé;c'était long;ça m'a fait du bien;je suis fier;je sais pas trop quoi dire;tout va bien;rien de spécial;il y avait du monde;j'ai vu un bon film;j'ai regardé une série;on a parlé de tout et de rien;le prof était absent;j'ai eu une bonne note;mon chef était de mauvaise humeur;j'étais chez mes parents;j'ai passé la journée avec ma famille;on va chez mamie dimanche;il fait froid;je me suis réveillé tard;je me suis bien amusé;la réunion était longue;c'était galère;j'ai raté mon bus;mon ordi rame;le bébé a pleuré;c'est dur en ce moment;j'aime bien ce quartier;je suis crevé aujourd'hui;je suis fatigué aujourd'hui;grosse journée;j'ai vu Paul;on a parlé de son projet;on a discuté longtemps;j'ai vu Sarah on a rigolé;c'était chargé;je le ferai plus tard;je le ferai demain;je m'en occupe après;c'est chaud;j'avoue;je suis en retard sur tout;j'ai mangé;j'ai mangé chez ma mère;ma mère m'a appelé;on est allés au ciné;je suis resté au lit".split(';')
def neg():
    v=vb(); o=obj(v); a=join(v[1],o)
    return O(R.choice([f"j'ai pas {a}",f"je n'ai pas {a}",f"j'ai pas eu le temps de {join(refl(v[0]),o)}",f"je n'ai pas eu le temps de {join(refl(v[0]),o)}",f"j'ai pas réussi à {join(refl(v[0]),o)}",f"j'ai pas encore {a}",f"je n'ai toujours pas {a}",f"j'ai la flemme de {join(refl(v[0]),o)}",f"pas eu le courage de {join(refl(v[0]),o)}",f"j'ai pas eu la force de {join(refl(v[0]),o)}",f"pas eu le temps de {join(refl(v[0]),o)}",f"j'ai même pas {a}",f"j'ai pas pu {join(refl(v[0]),o)}",f"pas {a}",f"je n'ai pas fait {R.choice(['le sport','ma séance','le ménage','mes devoirs'])}"]))
def autre():
    v=vb(); q=R.choice(["Marc","ma mère","mon frère","Julie","mon père","le voisin","Sarah","mon collègue","elle","il","on m'","ils"]); 
    return O(f"{q} a {join(v[1],obj(v))}" if q not in("on m'","ils") else f"{'on m a' if q!='ils' else 'ils ont'} {join(v[1],obj(v))}")
SAL="salut;bonjour;hello;coucou;yo;merci;merci beaucoup;ok;ok super;d'accord;parfait;cool;ça va;comment tu vas;bonne nuit;à demain;oui;non;nickel;top;super;bonjour toi;salut toi ça va;lol;test;bien joué;t'es le meilleur;bonsoir;hey;génial merci;c'est tout;rien d'autre;ça marche".split(';')
def corrige():
    x=R.choice([quand(),quand_h(),recur(),quand(),duree()])
    L=R.choice(["non plutôt","plutôt","finalement","en fait","non","mets la","mets le","mets ça","décale à","décale la à","déplace la","change pour","non c'est","plutot","c'est plutôt","enfin non","mets la première","mets la deuxième","mets la dernière","pas aujourd'hui mais","repousse","reporte à","et","","fais le","à faire","je voulais dire","c'était pour","non pas demain","rappelle le moi","nan mets","nan plutôt","nan","mets le","non mets le","bouge la à","avance la à","non mets"])
    if L in("",): return W(x) if R.random()<.5 else O("alors")+W(x)
    return O(L)+W(x)+(O(R.choice(["stp","s'il te plait","c'est mieux"])) if R.random()<.12 else [])
def retire():
    v=vb(); o=R.choice([x for x in v[4] if x] or ["ça"]); o=re.sub(r"^(le|la|les|mon|ma|mes|du|des|un|une) ","",o)
    x=R.choice(["la dernière","la première","la deuxième","la 2","le dernier","ça","tout","les deux","cette tâche","la tâche "+o,o,"la tâche "+R.choice(NOMS),"le "+R.choice(NOMS),"celle du "+R.choice(NOMS),"la routine "+R.choice(NOMS)])
    return O(R.choice(["enlève","supprime","annule","retire","efface","vire","laisse tomber","oublie","pas besoin de","je veux plus","enleve","supprimer","annuler"])+" "+x)
def question():
    return O(R.choice(["qu'est-ce que j'ai à faire","j'ai quoi à faire","il me reste quoi","il me reste quoi à faire","c'est quoi mon programme","quoi de prévu","qu'est ce qui est prévu","est ce que j'ai quelque chose","j'ai quelque chose","est-ce que j'ai fait mon sport","est ce que j'ai payé le loyer","combien de tâches il me reste","montre moi mes tâches","quelles sont mes tâches","par quoi je commence","je commence par quoi","où j'en suis","j'en suis où","tu peux faire quoi","tu sais faire quoi","comment ça marche","qu'est ce que j'ai fait","j'ai fait quoi","liste mes routines","mon planning","c'est quand mon rdv","quand est ce que je dois appeler la banque","est ce que j'ai fini mon rapport"]))+(W(quand()) if R.random()<.45 else [])+(O("?") if R.random()<.6 else [])
SEP=[" et "," et ",", ",", "," , "," puis "," ensuite ",". "," et puis "," après "," et après ","\n"," mais "," et aussi "," donc "]
def contenu():
    r=R.random(); n=R.choices([1,2,3,4,5],[50,27,13,6,4])[0]; parts=[]; f=True
    recit=r<.38
    for i in range(n):
        q=R.random()
        if recit: p= done(f or R.random()<.4) if q<.56 else (O(R.choice(BLA)) if q<.70 else (neg() if q<.78 else (autre() if q<.82 else tdate()))); f=False
        else: p= tdate() if q<.52 else (trec() if q<.70 else (proj() if q<.86 else (idee() if n==1 else tdate())))
        if p and p[0][0]=="" : p=p[1:]
        parts.append(p)
    # listes : une seule amorce pour plusieurs actions
    if not recit and R.random()<.18:
        k=R.randint(2,5); parts=[O(R.choice(["je dois","faut","à faire :","aujourd'hui je dois","demain je dois","","","liste :","il faut"]))+[(act_inf() if R.random()<.75 else R.choice(NOMS),'T')]]+[[(act_inf() if R.random()<.75 else R.choice(NOMS),'T')] for _ in range(k-1)]
        parts[0]=[x for x in parts[0] if x[0]]
        L=parts[0]
        if L[0][1]=='O' and L[0][0].startswith(("aujourd","demain")): w,rest=L[0][0].split(" ",1); parts[0]=[(w,'W'),(rest,'O')]+L[1:]
    s=[]
    for i,p in enumerate(parts):
        if i: s.append((R.choice(SEP).strip(' ') or ",",'S'))
        s+=p
    if R.random()<.08: s=O(R.choice(["salut","bonjour","alors","bon","ok","hello","ok donc","du coup"]))+s
    return s
AB=[("aujourd'hui","ojd"),("aujourd'hui","aujourdhui"),("aujourd'hui","aujourd hui"),("après-midi","aprem"),("après-midi","après midi"),("rendez-vous","rdv"),("j'ai","jai"),("j'ai","g"),("j'ai","j ai"),("je dois","jdois"),("je vais","jvais"),("je veux","jveux"),("je suis","jsuis"),("il faut","faut"),("demain","dem1"),("demain","2main"),("tous","ts"),("tous les jours","tts les jours"),("week-end","weekend"),("week-end","we"),("est-ce","esk"),("quelque chose","qqch"),("beaucoup","bcp"),("pour","pr"),("avec","avc"),("dans","ds"),("aussi","aussi"),("qu'est-ce que","kesk"),("c'est","cest"),("c'est","c"),("minutes","mn"),("j'aimerais","jaimerais"),("j'aimerais","j'aimerai"),("je me suis","jme suis"),("rappelle moi","rappelle-moi"),("n'oublie","noublie"),("faut que je","fo que je"),("faut que","fautque"),("que j'","qeu j"),("que j'","que j"),("que je","qeu je"),("que je","que jdois"),("j'ai été","jai ete"),("je me suis","je mesuis"),("puis","pui"),("après","apre"),("oublie pas","oubli pas"),("demain","demian"),("je dois","je doit"),("je dois","jdoit"),("apprendre","aprendre"),("appeler","apeler"),("rappelle","rappele"),("pour","pr"),("commencé","commencer"),("fini","finis"),("fait","fais"),("c'était","cetait"),("vraiment","vrmt"),("aujourd'hui","ajd"),("aujourd'hui","auj")]
CL="azertyuiopqsdfghjklmwxcvbn"
def bruit(w,p):
    if len(w)<4 or R.random()>p or re.search(r"\d",w): return w
    i=R.randrange(1,len(w)-1); k=R.random(); 
    if k<.3: return w[:i]+w[i+1:]
    if k<.55: return w[:i]+w[i+1]+w[i]+w[i+2:]
    if k<.75: return w[:i]+w[i]+w[i:]
    c=w[i]; q=CL.find(c.lower()); 
    return w if q<0 else w[:i]+CL[max(0,min(25,q+R.choice([-1,1])))]+w[i+1:]
TOK=re.compile(r"\d+\s?[h:]\s?\d*(?![a-z])|\d+|[^\W\d_]+|[^\w\s]")
import unicodedata
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('œ','oe').replace('’',"'")) if unicodedata.category(c)!='Mn')
def jetons(s): return [m.group().replace(' ','') for m in TOK.finditer(norm(s))]
def exemple():
    q=R.random()
    if q<.70: s,i=contenu(),'contenu'
    elif q<.79: s,i=corrige(),'corrige'
    elif q<.84: s,i=retire(),'retire'
    elif q<.90: s,i=question(),'question'
    else:
        s=O(R.choice(SAL)) if R.random()<.45 else sum([O(x)+([(',','S')] if R.random()<.6 else [(' et ','S')]) for x in R.sample(BLA,R.randint(1,3))],[])[:-1]; i='rien'
        if R.random()<.15: s=neg() if R.random()<.6 else autre()
    pt=R.choice([0,0,.05,.14]); ab=R.random()<.4; attend=''; tk=[];tg=[];prev=None
    for seg in s:
        t,l=seg[0],seg[1]
        if ab:
            for a,b in AB:
                if a in t and R.random()<.45: t=t.replace(a,b)
        if l!='S' and R.random()<.12: t=t.replace("'"," " if R.random()<.5 else "")
        if R.random()<.15: t=t.replace("-"," ")
        t=t.strip(); 
        if attend: t=attend+t; attend=""
        if l=='O' and seg is not s[-1] and R.random()<.25:
            m=re.match(r"^(.*?)\b([jmlJ])['’]?$",t)
            if m: t=m.group(1); attend=m.group(2)
        ws=jetons(t); ws=[bruit(w,pt) for w in ws]
        for j,w in enumerate(ws):
            tk.append(w)
            if l in 'OS': tg.append('O')
            elif l=='W': tg.append('W')
            elif l=='T+': tg.append('IT')
            else: tg.append(('B' if j==0 else 'I')+l)
    if tk and not any(g[0]=='B' for g in tg) and i=='contenu': i='rien'
    return tk,tg,i
if __name__=="__main__":
    for _ in range(25): t,g,i=exemple(); print(i,'|',' '.join(f"{a}/{b}" if b!='O' else a for a,b in zip(t,g)))
