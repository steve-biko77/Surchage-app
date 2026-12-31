import "./world-viewport.css";
import "./journey.css";
import "./cinematic.css";
import "./filaments.css";
import "./flow.css";
import "lenis/dist/lenis.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Lobby — Productivity", description: "Ton espace de jeu personnel et ta progression." };

import Link from "next/link";
import {
  disciplinesRepository,
  joursValidesRepository,
  notesJourRepository,
  objectifsRepository,
  tachesRepository,
} from "@/lib/adapters/repositories";
import {
  calculerStreak,
  decalerDate,
  enumererDates,
  heureLocaleParis,
  todayISO,
} from "@/lib/domain/services";
import { Acolyte } from "@/components/rituel/Acolyte";
import LobbyMissionList from "@/components/LobbyMissionList";
import LobbySkillTree from "@/components/LobbySkillTree";
import LobbyWorld from "@/components/LobbyWorld";
import BoutonAgent from "@/components/agent/BoutonAgent";
import LobbyJourney from "@/components/LobbyJourney";
import { DisciplineGlyph, disciplineColor } from "@/components/DisciplineGlyph";
import { dependancesRepository } from "@/lib/adapters/dependances";
import { classerQuetes } from "@/lib/domain/quetes";
import { prerequisNonTermines } from "@/lib/domain/dependances";
import { cheminObjectifs, disciplineDuParcours, appartientAuParcours } from "@/lib/domain/parcours";
import { lireEvenementsCalendarDuJour } from "@/lib/google/calendar";
import {
  IconBook,
  IconChart,
  IconClock,
  IconCompass,
  IconFlame,
  IconTarget,
  IconWeek,
} from "@/components/icons";

type Tache = Awaited<ReturnType<typeof tachesRepository.parDate>>[number];
type Objectif = Awaited<ReturnType<typeof objectifsRepository.all>>[number];

function progressionObjectif(objectif: Objectif): number | null {
  if (objectif.type === "temps" && objectif.heuresCible && objectif.heuresCible > 0) {
    return Math.min(100, Math.round((objectif.minutesInvesties / (objectif.heuresCible * 60)) * 100));
  }
  if (
    objectif.type === "metrique" &&
    objectif.valeurDepart !== null &&
    objectif.valeurCible !== null &&
    objectif.valeurActuelle !== null &&
    objectif.valeurCible !== objectif.valeurDepart
  ) {
    const sens = objectif.sens === "decroissant" ? -1 : 1;
    const progression =
      ((objectif.valeurActuelle - objectif.valeurDepart) * sens) /
      ((objectif.valeurCible - objectif.valeurDepart) * sens);
    return Math.max(0, Math.min(100, Math.round(progression * 100)));
  }
  return null;
}

function heureAccueil(heure: number): string {
  if (heure < 11) return "Bonjour";
  if (heure < 18) return "Bon après-midi";
  return "Bonsoir";
}

function labelDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", options);
}

function graphiqueSemaine(jours: Array<{ date: string; ratio: number; actif: boolean }>) {
  const points = jours.map((jour, index) => {
    const x = 20 + index * 73;
    const y = 110 - jour.ratio * 0.82;
    return { ...jour, x, y };
  });
  const ligne = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ");
  const aire = `${ligne} L${points[points.length - 1]?.x ?? 531} 116 L${points[0]?.x ?? 20} 116 Z`;
  return { points, ligne, aire };
}

export default async function LobbyPage() {
  const today = todayISO();
  const start = decalerDate(today, -6);
  const weekDates = enumererDates(start, today);
  const nowHour = heureLocaleParis();

  // Lecture seule : le lobby ne matérialise pas les récurrences et n'écrit
  // aucune validation à l'ouverture de la page.
  const [
    duJour,
    enRetard,
    objectifs,
    disciplines,
    tachesSemaine,
    datesDisciplines,
    notesRecentes,
    historiqueDisciplines,
    disciplinesDuJour,
    toutesTaches,
    dependances,
  ] = await Promise.all([
      tachesRepository.parDate(today),
      tachesRepository.reporteesAvant(today),
      objectifsRepository.all(),
      disciplinesRepository.all(),
      tachesRepository.entreDates(start, today),
      joursValidesRepository.datesValideesDepuis(start),
      notesJourRepository.recentes(3),
      joursValidesRepository.datesValideesDepuis(decalerDate(today, -400)),
      joursValidesRepository.disciplinesValideesLe(today),
      tachesRepository.toutes(),
      dependancesRepository.all("tache"),
    ]);

  // Les rendez-vous Google sont lus à la demande, sans stockage local. Une
  // connexion absente ou expirée ne doit pas rendre le lobby inaccessible.
  let evenementsGoogle: Awaited<ReturnType<typeof lireEvenementsCalendarDuJour>> = [];
  let agendaGoogleDisponible = true;
  try {
    evenementsGoogle = await lireEvenementsCalendarDuJour(today);
  } catch {
    agendaGoogleDisponible = false;
  }

  const disciplineParId = new Map(disciplines.map((discipline) => [discipline.id, discipline]));
  const objectifParId = new Map(objectifs.map((objectif) => [objectif.id, objectif]));
  const tacheParId = new Map(toutesTaches.map((tache) => [tache.id, tache]));
  const faitesIds = new Set(toutesTaches.filter((tache) => tache.fait).map((tache) => tache.id));
  const blocages = (id: string) => prerequisNonTermines(id, dependances, faitesIds).map((prerequis) => tacheParId.get(prerequis)?.texte ?? "Étape liée");
  const activesDisciplines = new Set(disciplinesDuJour);
  const branchesCompetences = await Promise.all(disciplines.map(async (discipline) => {
    const validations = await joursValidesRepository.parDiscipline(discipline.id);
    const missionsLiees = toutesTaches.filter((tache) => {
      return disciplineDuParcours(tache, objectifs) === discipline.id;
    });
    const missionsActives = missionsLiees.filter((tache) => !tache.ignoree);
    const parcours = new Map<string, { id: string; nom: string; missions: Array<{ id: string; texte: string; date: string; fait: boolean; bloquants: string[] }> }>();
    for (const objectif of objectifs.filter((item) => disciplineDuParcours({ id: "", objectifId: item.id, disciplineId: null, tacheRecurrenteId: null, fait: false, ignoree: false }, objectifs) === discipline.id)) {
      parcours.set(objectif.id, { id: objectif.id, nom: objectif.nom, missions: [] });
    }
    for (const tache of missionsLiees.filter((item) => !item.ignoree)) {
      const objectif = tache.objectifId ? objectifParId.get(tache.objectifId) : null;
      const id = objectif?.id ?? `discipline-${discipline.id}`;
      const nom = objectif?.nom ?? "Quêtes de discipline";
      const route = parcours.get(id) ?? { id, nom, missions: [] };
      const bloquants = blocages(tache.id);
      route.missions.push({ id: tache.id, texte: tache.texte, date: tache.date, fait: tache.fait, bloquants });
      parcours.set(id, route);
    }
    const duJourValide = validations.find((validation) => validation.date === today);
    return {
      id: discipline.id,
      validee: !!duJourValide,
      note: duJourValide?.note ?? null,
      serie: calculerStreak(validations.map((validation) => validation.date), today),
      nom: discipline.nom,
      icone: discipline.icone,
      couleur: discipline.couleur,
      joursValides: validations.length,
      activeAujourdhui: activesDisciplines.has(discipline.id) || missionsActives.some((tache) => tache.date === today && tache.fait),
      missionsTerminees: missionsActives.filter((tache) => tache.fait).length,
      missionsTotal: missionsActives.length,
      parcours: [...parcours.values()].map((route) => ({
        ...route,
        missions: route.missions.sort((a, b) => a.date.localeCompare(b.date)),
      })),
    };
  }));
  const taches: Tache[] = [
    ...duJour,
    ...enRetard.map((tache) => ({ ...tache, date: tache.date })),
  ].filter((tache) => !tache.ignoree).sort((a, b) => {
    if (a.fait !== b.fait) return a.fait ? 1 : -1;
    return (a.heure ?? "99:99").localeCompare(b.heure ?? "99:99");
  });

  const conseilsInitiaux = classerQuetes(taches, { aujourdHui:today, objectifs, dependances, objectifPrincipalId:null, bloquee:id => blocages(id).length > 0 });
  const prochaineTache = conseilsInitiaux[0]?.tache ?? null;
  const cheminActif = cheminObjectifs(prochaineTache?.objectifId ?? null, objectifs);
  const objectifPrincipal = (cheminActif[0] && objectifParId.get(cheminActif[0].id)) ??
    objectifs.find((objectif) => tacheSemaineLiee(objectif.id, tachesSemaine)) ?? objectifs.find(o => !o.parentId) ?? null;
  const tachesObjectif = objectifPrincipal
    ? taches.filter((tache) => appartientAuParcours(tache.objectifId, objectifPrincipal.id, objectifs))
    : [];
  const objectifsProgression = objectifPrincipal ? progressionObjectif(objectifPrincipal) : null;

  const tachesAujourdhui = duJour;
  const faitesAujourdhui = tachesAujourdhui.filter((tache) => tache.fait).length;
  const conseils = classerQuetes(taches, { aujourdHui:today, objectifs, dependances, objectifPrincipalId:objectifPrincipal?.id ?? null, bloquee:id => blocages(id).length > 0 });
  const prochaineEtape = conseils.find(c => objectifPrincipal && appartientAuParcours(c.tache.objectifId, objectifPrincipal.id, objectifs))?.tache ?? null;
  const xpProchaineEtape = prochaineEtape
      ? 25 + (prochaineEtape.objectifId ? 15 : 0)
      + (prochaineEtape.disciplineId || (prochaineEtape.objectifId && objectifParId.get(prochaineEtape.objectifId)?.disciplineId) ? 10 : 0)
      + (prochaineEtape.heure ? 5 : 0)
    : 0;

  const faitsParJour = new Map<string, { total: number; faites: number }>();
  const datesActives = new Set(datesDisciplines);
  for (const tache of tachesSemaine) {
    const stats = faitsParJour.get(tache.date) ?? { total: 0, faites: 0 };
    stats.total += 1;
    if (tache.fait) {
      stats.faites += 1;
      datesActives.add(tache.date);
    }
    faitsParJour.set(tache.date, stats);
  }
  const jours = weekDates.map((date) => {
    const stats = faitsParJour.get(date);
    const ratio = stats?.total ? Math.round((stats.faites / stats.total) * 100) : 0;
    return {
      date,
      ratio,
      actif: datesActives.has(date),
      label: labelDate(date, { weekday: "short" }),
    };
  });
  const chart = graphiqueSemaine(jours);
  const joursActifs = weekDates.filter((date) => datesActives.has(date)).length;
  const serie = calculerStreak(historiqueDisciplines, today);
  const totalXP = toutesTaches.reduce((total, tache) => total + (tache.fait
    ? 25 + (tache.objectifId ? 15 : 0) + (tache.disciplineId || (tache.objectifId && objectifParId.get(tache.objectifId)?.disciplineId) ? 10 : 0) + (tache.heure ? 5 : 0)
    : 0), 0);
  const niveau = Math.floor(totalXP / 300) + 1;
  const xpNiveau = totalXP % 300;
  const titresNiveau = ["Éclaireur libre", "Faiseur de cap", "Artisan du rythme", "Bâtisseur d’élan", "Architecte de ses jours", "Pilote de son temps", "Cartographe des possibles", "Gardien de son élan", "Maître de son système", "Légende en mouvement"];
  const titrePourNiveau = (rang: number) => {
    const cycle = Math.floor((rang - 1) / titresNiveau.length) + 1;
    const titre = titresNiveau[(rang - 1) % titresNiveau.length];
    return cycle === 1 ? titre : `${titre} · cycle ${cycle}`;
  };
  const titreNiveau = titrePourNiveau(niveau);
  const prochainTitre = titrePourNiveau(niveau + 1);

  const tachesHoraires = tachesAujourdhui
    .filter((tache) => tache.heure && !tache.fait)
    .sort((a, b) => (a.heure ?? "").localeCompare(b.heure ?? ""));
  const agendaJour = [
    ...evenementsGoogle.map((event) => ({
      id: `google-${event.id}`,
      heure: event.touteLaJournee ? "00:00" : event.heure,
      heureAffichee: event.heure,
      titre: event.titre,
      detail: "Agenda Google",
      type: "google" as const,
    })),
    ...tachesHoraires.map((tache) => ({
      id: `tache-${tache.id}`,
      heure: tache.heure ?? "99:99",
      heureAffichee: tache.heure ?? "",
      titre: tache.texte,
      detail: tache.disciplineId
        ? `${disciplineParId.get(tache.disciplineId)?.nom ?? "Discipline"}${tache.objectifId ? ` · ${objectifParId.get(tache.objectifId)?.nom ?? "objectif"}` : ""}`
        : tache.objectifId ? `Quête · ${objectifParId.get(tache.objectifId)?.nom ?? "objectif"}` : "Mission planifiée",
      type: "tache" as const,
    })),
  ].sort((a, b) => a.heure.localeCompare(b.heure));
  const messageGuide = prochaineTache
    ? `On peut commencer par « ${prochaineTache.texte} ». Une mission à la fois, à ton rythme.`
    : taches.length > 0
      ? "Le tableau est dégagé. Tu peux savourer l'avancée, écrire une note ou simplement te reposer."
      : "Ton espace est prêt. Pose une première mission quand tu veux; rien ne presse.";

  const heuresProgression = objectifPrincipal?.heuresCible
    ? `${Math.round((objectifPrincipal.minutesInvesties / 60) * 10) / 10} h / ${objectifPrincipal.heuresCible} h investies`
    : objectifPrincipal && objectifPrincipal.valeurActuelle !== null && objectifPrincipal.valeurCible !== null
      ? `${objectifPrincipal.valeurActuelle} / ${objectifPrincipal.valeurCible} ${objectifPrincipal.unite ?? ""}`
      : `${tachesObjectif.filter((tache) => tache.fait).length} / ${tachesObjectif.length} quêtes liées`;


  return (
    <div className="lobby-root">
      <LobbyJourney
        voyage={{ disciplines: branchesCompetences.map((b) => ({ couleur: disciplineColor(b.couleur), validee: b.validee })), progression: objectifsProgression ?? 0, missions: tachesAujourdhui.map((t) => t.fait) }}
        hero={<LobbyWorld branches={branchesCompetences} titre={titreNiveau} niveau={niveau} xp={xpNiveau}
        prochainTitre={prochainTitre} objectif={objectifPrincipal?.nom ?? null} progression={objectifsProgression}
        chemin={cheminActif.map(o => o.nom)}
        etape={prochaineEtape ? { texte: prochaineEtape.texte, date: prochaineEtape.date, xp: xpProchaineEtape } : null} />}
        objectif={<section className="lobby-main-quest" aria-labelledby="lobby-main-quest-title">
            <svg className="quete-cadran" viewBox="-100 -100 200 200" aria-hidden="true">{Array.from({ length: 60 }, (_, i) => <line key={i} data-allume={i < Math.round((objectifsProgression ?? 0) * 0.6)} x1="0" y1="-72" x2="0" y2="-92" transform={`rotate(${i * 6})`} />)}<text y="12">{objectifsProgression ?? 0}%</text></svg>
            <div className="lobby-main-quest-copy">
              <div className="lobby-chip"><span /> QUÊTE PRINCIPALE</div>
              {objectifPrincipal ? (
                <>
                  <h2 id="lobby-main-quest-title">{objectifPrincipal.nom}</h2>
                  <p>
                    {tachesObjectif.length > 0
                      ? `${tachesObjectif.filter((tache) => tache.fait).length} sur ${tachesObjectif.length} missions liées accomplies.`
                      : "Un objectif à faire avancer selon tes propres règles."}
                  </p>
                  {objectifPrincipal.disciplineId && disciplineParId.get(objectifPrincipal.disciplineId) && (
                    <span className="lobby-link-tag">
                      {disciplineParId.get(objectifPrincipal.disciplineId)?.nom && <DisciplineGlyph name={disciplineParId.get(objectifPrincipal.disciplineId)!.nom} size={15}/>} {disciplineParId.get(objectifPrincipal.disciplineId)?.nom}
                    </span>
                  )}
                  <div className="lobby-goal-progress" aria-label={objectifsProgression === null ? heuresProgression : `${objectifsProgression}%`}>
                    <div className="lobby-goal-track"><i style={{ width: `${objectifsProgression ?? (tachesObjectif.length ? Math.round((tachesObjectif.filter((tache) => tache.fait).length / tachesObjectif.length) * 100) : 0)}%` }} /></div>
                    <span>{heuresProgression}</span>
                  </div>
                  {prochaineEtape && <div className="lobby-quest-next"><span className="lobby-quest-next-signal"><i /> EN COURS</span><span><small>PROCHAINE ÉTAPE</small><strong>{prochaineEtape.texte}</strong></span><b>✦ +{xpProchaineEtape} XP</b></div>}
                  <Link className="lobby-primary-button" href="/objectifs">Continuer cette quête <span aria-hidden="true">→</span></Link>
                </>
              ) : (
                <>
                  <h2 id="lobby-main-quest-title">Tracer ton premier objectif</h2>
                  <p>Un objectif donne une direction aux missions du quotidien.</p>
                  <Link className="lobby-primary-button" href="/objectifs">Créer un objectif <span aria-hidden="true">→</span></Link>
                </>
              )}
            </div>
            <div className="lobby-rank-seal" aria-label={`${serie} jours de série discipline`}>
              <span className="lobby-seal-icon"><IconFlame /></span>
              <strong>{serie}</strong>
              <small>{serie === 1 ? "jour de discipline" : "jours de discipline"}</small>
            </div>
          </section>}
        competences={<LobbySkillTree branches={branchesCompetences} />}
        missions={<>{<section className="lobby-stats" aria-label="Progression de la journée">
            <article className="lobby-stat-card"><span className="lobby-stat-icon cristal"><img src="/icons/cristal/mission.webp" alt="" width={160} height={160} /></span><div><strong>{faitesAujourdhui}<small> / {tachesAujourdhui.length}</small></strong><span>Missions accomplies</span></div></article>
            <article className="lobby-stat-card"><span className="lobby-stat-icon cristal"><img src="/icons/cristal/flamme.webp" alt="" width={160} height={160} /></span><div><strong>{disciplinesDuJour.length}<small> / {disciplines.length}</small></strong><span>Disciplines activées</span></div></article>
            <article className="lobby-stat-card"><span className="lobby-stat-icon cristal"><img src="/icons/cristal/jour.webp" alt="" width={160} height={160} /></span><div><strong>{joursActifs}<small> / 7</small></strong><span>Jours avec un pas choisi</span></div></article>
            <article className="lobby-stat-card lobby-xp-stat"><span className="lobby-stat-icon cristal"><img src="/icons/cristal/rang.webp" alt="" width={160} height={160} /></span><div><strong>{titreNiveau}</strong><span>{xpNiveau} / 300 XP vers {prochainTitre}</span><i className="lobby-xp-stat-track" role="progressbar" aria-label={`Progression vers ${prochainTitre}`} aria-valuemin={0} aria-valuemax={300} aria-valuenow={xpNiveau}><b style={{ width: `${Math.round((xpNiveau / 300) * 100)}%` }} /></i></div></article>
          </section>}{<section className="lobby-panel lobby-missions-panel" aria-labelledby="lobby-missions-title">
            <div className="lobby-panel-heading"><div><span className="lobby-overline">TABLEAU DES MISSIONS</span><h2 id="lobby-missions-title">Aujourd'hui, à ta façon</h2></div><Link href="/jour">Toutes les tâches <span aria-hidden="true">↗</span></Link></div>
            {conseils[0] && <div className="quest-recommendation"><span>✦ QUÊTE CONSEILLÉE</span><strong>{conseils[0].tache.texte}</strong><p>{conseils[0].raisons.join(" · ")}</p></div>}
            <LobbyMissionList
              taches={[...conseils.map(c => c.tache), ...taches.filter(t => !conseils.some(c => c.tache.id === t.id))].slice(0, 5).map((tache) => ({
                id: tache.id,
                texte: tache.texte,
                date: tache.date,
                heure: tache.heure,
                fait: tache.fait,
                bloquants: blocages(tache.id),
                ignoree: tache.ignoree,
                objectif: tache.objectifId ? objectifParId.get(tache.objectifId)?.nom ?? null : null,
                discipline: tache.disciplineId
                  ? disciplineParId.get(tache.disciplineId)?.nom ?? null
                  : tache.objectifId ? disciplineParId.get(objectifParId.get(tache.objectifId)?.disciplineId ?? "")?.nom ?? null : null,
              }))}
              aujourdHui={today}

      />
            {taches.length > 5 && <Link className="lobby-more-link" href="/jour">Voir les {taches.length - 5} autres missions du jour →</Link>}
          </section>}</>}
        footer={      <div className="lobby-layout">
        <div className="lobby-main-column">
          <details className="lobby-panel lobby-chart-panel lobby-secondary-details">
            <summary><span className="lobby-overline">TON HISTOIRE, SANS NOTE NI JUGEMENT</span><strong>Les missions de la semaine</strong><small>{joursActifs} / 7 jours actifs · ouvrir le graphique</small></summary>
            <div aria-labelledby="lobby-chart-title">
            <div className="lobby-panel-heading"><div><span className="lobby-overline">TON HISTOIRE, SANS NOTE NI JUGEMENT</span><h2 id="lobby-chart-title">Les missions de la semaine</h2></div><Link href="/rapport">Rapport détaillé <span aria-hidden="true">↗</span></Link></div>
            <div className="lobby-chart-summary"><strong>{joursActifs}<span> / 7</span></strong><small>jours où tu as fait un pas pour toi</small></div>
            <div className="lobby-chart-wrap">
              <svg viewBox="0 0 550 130" role="img" aria-label="Part des tâches terminées chaque jour sur les sept derniers jours">
                <defs><linearGradient id="lobby-chart-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#9b87ff" stopOpacity=".34"/><stop offset="1" stopColor="#9b87ff" stopOpacity="0"/></linearGradient></defs>
                <path className="lobby-chart-grid" d="M20 42H530M20 78H530M20 114H530" />
                <path className="lobby-chart-area" d={chart.aire} />
                <path className="lobby-chart-line" d={chart.ligne} />
                {chart.points.map((point) => <circle key={point.date} className={point.actif ? "lobby-chart-point active" : "lobby-chart-point"} cx={point.x} cy={point.y} r="4" />)}
              </svg>
            </div>
            <div className="lobby-chart-labels">{jours.map((jour) => <span key={jour.date} className={jour.actif ? "active" : ""}>{jour.label}</span>)}</div>
            <p className="lobby-chart-note">Courbe : tâches terminées / tâches posées. Les jours sans tâche restent à zéro; le compteur d'élan inclut aussi les disciplines.</p>
            </div>
          </details>
        </div>

        <aside className="lobby-side-column" aria-label="Ton compagnon, ton agenda et tes notes">
          <section className="lobby-panel lobby-guide-panel">
            <div className="lobby-panel-heading"><div><span className="lobby-overline">TON ACOLYTE</span><h2>À tes côtés</h2></div><span className="lobby-guide-status"><i /> présent</span></div>
            <div className="lobby-guide-row"><Acolyte taille={84} humeur={taches.length > 0 && !prochaineTache ? "complet" : "attente"} couleurs={branchesCompetences.map((b) => (b.validee ? disciplineColor(b.couleur) : null))} /><div className="lobby-guide-message">{messageGuide}</div></div>
            <div className="lobby-guide-actions"><Link href={prochaineTache ? "/jour" : "/objectifs"}>{prochaineTache ? "Voir cette mission" : "Explorer mes objectifs"} <span aria-hidden="true">→</span></Link><BoutonAgent className="agent-lien">Lui parler</BoutonAgent></div>
          </section>

          <details id="lobby-agenda" className="lobby-panel lobby-secondary-details">
            <summary><span className="lobby-overline">LE PARCOURS DU JOUR</span><strong>Agenda & horaires</strong><small>{agendaJour.length} rendez-vous ou tâches planifiées</small></summary>
            <section aria-labelledby="lobby-agenda-title">
            <div className="lobby-panel-heading"><div><span className="lobby-overline">LE PARCOURS DU JOUR</span><h2 id="lobby-agenda-title">Agenda & horaires</h2></div><IconClock className="lobby-heading-icon" /></div>
            {agendaJour.length ? (
              <ol className="lobby-agenda-list">
                {agendaJour.slice(0, 6).map((item) => <li key={item.id} className={item.type === "google" ? "lobby-agenda-google" : undefined}><time>{item.heureAffichee}</time><span className="lobby-agenda-dot" /><span className="lobby-agenda-task">{item.titre}<small>{item.detail}</small></span></li>)}
              </ol>
            ) : <p className="lobby-empty-copy">Aucun rendez-vous ni mission planifiée aujourd'hui. Tes tâches sans horaire restent dans le tableau des missions.</p>}
            {!agendaGoogleDisponible && <div className="lobby-calendar-note"><IconWeek /><span>Agenda Google non connecté ou temporairement indisponible.</span><a href="/api/auth/google/start">Relier l'agenda</a></div>}
            {agendaGoogleDisponible && evenementsGoogle.length === 0 && <p className="lobby-calendar-note"><IconWeek /><span>Agenda Google synchronisé en lecture seule.</span></p>}
            </section>
          </details>

          <details className="lobby-panel lobby-secondary-details">
            <summary><span className="lobby-overline">CHRONIQUE</span><strong>Tes dernières notes</strong><small>{notesRecentes.length} note{notesRecentes.length === 1 ? "" : "s"} récente{notesRecentes.length === 1 ? "" : "s"} · ouvrir</small></summary>
            <section aria-labelledby="lobby-note-title">
            <div className="lobby-panel-heading"><div><span className="lobby-overline">CHRONIQUE</span><h2 id="lobby-note-title">Tes dernières notes</h2></div><IconBook className="lobby-heading-icon" /></div>
            {notesRecentes.length ? <div className="lobby-notes-list">{notesRecentes.map((entry) => <Link href="/journal" className="lobby-note-entry" key={entry.id}><time>{labelDate(entry.date, { day: "numeric", month: "short" })}</time><span>{entry.texte.length > 145 ? `${entry.texte.slice(0, 145).trimEnd()}…` : entry.texte}</span></Link>)}</div> : <p className="lobby-empty-copy">Aucune note pour l'instant. Ta chronique commence quand tu le décides.</p>}
            <Link className="lobby-note-link" href={notesRecentes.length ? "/journal" : "/jour"}>{notesRecentes.length ? "Ouvrir la chronique" : "Écrire quelques lignes"} <span aria-hidden="true">→</span></Link>
            </section>
          </details>

          <Link className="lobby-report-card" href="/rapport"><span className="lobby-report-icon"><IconChart /></span><span><strong>Voir ton évolution</strong><small>Des chiffres expliqués, jamais une note sur toi.</small></span><span className="lobby-report-arrow">↗</span></Link>
        </aside>
      </div>}
      />

    </div>
  );
}

function tacheSemaineLiee(objectifId: string, taches: Tache[]): boolean {
  return taches.some((tache) => tache.objectifId === objectifId);
}
