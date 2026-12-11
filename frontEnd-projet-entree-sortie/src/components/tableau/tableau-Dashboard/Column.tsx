
"use client"
import type { ColumnDef } from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
import { Calendar1, CalendarClock, Eye, ListTodo, Pencil, Target, UserRoundPen, Users } from "lucide-react"
import { getIconEntree, getIconMobiliteInterne, getIconSortie } from "@/components/iconTypeProcessus/iconTypeProcessus"
import { Badge } from "@/components/ui/badge"

const headerButtonClassName =
  "h-auto gap-2 px-0 py-0 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 hover:bg-transparent hover:text-slate-700 dark:text-slate-400";

export type Agent = {
  nomPrenom: String
  direction: String
}

type TacheDashboard = {
  id: string;
  libelle: string;
  statut: string;
};

export type Process = {
  id: string,
  agentId: string,
  type: "entree" | "sortie" | "mobilite_interne",
  agent: Agent
  statut: string,
  dateEcheance: string,
  dateMobilite: string,
  taches?: TacheDashboard[];
}

const tachesColumn: ColumnDef<Process> = {
  id: "taches",
  accessorFn: (row) =>
    row.taches?.map((tache) => tache.libelle).join(" ") ?? "",
  header: () => (
    <Button variant="ghost" className={headerButtonClassName}>
      <ListTodo />
      Tâches de l’étape actuelle
    </Button>
  ),
  cell: ({ row }) => {
    const taches = row.original.taches ?? [];

    if (taches.length === 0) {
      return (
        <span className="text-sm text-muted-foreground">
          Aucune tâche pour cette étape
        </span>
      );
    }

    const libelleStatut = (statut: string) => {
      switch (statut) {
        case "enCours":
          return "Disponible";
        case "enAttente":
          return "En attente";
        case "aFaire":
          return "Pas encore disponible";
        case "fait":
          return "Fait";
        default:
          return statut;
      }
    };

    const styleStatut = (statut: string) => {
      switch (statut) {
        case "enCours":
          return "border-transparent bg-amber-50 text-amber-700 hover:bg-amber-50";
        case "enAttente":
          return "border-transparent bg-blue-50 text-blue-700 hover:bg-blue-50";
        case "fait":
          return "border-transparent bg-emerald-50 text-emerald-700 hover:bg-emerald-50";
        default:
          return "border-transparent bg-slate-100 text-slate-600 hover:bg-slate-100";
      }
    };

    return (
      <div className="flex min-w-[260px] flex-col gap-2">
        {taches.map((tache) => (
          <div
            key={tache.id}
            className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60"
          >
            <span className="text-xs font-medium leading-5 text-slate-700 dark:text-slate-200">
              {tache.libelle}
            </span>
            <Badge className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${styleStatut(tache.statut)}`}>
              {libelleStatut(tache.statut)}
            </Badge>
          </div>
        ))}
      </div>
    );
  },
};

export const getColumns = (
  dateHeaderLabel: string,
  onEditEntree?: (processus: Process) => void,
  showTaches = false,
  onOpenProcess?: (processus: Process) => void,
  showActions = true
): ColumnDef<Process>[] => [
    {
      accessorKey: "type",
      header: () => {
        return (<Button variant="ghost" className={headerButtonClassName}>
          <Users />
          Type
        </Button>)
      },
      cell: ({ row }) => {
        const value = row.getValue("type") as Process["type"]
        const label =
          value === "entree"
            ? "Entrée"
            : value === "sortie"
              ? "Sortie"
              : "Mobilité interne";

        return (
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            {value === "entree" && getIconEntree()}
            {value === "sortie" && getIconSortie()}
            {value === "mobilite_interne" && getIconMobiliteInterne()}
            <span>{label}</span>
          </div>
        )
      }
    },
    {
      accessorKey: "agent",
      accessorFn: (row) => {
        // Retourne une chaîne recherchable qui combine nomPrenom et direction
        const agent = row.agent as { nomPrenom: string, direction: string }
        return `${agent.nomPrenom} ${agent.direction}`
      },
      header: ({ column }) => {
        return (<Button variant="ghost" className={headerButtonClassName} onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          <UserRoundPen />
          Utilisateur
        </Button>)
      },
      cell: ({ row }) => {
        const agent = row.original.agent as { nomPrenom: string, direction: string }
        const nomPrenom = String(agent.nomPrenom);
        const initiales = nomPrenom
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((partie) => partie[0].toUpperCase())
          .join("");

        return (
          <div className="flex min-w-[190px] items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-pink-50 text-[10px] font-extrabold text-pink-700 dark:bg-pink-950 dark:text-pink-200">
              {initiales}
            </span>
            <div className="grid min-w-0 grid-cols-1">
              <span className="truncate text-xs font-bold text-slate-900 dark:text-foreground" title={nomPrenom}>
                {nomPrenom}
              </span>
              <span className="truncate text-[11px] text-slate-500 dark:text-muted-foreground">
                {agent.direction}
              </span>
            </div>
          </div>
        )
      }
    },
    ...(showTaches ? [tachesColumn] : []),
    {
      accessorKey: "statut",
      header: () => {
        return (<Button variant={"ghost"} className={headerButtonClassName}><Target />
          Statut
        </Button>)
      },
      cell: ({ row }) => {
        const value = String(row.getValue("statut") as Process["statut"]);
        const normalized = value.toLowerCase();
        const style =
          normalized.includes("termin") || normalized.includes("clôtur")
            ? "border-transparent bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
            : normalized.includes("attente")
              ? "border-transparent bg-amber-50 text-amber-700 hover:bg-amber-50"
              : "border-transparent bg-blue-50 text-blue-700 hover:bg-blue-50";

        return (
          <Badge className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${style}`}>
            {value}
          </Badge>)
      }
    },
    {
      accessorKey: "dateEcheance",
      header: () => {
        return (<Button variant={"ghost"} className={headerButtonClassName}>
          <CalendarClock />
          Date d'Echéance
        </Button>)
      },
    },
    {
      accessorKey: "dateMobilite",
      header: ({ }) => {
        return (<Button variant={"ghost"} className={headerButtonClassName}>

          <Calendar1 />
          {dateHeaderLabel}
        </Button>
        )
      },
    },
    ...(showActions ? [{
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        if (row.original.type === "entree" && onEditEntree) {
          return (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(event) => {
                event.stopPropagation();
                onEditEntree(row.original);
              }}
            >
              <Pencil className="size-4" />
              Modifier
            </Button>
          );
        }

        if (!onOpenProcess) {
          return null;
        }

        return (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              onOpenProcess(row.original);
            }}
          >
            <Eye className="size-4" />
            Ouvrir
          </Button>
        );
      },
    } satisfies ColumnDef<Process>] : []),
  ]