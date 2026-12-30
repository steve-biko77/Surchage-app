export const dynamic = "force-dynamic";
import { disciplinesRepository, objectifsRepository, tachesRecurrentesRepository } from "@/lib/adapters/repositories";
import RecurrentesClient from "@/components/RecurrentesClient";
import { dependancesRepository } from "@/lib/adapters/dependances";

export default async function RecurrentesPage({ searchParams }: { searchParams: Promise<{ objectif?: string }> }) {
  const { objectif: objectifParam } = await searchParams;
  const [rows, objectifs, disciplines, dependances] = await Promise.all([
    tachesRecurrentesRepository.all(),
    objectifsRepository.all(),
    disciplinesRepository.all(),
    dependancesRepository.all("recurrente"),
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
        initialObjectifId={objectifs.find(o => o.id === objectifParam)?.id ?? ""}
        initialModeles={modeles}
        dependances={dependances}
        disciplines={disciplines.map((discipline) => ({ id: discipline.id, nom: discipline.nom, icone: discipline.icone }))}
        objectifs={objectifs.map((objectif) => ({
          id: objectif.id,
          nom: objectif.nom,
          type: objectif.type,
          unite: objectif.unite,
          sens: objectif.sens,
          discipline: disciplines.find((discipline) => discipline.id === objectif.disciplineId)?.nom ?? null,
        }))}
      />
    </>
  );
}
