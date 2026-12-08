import { createContext, memo, useCallback, useContext, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import type { DependanceDTO, GroupeTacheDTO } from "@/service/processusService";
import type { TemplateGroupeTacheDTO } from "@/service/templateProcessusService";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Etat = "fait" | "disponible" | "indisponible";

type TacheNodeData = {
  libelle: string;
  direction: string;
  etat: Etat;
  // nbBloquees: number;
};

type TacheNode = Node<TacheNodeData, "tache">;

type Props = {
  groupes: GroupeTacheDTO[];
  templateGroupes: TemplateGroupeTacheDTO[];
  dependanceList: DependanceDTO[];
};

// Direction mise en avant : les autres tâches sont estompées
const DirectionActiveContext = createContext<string | null>(null);

const OPTIONS_CADRAGE = { padding: 0.2 };

const LARGEUR = 240;
const HAUTEUR = 96;
const DIRECTION_CONCERNEE = "Direction concernée";

const STYLES_ETAT: Record<Etat, { carte: string; libelle: string; legende: string; couleur: string }> = {
  fait: {
    carte: "border-green-500 bg-green-100 text-green-950 dark:bg-green-950 dark:text-green-100",
    libelle: "Fait",
    legende: "Fait",
    couleur: "#22c55e",
  },
  disponible: {
    carte: "border-orange-500 bg-orange-100 text-orange-950 dark:bg-orange-950 dark:text-orange-100",
    libelle: "Disponible",
    legende: "Disponible, pas encore fait",
    couleur: "#f97316",
  },
  indisponible: {
    carte: "border-slate-400 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    libelle: "Pas encore disponible",
    legende: "Pas encore disponible",
    couleur: "#94a3b8",
  },
};

// Une tâche débloquée passe de "aFaire" à "enCours" côté backend
function etatDe(statut: string): Etat {
  if (statut === "fait") return "fait";
  if (statut === "enCours") return "disponible";
  return "indisponible";
}

const TacheNodeView = memo(function TacheNodeView({ data }: NodeProps<TacheNode>) {
  const style = STYLES_ETAT[data.etat];
  const directionActive = useContext(DirectionActiveContext);
  const attenuee = directionActive !== null && directionActive !== data.direction;
  return (
    <div
      className={cn(
        "flex flex-col justify-between overflow-hidden rounded-lg border-2 px-3 py-2 shadow-sm transition-opacity",
        style.carte,
        attenuee && "opacity-25"
      )}
      style={{ width: LARGEUR, height: HAUTEUR }}
    >
      <Handle type="target" position={Position.Left} />
      <div className="truncate text-[11px] font-semibold uppercase tracking-wide opacity-70">
        {data.direction}
      </div>
      <div className="line-clamp-2 text-sm font-medium leading-tight">{data.libelle}</div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="truncate">{style.libelle}</span>
        {/* {data.nbBloquees > 0 && (
          <span className="shrink-0 whitespace-nowrap rounded bg-red-500 px-1.5 py-0.5 font-semibold text-white">
            bloque {data.nbBloquees}
          </span>
        )} */}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
});

const nodeTypes = { tache: TacheNodeView };

function construireGraphe(
  groupes: GroupeTacheDTO[],
  templateGroupes: TemplateGroupeTacheDTO[],
  dependanceList: DependanceDTO[]
) {
  const templates = new Map(templateGroupes.map((tg) => [tg.id, tg]));

  const taches = groupes.flatMap((groupe) => {
    const template = templates.get(groupe.templateId);
    const direction = template?.isDirectionConcernee
      ? DIRECTION_CONCERNEE
      : template?.libelleDirection || template?.codeDirection || "Autre";
    return (groupe.taches || []).map((tache) => ({
      id: tache.id,
      libelle: tache.libelle,
      etat: etatDe(tache.statut),
      direction,
    }));
  });

  const etatParId = new Map(taches.map((t) => [t.id, t.etat]));
  const directionParId = new Map(taches.map((t) => [t.id, t.direction]));

  const liens: { source: string; cible: string }[] = [];
  // const suivantes = new Map<string, string[]>();
  dependanceList.forEach((dependance) => {
    (dependance.cibleTacheIds || []).forEach((cible) => {
      if (!etatParId.has(dependance.sourceTacheId) || !etatParId.has(cible)) return;
      liens.push({ source: dependance.sourceTacheId, cible });
      // suivantes.set(dependance.sourceTacheId, [...(suivantes.get(dependance.sourceTacheId) ?? []), cible]);
    });
  });

  /*
  // Nombre de tâches en aval encore indisponibles à cause de cette tâche
  const compterBloquees = (id: string) => {
    const vues = new Set<string>();
    const pile = [...(suivantes.get(id) ?? [])];
    while (pile.length > 0) {
      const courant = pile.pop()!;
      if (vues.has(courant)) continue;
      vues.add(courant);
      pile.push(...(suivantes.get(courant) ?? []));
    }
    return [...vues].filter((v) => etatParId.get(v) === "indisponible").length;
  };
  */

  const aretes: Edge[] = liens.map(({ source, cible }) => {
    const bloquante = etatParId.get(source) !== "fait";
    const couleur = bloquante ? "#ef4444" : "#22c55e";
    return {
      id: `${source}->${cible}`,
      source,
      target: cible,
      markerEnd: { type: MarkerType.ArrowClosed, color: couleur },
      style: { stroke: couleur, strokeWidth: 2, strokeDasharray: bloquante ? "6 4" : undefined },
    };
  });

  const graphe = new dagre.graphlib.Graph();
  graphe.setGraph({ rankdir: "LR", nodesep: 30, ranksep: 110 });
  graphe.setDefaultEdgeLabel(() => ({}));
  taches.forEach((t) => graphe.setNode(t.id, { width: LARGEUR, height: HAUTEUR }));
  aretes.forEach((a) => graphe.setEdge(a.source, a.target));
  dagre.layout(graphe);

  const noeuds: TacheNode[] = taches.map((t) => {
    const { x, y } = graphe.node(t.id);
    return {
      id: t.id,
      type: "tache",
      width: LARGEUR,
      height: HAUTEUR,
      position: { x: x - LARGEUR / 2, y: y - HAUTEUR / 2 },
      data: {
        libelle: t.libelle,
        direction: t.direction,
        etat: t.etat,
        // nbBloquees: t.etat === "fait" ? 0 : compterBloquees(t.id),
      },
    };
  });

  const directions = [...new Set(taches.map((t) => t.direction))].map((nom) => ({
    nom,
    nombre: taches.filter((t) => t.direction === nom).length,
  }));

  return { noeuds, aretes, directions, directionParId };
}

function Diagramme({ groupes, templateGroupes, dependanceList }: Props) {
  const { fitView } = useReactFlow();
  const [directionActive, setDirectionActive] = useState<string | null>(null);

  const graphe = useMemo(
    () => construireGraphe(groupes, templateGroupes, dependanceList),
    [groupes, templateGroupes, dependanceList]
  );

  const aretes = useMemo(
    () =>
      graphe.aretes.map((a) => {
        const concernee =
          !directionActive ||
          graphe.directionParId.get(a.source) === directionActive ||
          graphe.directionParId.get(a.target) === directionActive;
        return { ...a, style: { ...a.style, opacity: concernee ? 1 : 0.15 } };
      }),
    [graphe, directionActive]
  );

  const choisirDirection = useCallback(
    (direction: string | null) => {
      setDirectionActive(direction);
      const cibles = direction
        ? graphe.noeuds.filter((n) => n.data.direction === direction)
        : graphe.noeuds;
      fitView({ nodes: cibles.map((n) => ({ id: n.id })), padding: 0.3, duration: 500 });
    },
    [fitView, graphe.noeuds]
  );

  const sombre = document.documentElement.classList.contains("dark");

  if (graphe.noeuds.length === 0) {
    return <p className="p-8 text-center text-muted-foreground">Aucune tâche à afficher.</p>;
  }

  return (
    <DirectionActiveContext.Provider value={directionActive}>
      <ReactFlow
        nodes={graphe.noeuds}
        edges={aretes}
        nodeTypes={nodeTypes}
        colorMode={sombre ? "dark" : "light"}
        fitView
        fitViewOptions={OPTIONS_CADRAGE}
        minZoom={0.2}
        maxZoom={1.5}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        <Background />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => STYLES_ETAT[(n.data as TacheNodeData).etat].couleur}
        />
        <Panel
          position="top-left"
          className="flex max-w-[60%] flex-wrap items-center gap-2 rounded-md border bg-background/90 p-2 shadow-sm"
        >
          <Button
            size="sm"
            variant={directionActive === null ? "default" : "outline"}
            onClick={() => choisirDirection(null)}
          >
            Tout
          </Button>
          {graphe.directions.map((d) => (
            <Button
              key={d.nom}
              size="sm"
              variant={directionActive === d.nom ? "default" : "outline"}
              onClick={() => choisirDirection(d.nom)}
            >
              {d.nom} ({d.nombre})
            </Button>
          ))}
        </Panel>
        <Panel
          position="top-right"
          className="space-y-1 rounded-md border bg-background/90 p-2 text-xs shadow-sm"
        >
          {(Object.keys(STYLES_ETAT) as Etat[]).map((etat) => (
            <div key={etat} className="flex items-center gap-2">
              <span
                className="inline-block size-3 rounded-sm"
                style={{ backgroundColor: STYLES_ETAT[etat].couleur }}
              />
              {STYLES_ETAT[etat].legende}
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 border-t-2 border-dashed border-red-500" />
            Bloque la suite
          </div>
        </Panel>
      </ReactFlow>
    </DirectionActiveContext.Provider>
  );
}

export default function ProcessusGraph(props: Props) {
  return (
    <div className="h-full w-full">
      <ReactFlowProvider>
        <Diagramme {...props} />
      </ReactFlowProvider>
    </div>
  );
}