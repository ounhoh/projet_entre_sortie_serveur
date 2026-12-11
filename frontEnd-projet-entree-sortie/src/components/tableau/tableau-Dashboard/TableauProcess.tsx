import type { Process } from "./Column"
import { getColumns } from "./Column"
import { BarreRecherche } from "@/components/recherche/Recherche"
import { AjouterAgentButton, AjouterListAgentButton, ConvertirEnFichierExcel } from "@/components/NavBar/AjouterAgent"
// import { Card, CardContent } from "@/components/ui/card"
import { DataTableProcess } from "../dataTableProcess"
import { UserPlus, UserMinus, ArrowLeftRight, Users } from "lucide-react"
import { useMemo, useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import ExcelJS from "exceljs";
import { agentService } from "@/service/agentService";
import { directionService, type DirectionDTO } from "@/service/directionService";
import { processusService, type AgentDTO, type ModifierAgentEntreeCommand } from "@/service/processusService";
import { mapProcessusToProcess } from "@/utils/processusMapper";
import { getCurrentAgent } from "@/utils/currentAgent";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TableauProcessProps {
    data: Process[];
    search: string;
    onSearchChange: (value: string) => void;
    fixedType?: Process["type"];
    showTaches?: boolean;
    showActions?: boolean;
}

// Fonction de filtrage avec recherche et filtre par type
function filterProcesses(data: Process[], search: string, selectedType: string | null): Process[] {
    let filtered = data;
    // Filtre par type
    if (selectedType && selectedType !== 'all') {
        filtered = filtered.filter(process => process.type === selectedType);
    }

    // Filtre par recherche
    if (!search) return filtered;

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

    return filtered.filter(row => {
        return Object.values(row).some(value => searchInObject(value));
    });
}

const TableauProcess = ({
    data,
    search,
    onSearchChange,
    fixedType,
    showTaches = false,
    showActions = true,
}: TableauProcessProps) => {
    const navigate = useNavigate();
    const [selectedType, setSelectedType] = useState<string | null>(fixedType ?? "all");
    const [tableData, setTableData] = useState(data);
    const [processusSelectionne, setProcessusSelectionne] = useState<Process | null>(null);
    const [directions, setDirections] = useState<DirectionDTO[]>([]);
    const [chargementEdition, setChargementEdition] = useState(false);
    const [enregistrement, setEnregistrement] = useState(false);
    const [erreurEdition, setErreurEdition] = useState<string | null>(null);
    const [formulaire, setFormulaire] = useState<ModifierAgentEntreeCommand>({
        nom: "",
        prenom: "",
        email: "",
        role: "Agent",
        directionId: "",
        dateArrivee: "",
        numeroBureau: null,
    });
    const currentAgent = getCurrentAgent();
    const directionUtilisateur = String(currentAgent.direction || "").trim().toLowerCase();
    const estAdministrateurRh =
        String(currentAgent.role || "").toLowerCase() === "admin" &&
        ["drh", "direction_rh", "direction des ressources humaines"].includes(directionUtilisateur);

    useEffect(() => {
        setSelectedType(fixedType ?? "all");
    }, [fixedType]);

    useEffect(() => {
        setTableData(data);
    }, [data]);

    const dateHeaderLabel = useMemo(() => {
        if (selectedType === 'sortie') {
            return "Date de Sortie";
        }
        if (selectedType === 'entree' || selectedType === 'mobilite_interne') {
            return "Date d'Arrivée";
        }
        return "Date de Mobilisation";
    }, [selectedType]);

    const ouvrirEdition = async (processus: Process) => {
        setProcessusSelectionne(processus);
        setChargementEdition(true);
        setErreurEdition(null);

        try {
            const [agent, directionsDisponibles] = await Promise.all([
                agentService.getAgentById(processus.agentId),
                directionService.getDirections(),
            ]);
            const directionActuelle = trouverDirection(directionsDisponibles, agent);

            setDirections(directionsDisponibles);
            setFormulaire({
                nom: agent.nom,
                prenom: agent.prenom,
                email: agent.email,
                role: agent.role,
                directionId: directionActuelle?.id || "",
                dateArrivee: agent.dateArrivee || "",
                numeroBureau: agent.numeroBureau,
            });
        } catch (error: any) {
            setErreurEdition(
                error?.response?.data?.message ||
                error?.message ||
                "Impossible de charger la fiche de l’agent"
            );
        } finally {
            setChargementEdition(false);
        }
    };

    const trouverDirection = (liste: DirectionDTO[], agent: AgentDTO) => {
        const directionAgent = String(agent.direction || "").trim().toLowerCase();
        return liste.find((direction) =>
            direction.libelle.trim().toLowerCase() === directionAgent
        );
    };

    const enregistrerEdition = async () => {
        if (!processusSelectionne || !currentAgent.id) {
            setErreurEdition("Utilisateur connecté introuvable");
            return;
        }

        setEnregistrement(true);
        setErreurEdition(null);

        try {
            const processusMisAJour = await processusService.modifierAgentEntree(
                processusSelectionne.id,
                currentAgent.id,
                {
                    ...formulaire,
                    numeroBureau: formulaire.numeroBureau?.trim() || null,
                }
            );
            const ligneMiseAJour = mapProcessusToProcess(processusMisAJour);
            setTableData((precedent) =>
                precedent.map((ligne) =>
                    ligne.id === ligneMiseAJour.id ? ligneMiseAJour : ligne
                )
            );
            setProcessusSelectionne(null);
        } catch (error: any) {
            setErreurEdition(
                error?.response?.data?.message ||
                error?.message ||
                "Impossible d’enregistrer les modifications"
            );
        } finally {
            setEnregistrement(false);
        }
    };

    const columns = useMemo(
        () => getColumns(
            dateHeaderLabel,
            estAdministrateurRh ? ouvrirEdition : undefined,
            showTaches,
            showTaches
                ? undefined
                : (processus) => navigate(`/processus/${processus.id}`),
            showActions
        ),
        [dateHeaderLabel, estAdministrateurRh, showTaches, showActions, navigate]
    );

    // Filtrer les données selon la recherche et le type
    const filteredData = useMemo(
        () => filterProcesses(tableData, search, selectedType),
        [tableData, search, selectedType]
    );

    const exporterExcel = async () => {
        try {
            const classeur = new ExcelJS.Workbook();
            const feuille = classeur.addWorksheet("Processus");

            feuille.columns = [
                { width: 22 },
                { width: 32 },
                { width: 28 },
                { width: 28 },
                { width: 20 },
                { width: 22 },
            ];
            feuille.views = [{ state: "frozen", ySplit: 1 }];
            feuille.autoFilter = "A1:F1";

            const entete = feuille.addRow([
                "Type",
                "Utilisateur",
                "Direction",
                "Statut",
                "Date d'échéance",
                dateHeaderLabel,
            ]);
            entete.height = 30;
            entete.eachCell((cellule) => {
                cellule.font = { name: "Calibri", bold: true, color: { argb: "FFFFFFFF" } };
                cellule.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF102A4A" } };
                cellule.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
            });

            const libellesType: Record<Process["type"], string> = {
                entree: "Entrée",
                sortie: "Sortie",
                mobilite_interne: "Mobilité interne",
            };
            const couleursType: Record<Process["type"], { fond: string; texte: string }> = {
                entree: { fond: "FFDCFCE7", texte: "FF166534" },
                sortie: { fond: "FFFEE2E2", texte: "FF991B1B" },
                mobilite_interne: { fond: "FFFEF3C7", texte: "FF92400E" },
            };

            filteredData.forEach((processus, index) => {
                const ligne = feuille.addRow([
                    libellesType[processus.type],
                    String(processus.agent.nomPrenom),
                    String(processus.agent.direction),
                    processus.statut,
                    processus.dateEcheance,
                    processus.dateMobilite,
                ]);
                ligne.height = 25;
                ligne.eachCell({ includeEmpty: true }, (cellule) => {
                    cellule.font = { name: "Calibri", color: { argb: "FF1E293B" } };
                    cellule.fill = {
                        type: "pattern",
                        pattern: "solid",
                        fgColor: { argb: index % 2 === 0 ? "FFFFFFFF" : "FFF1F5F9" },
                    };
                    cellule.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
                    cellule.border = { bottom: { style: "thin", color: { argb: "FFE2E8F0" } } };
                });
                const celluleType = ligne.getCell(1);
                const couleur = couleursType[processus.type];
                celluleType.fill = { type: "pattern", pattern: "solid", fgColor: { argb: couleur.fond } };
                celluleType.font = { name: "Calibri", bold: true, color: { argb: couleur.texte } };
            });

            const contenu = await classeur.xlsx.writeBuffer();
            const fichier = new Blob([contenu], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });

            const url = URL.createObjectURL(fichier);
            const lien = document.createElement("a");
            lien.href = url;
            lien.download = "processus.xlsx";
            document.body.appendChild(lien);
            lien.click();
            lien.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (erreur) {
            console.error("Erreur lors de l'export Excel :", erreur);
            alert("Impossible d'exporter les processus en Excel.");
        }
    };

    // Compter les processus par type
    const counts = useMemo(() => {
        return {
            all: tableData.length,
            entree: tableData.filter(p => p.type === 'entree').length,
            sortie: tableData.filter(p => p.type === 'sortie').length,
            mobilite_interne: tableData.filter(p => p.type === 'mobilite_interne').length,
        };
    }, [tableData]);

    // Handler pour le clic sur une ligne
    const handleRowClick = (row: Process) => {
        navigate(`/processus/${row.id}`);
    };

    return (
        <div className="flex flex-col h-full min-h-0 w-full">
            <div className="mb-4 shrink-0 border-b border-slate-200 pb-4 dark:border-border">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-foreground">
                    Liste des processus
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-muted-foreground">
                    Suivez les dossiers et les tâches de l’étape actuelle.
                </p>
            </div>
            {/* Cartes de catégories - Commentées */}
            {/* <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 shrink-0">
                <Card 
                    className={`cursor-pointer transition-all hover:shadow-lg ${selectedType === 'all' ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setSelectedType('all')}
                >
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center shrink-0">
                                        <Users className="w-5 h-5 text-white" />
                                    </div>
                                    <span className="font-semibold text-lg">Tous</span>
                                </div>
                                <div className="text-3xl font-bold text-blue-600">
                                    {counts.all}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={`cursor-pointer transition-all hover:shadow-lg ${selectedType === 'entree' ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setSelectedType('entree')}
                >
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 rounded-lg bg-green-500 flex items-center justify-center shrink-0">
                                        <UserPlus className="w-5 h-5 text-white" />
                                    </div>
                                    <span className="font-semibold text-lg">Entrée</span>
                                </div>
                                <div className="text-3xl font-bold text-green-600">
                                    {counts.entree}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={`cursor-pointer transition-all hover:shadow-lg ${selectedType === 'sortie' ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setSelectedType('sortie')}
                >
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 rounded-lg bg-red-500 flex items-center justify-center shrink-0">
                                        <UserMinus className="w-5 h-5 text-white" />
                                    </div>
                                    <span className="font-semibold text-lg">Sortie</span>
                                </div>
                                <div className="text-3xl font-bold text-red-600">
                                    {counts.sortie}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={`cursor-pointer transition-all hover:shadow-lg ${selectedType === 'mobilite_interne' ? 'ring-2 ring-primary' : ''}`}
                    onClick={() => setSelectedType('mobilite_interne')}
                >
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 rounded-lg bg-amber-500 flex items-center justify-center shrink-0">
                                        <ArrowLeftRight className="w-5 h-5 text-white" />
                                    </div>
                                    <span className="font-semibold text-lg">Mobilité Interne</span>
                                </div>
                                <div className="text-3xl font-bold text-amber-600">
                                    {counts.mobilite_interne}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div> */}

            {/* Filtres de catégories - Version boutons */}
            {!fixedType && (

                <div className="flex flex-wrap items-center gap-2 mb-4 shrink-0">
                    <Button
                        variant={selectedType === 'all' ? 'default' : 'outline'}
                        onClick={() => setSelectedType('all')}
                        className="flex items-center gap-2 h-10 px-4"
                    >
                        <Users className="w-4 h-4 shrink-0" />
                        Tous ({counts.all})
                    </Button>
                    <Button
                        variant={selectedType === 'entree' ? 'default' : 'outline'}
                        onClick={() => setSelectedType('entree')}
                        className="flex items-center gap-2 h-10 px-4"
                    >
                        <div className="w-4 h-4 shrink-0 rounded bg-green-500 flex items-center justify-center">
                            <UserPlus className="w-3 h-3 text-white" />
                        </div>
                        Entrée ({counts.entree})
                    </Button>
                    <Button
                        variant={selectedType === 'sortie' ? 'default' : 'outline'}
                        onClick={() => setSelectedType('sortie')}
                        className="flex items-center gap-2 h-10 px-4"
                    >
                        <div className="w-4 h-4 shrink-0 rounded bg-red-500 flex items-center justify-center">
                            <UserMinus className="w-3 h-3 text-white" />
                        </div>
                        Sortie ({counts.sortie})
                    </Button>
                    <Button
                        variant={selectedType === 'mobilite_interne' ? 'default' : 'outline'}
                        onClick={() => setSelectedType('mobilite_interne')}
                        className="flex items-center gap-2 h-10 px-4"
                    >
                        <div className="w-4 h-4 shrink-0 rounded bg-amber-500 flex items-center justify-center">
                            <ArrowLeftRight className="w-3 h-3 text-white" />
                        </div>
                        Mobilité Interne ({counts.mobilite_interne})
                    </Button>
                </div>

            )}



            <div className="grid grid-cols-1 sm:grid-cols-1 lg:grid-cols-2 mb-3 shrink-0">
                <BarreRecherche value={search} onChange={onSearchChange} />
                <div className="flex justify-end gap-2">
                    <Button
                        type="button"
                        onClick={exporterExcel}
                        disabled={filteredData.length === 0}
                    >
                        Exporter en Excel
                    </Button>
                    {/*<AjouterAgentButton />
                    <AjouterPrestataireButton />
                    <AjouterConseillerButton />*/}
                </div>
            </div>




            {/* DataTable */}
            <div className="flex-1 min-h-0 flex flex-col">
                <DataTableProcess
                    columns={columns}
                    data={filteredData}
                    searchs={search}
                    onRowClick={handleRowClick}
                />
            </div>

            <Dialog
                open={processusSelectionne !== null}
                onOpenChange={(open) => {
                    if (!open && !enregistrement) {
                        setProcessusSelectionne(null);
                        setErreurEdition(null);
                    }
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Modifier la fiche d’entrée</DialogTitle>
                        <DialogDescription>
                            Les informations seront enregistrées dans le dossier de l’agent
                            et dans le processus en cours.
                        </DialogDescription>
                    </DialogHeader>

                    {chargementEdition ? (
                        <p className="py-8 text-center">Chargement de la fiche...</p>
                    ) : (
                        <form
                            className="space-y-5"
                            onSubmit={(event) => {
                                event.preventDefault();
                                enregistrerEdition();
                            }}
                        >
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="entree-nom">Nom</Label>
                                    <Input
                                        id="entree-nom"
                                        required
                                        value={formulaire.nom}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            nom: event.target.value,
                                        })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="entree-prenom">Prénom</Label>
                                    <Input
                                        id="entree-prenom"
                                        required
                                        value={formulaire.prenom}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            prenom: event.target.value,
                                        })}
                                    />
                                </div>
                                <div className="space-y-2 md:col-span-2">
                                    <Label htmlFor="entree-email">Email</Label>
                                    <Input
                                        id="entree-email"
                                        type="email"
                                        required
                                        value={formulaire.email}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            email: event.target.value,
                                        })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="entree-role">Rôle</Label>
                                    <select
                                        id="entree-role"
                                        required
                                        value={formulaire.role}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            role: event.target.value,
                                        })}
                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                                    >
                                        <option value="Agent">Agent</option>
                                        <option value="Manager">Manager</option>
                                        <option value="Admin">Administrateur</option>
                                        {/* <option value="Prestataire">Prestataire</option>
                                        <option value="Conseiller">Conseiller</option> */}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="entree-direction">Direction</Label>
                                    <select
                                        id="entree-direction"
                                        required
                                        value={formulaire.directionId}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            directionId: event.target.value,
                                        })}
                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                                    >
                                        <option value="">Sélectionner une direction</option>
                                        {directions.map((direction) => (
                                            <option key={direction.id} value={direction.id}>
                                                {direction.libelle}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="entree-date">Date d’arrivée</Label>
                                    <Input
                                        id="entree-date"
                                        type="date"
                                        required
                                        value={formulaire.dateArrivee}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            dateArrivee: event.target.value,
                                        })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="entree-bureau">Numéro ou clé de bureau</Label>
                                    <Input
                                        id="entree-bureau"
                                        value={formulaire.numeroBureau || ""}
                                        onChange={(event) => setFormulaire({
                                            ...formulaire,
                                            numeroBureau: event.target.value,
                                        })}
                                    />
                                </div>
                            </div>

                            {erreurEdition && (
                                <p className="text-sm text-red-600">{erreurEdition}</p>
                            )}

                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={enregistrement}
                                    onClick={() => setProcessusSelectionne(null)}
                                >
                                    Annuler
                                </Button>
                                <Button type="submit" disabled={enregistrement}>
                                    {enregistrement ? "Enregistrement..." : "Enregistrer"}
                                </Button>
                            </div>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}

export default TableauProcess
