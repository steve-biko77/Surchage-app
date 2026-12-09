export const dynamic = "force-dynamic";
import { disciplinesRepository, objectifsRepository, tachesRecurrentesRepository } from "@/lib/adapters/repositories";
import RecurrentesClient from "@/components/RecurrentesClient";

export default async function RecurrentesPage() {
  const [rows, objectifs, disciplines] = await Promise.all([
    tachesRecurrentesRepository.all(),
    objectifsRepository.all(),
    disciplinesRepository.all(),
  ]);
  const modeles = rows.map((row) => ({
    ...row,
    frequence: row.frequence as "journaliere" | "hebdomadaire",
  }));

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Récurrentes</h1>
          <p className="page-sub">
            Les modèles actifs déposent automatiquement leur tâche sur la journée concernée, sans intervention.
          </p>
        </div>
      </header>

      <RecurrentesClient
        initialModeles={modeles}
        disciplines={disciplines.map((discipline) => ({ id: discipline.id, nom: discipline.nom, icone: discipline.icone }))}
        objectifs={objectifs.map((objectif) => ({
          id: objectif.id,
          nom: objectif.nom,
          discipline: disciplines.find((discipline) => discipline.id === objectif.disciplineId)?.nom ?? null,
        }))}
      />
    </>
  );
}
