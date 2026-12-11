import { useState, useEffect, useMemo, type JSX } from "react";
import TableauProcess from "../../tableau/tableau-Dashboard/TableauProcess";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { getIconAllProcess, getIconEntree, getIconMobiliteInterne, getIconSortie } from "../../iconTypeProcessus/iconTypeProcessus";
import type { Process } from "../../tableau/tableau-Dashboard/Column";
import { processusService, type ProcessDetailDTO, type ProcessusDTO, } from "@/service/processusService";
import { mapProcessusToProcess } from "@/utils/processusMapper";
import { useNavigate } from "react-router-dom";
import { templateProcessusService, type TemplateProcessusDTO, } from "@/service/templateProcessusService";
import { getCurrentAgent } from "@/utils/currentAgent";

function StatCard({ description, valeur, icon }: { description: string; valeur: number; icon: JSX.Element }) {
    return (
        <Card className="w-full max-w-xs gap-0 overflow-hidden border-slate-200 bg-white py-0 shadow-sm dark:border-border dark:bg-card">
            <CardHeader className="px-5 pb-0 pt-5">
                <CardTitle className="text-sm font-medium text-slate-600 dark:text-muted-foreground">{description}</CardTitle>
            </CardHeader>
            <CardContent className="relative flex items-center justify-between px-5 pb-5 pt-3">
                <div className="relative z-10 flex w-full items-center justify-between">
                    {/* Grand nombre à gauche */}
                    <div className="flex flex-col">
                        <div className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-foreground">{valeur}</div>
                    </div>

                    {/* Icône à droite */}
                    <div className="shrink-0">
                        {icon}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function normalizeDirection(value?: string | null): string {
    return (value ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

export type TacheDashboard = {
    id: string;
    libelle: string;
    statut: string;
};

function getTachesDashboard(
    processus: ProcessusDTO,
    details: ProcessDetailDTO,
    template: TemplateProcessusDTO,
    directionUtilisateur: string
): TacheDashboard[] {
    const ordreStatut = (statut: string) => {
        if (statut === "enCours") return 1;
        if (statut === "enAttente") return 2;
        if (statut === "fait") return 3;
        return 4;
    };

    const groupesCourants = details.groupeTacheList
        .filter((groupe) => {
            const groupeTemplate = template.groupeTacheDTOS.find(
                (item) => item.id === groupe.templateId
            );

            if (
                !groupeTemplate ||
                groupeTemplate.statutProcessusId !== processus.statut.id
            ) {
                return false;
            }

            if (groupeTemplate.isDirectionConcernee) {
                return normalizeDirection(processus.labelleDirectionConcernee)
                    === directionUtilisateur;
            }

            return [
                groupeTemplate.codeDirection,
                groupeTemplate.libelleDirection,
            ].some(
                (direction) =>
                    normalizeDirection(direction) === directionUtilisateur
            );
        })
        .sort((a, b) => ordreStatut(a.statut) - ordreStatut(b.statut));

    return groupesCourants.flatMap((groupe) =>
        [...groupe.taches].reverse().map((tache) => ({
            id: tache.id,
            libelle: tache.libelle,
            statut: tache.statut,
        }))
    );
}

export function BodyPage() {
    const navigate = useNavigate();
    const [data, setData] = useState<Process[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Charger les données depuis l'API
    useEffect(() => {
        async function fetchData() {
            try {
                const agentConnecteId = getCurrentAgent().id;
                if (!agentConnecteId) {
                    throw new Error("Aucun agent sélectionné");
                }

                const processusData =
                    await processusService.getProcessusActifs(agentConnecteId);

                const directionUtilisateur = normalizeDirection(
                    getCurrentAgent().direction
                );

                // Sans direction connue, on ne montre aucun processus.
                // Cela évite de retomber sur "tout afficher".
                if (!directionUtilisateur) {
                    setData([]);
                    return;
                }

                // On charge chaque modèle une seule fois, même s'il est utilisé
                // par plusieurs processus actifs.
                const templateIds = [...new Set(
                    processusData
                        .map((processus) => processus.templateId)
                        .filter(Boolean)
                )];

                const templates = await Promise.all(
                    templateIds.map(async (templateId) => {
                        const template = await templateProcessusService.getTemplateById(templateId);
                        return [templateId, template] as const;
                    })
                );

                const templatesParId = new Map(templates);

                const processusVisibles = processusData.filter((processus) => {
                    const template = templatesParId.get(processus.templateId);

                    if (!template) {
                        return false;
                    }

                    return template.groupeTacheDTOS.some((groupe) => {
                        // Un groupe "direction concernée" s'adresse à la direction
                        // concernée par ce processus précis.
                        if (groupe.isDirectionConcernee) {
                            return normalizeDirection(processus.labelleDirectionConcernee)
                                === directionUtilisateur;
                        }

                        // Les autres groupes sont associés à une direction fixe.
                        return [
                            groupe.codeDirection,
                            groupe.libelleDirection,
                        ].some((directionGroupe) =>
                            normalizeDirection(directionGroupe) === directionUtilisateur
                        );
                    });
                });



                const processusAvecTaches = await Promise.all(
                    processusVisibles.map(async (processus) => {
                        const template = templatesParId.get(processus.templateId);

                        if (!template) {
                            throw new Error(
                                `Modèle introuvable pour le processus ${processus.id}`
                            );
                        }

                        const details = await processusService.getProcessusDetails(processus.id);

                        return {
                            ...mapProcessusToProcess(processus),
                            taches: getTachesDashboard(
                                processus,
                                details,
                                template,
                                directionUtilisateur
                            ),
                        };
                    })
                );

                setData(processusAvecTaches);
            } catch (err) {
                console.error('Erreur lors du chargement des données:', err);
                setError('Erreur lors du chargement des données. Veuillez réessayer.');
                setData([]);
            } finally {
                setLoading(false);
            }
        }
        fetchData()
    }, [])

    // Fonction de filtrage (identique à celle du tableau)
    const filteredData = useMemo(() => {
        if (!search) return data;

        const searchValue = search.toLowerCase().trim();

        const searchInObject = (obj: any): boolean => {
            if (obj === null || obj === undefined) return false;

            if (typeof obj === 'string') {
                return obj.toLowerCase().includes(searchValue);
            }

            if (typeof obj === 'object') {
                return Object.values(obj).some(value => {
                    if (typeof value === 'string') {
                        return value.toLowerCase().includes(searchValue);
                    }
                    if (typeof value === 'object' && value !== null) {
                        return searchInObject(value);
                    }
                    return false;
                });
            }

            return String(obj).toLowerCase().includes(searchValue);
        };


        return data.filter(row => {
            return Object.values(row).some(value => searchInObject(value));
        });
    }, [data, search]);

    //console.log("filteredData :", filteredData);

    // Calculer les statistiques basées sur les données filtrées
    const entreNombre = useMemo(() =>
        filteredData.filter(item => item.type === "entree").length,
        [filteredData]
    );

    const sortieNombre = useMemo(() =>
        filteredData.filter(item => item.type === "sortie").length,
        [filteredData]
    );

    const mobiliteNombre = useMemo(() =>
        filteredData.filter(item => item.type === "mobilite_interne").length,
        [filteredData]
    );

    return (
        <div className="flex h-full min-h-0 flex-col gap-5 bg-slate-50 p-6 lg:p-8 dark:bg-background">
            <div className="grid shrink-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard description="Processus en cours" valeur={entreNombre + sortieNombre + mobiliteNombre} icon={getIconAllProcess(() => navigate("/processus-editor"))} />
                <StatCard description="Entrée" valeur={entreNombre} icon={getIconEntree(() => navigate("/process_entree"))} />
                <StatCard description="Sortie" valeur={sortieNombre} icon={getIconSortie(() => navigate("/process_sortie"))} />
                <StatCard description="Mobilité Interne" valeur={mobiliteNombre} icon={getIconMobiliteInterne(() => navigate("/mobilite-interne"))} />
            </div>


            {loading && (
                <div className="flex items-center justify-center p-8">
                    <p>Chargement des données...</p>
                </div>
            )}

            {error && (
                <div className="flex items-center justify-center p-8 text-sm text-red-700 dark:text-red-300">
                    <p>{error}</p>
                </div>
            )}

            {!loading && !error && (
                <div className="flex w-full min-h-0 flex-1 flex-col">
                    <TableauProcess
                        data={data}
                        search={search}
                        onSearchChange={setSearch}
                        showTaches
                        showActions={false}
                    />
                </div>
            )}
        </div>
    )
}