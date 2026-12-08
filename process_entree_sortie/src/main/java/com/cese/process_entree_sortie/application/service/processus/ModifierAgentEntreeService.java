package com.cese.process_entree_sortie.application.service.processus;

import com.cese.process_entree_sortie.application.dto.agent.entree.ModifierAgentEntreeCommand;
import com.cese.process_entree_sortie.application.dto.processus.sortie.ProcessusDTO;
import com.cese.process_entree_sortie.application.port.in.processus.ModifierAgentEntreeApi;
import com.cese.process_entree_sortie.application.port.out.agent.AffectationSpi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentDirectionSpi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentSpi;
import com.cese.process_entree_sortie.application.port.out.direction.DirectionSpi;
import com.cese.process_entree_sortie.application.port.out.processus.ProcessusSpi;
import com.cese.process_entree_sortie.application.port.out.processus.TemplateProcessusSpi;
import com.cese.process_entree_sortie.domain.Agent.model.AgentAffectation;
import com.cese.process_entree_sortie.domain.Agent.model.AgentDirection;
import com.cese.process_entree_sortie.domain.Agent.model.AgentPersonnel;
import com.cese.process_entree_sortie.domain.Agent.model.Role;
import com.cese.process_entree_sortie.domain.Direction.model.Direction;
import com.cese.process_entree_sortie.domain.Processus.model.InstanceProcessus;
import com.cese.process_entree_sortie.domain.utils.ValueObject.EtatAgent;
import com.cese.process_entree_sortie.domain.utils.ValueObject.TypeProcessus;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class ModifierAgentEntreeService implements ModifierAgentEntreeApi {

    private final ProcessusSpi processusSpi;
    private final TemplateProcessusSpi templateProcessusSpi;
    private final AgentSpi agentSpi;
    private final AgentDirectionSpi agentDirectionSpi;
    private final AffectationSpi affectationSpi;
    private final DirectionSpi directionSpi;
    private final ProcessusConverter processusConverter;

    public ModifierAgentEntreeService(
        ProcessusSpi processusSpi,
        TemplateProcessusSpi templateProcessusSpi,
        AgentSpi agentSpi,
        AgentDirectionSpi agentDirectionSpi,
        AffectationSpi affectationSpi,
        DirectionSpi directionSpi,
        ProcessusConverter processusConverter
    ) {
        this.processusSpi = processusSpi;
        this.templateProcessusSpi = templateProcessusSpi;
        this.agentSpi = agentSpi;
        this.agentDirectionSpi = agentDirectionSpi;
        this.affectationSpi = affectationSpi;
        this.directionSpi = directionSpi;
        this.processusConverter = processusConverter;
    }

    @Override
    public ProcessusDTO modifierAgentEntree(
        UUID processusId,
        UUID editeurId,
        ModifierAgentEntreeCommand command
    ) {
        verifierEditeurRh(editeurId);
        validerCommande(command);

        InstanceProcessus processus = processusSpi.findById(processusId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Processus introuvable"
            ));

        if (processus.typeProcessus() != TypeProcessus.entree) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Seul un processus d’entrée peut être modifié ici"
            );
        }

        boolean archive = templateProcessusSpi.findById(processus.templateId())
            .flatMap(template -> template.statusList().stream()
                .filter(statut -> statut.id().equals(processus.statutId()))
                .findFirst())
            .map(statut -> "archive".equalsIgnoreCase(statut.codeStatut()))
            .orElse(false);

        if (archive) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Un processus archivé ne peut plus être modifié"
            );
        }

        AgentPersonnel agent = agentSpi.findById(processus.agentId())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Agent du processus introuvable"
            ));

        if (agent.etatAgent() != EtatAgent.entree) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "L’agent n’est plus dans la phase d’entrée"
            );
        }

        agentSpi.findByEmail(command.email().trim())
            .filter(existant -> !existant.id().equals(agent.id()))
            .ifPresent(existant -> {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cette adresse email est déjà utilisée"
                );
            });

        Direction nouvelleDirection = directionSpi.findById(command.directionId())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Direction introuvable"
            ));

        AgentDirection directionActuelle = agentDirectionSpi.findCurrentByAgentId(agent.id())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Rattachement actuel de l’agent introuvable"
            ));

        AgentDirection directionModifiee = new AgentDirection(
            directionActuelle.agentDirectionID(),
            directionActuelle.codeAgentDirection(),
            directionActuelle.codeAgent(),
            nouvelleDirection.codeDirection(),
            nouvelleDirection.id(),
            command.dateArrivee(),
            directionActuelle.dateDepart(),
            agent.id(),
            nettoyer(command.numeroBureau())
        );
        agentDirectionSpi.save(directionModifiee);

        if (!nouvelleDirection.id().equals(directionActuelle.directionId())) {
            List<AgentAffectation> affectations = affectationSpi.findByAgentId(agent.id());
            for (AgentAffectation affectation : affectations) {
                if (affectation.directionId().equals(directionActuelle.directionId())) {
                    affectationSpi.delete(affectation);
                    affectationSpi.save(new AgentAffectation(
                        affectation.Fonction(),
                        affectation.agentResponsableId(),
                        affectation.agentAcceuilId(),
                        nouvelleDirection.id(),
                        agent.id()
                    ));
                }
            }
        }

        AgentPersonnel agentModifie = new AgentPersonnel(
            agent.id(),
            command.nom().trim(),
            command.prenom().trim(),
            command.email().trim().toLowerCase(),
            convertirRole(command.role()),
            agent.etatAgent(),
            List.of(),
            List.of(),
            agent.agentMaterielEtDroit()
        );
        agentSpi.save(agentModifie);

        InstanceProcessus processusModifie = new InstanceProcessus(
            processus.id(),
            processus.codeProcessus(),
            processus.dateCreation(),
            processus.dateEcheance(),
            nouvelleDirection.id(),
            processus.agentId(),
            processus.templateId(),
            processus.statutId(),
            processus.groupeTachesList(),
            processus.dependances(),
            processus.typeProcessus()
        );
        InstanceProcessus sauvegarde = processusSpi.save(processusModifie);

        return processusConverter.convertirEnDTO(sauvegarde);
    }

    private void verifierEditeurRh(UUID editeurId) {
        AgentPersonnel editeur = agentSpi.findById(editeurId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Utilisateur éditeur introuvable"
            ));

        if (editeur.role() != Role.Admin) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Un administrateur DRH est requis"
            );
        }

        AgentDirection direction = agentDirectionSpi.findCurrentByAgentId(editeurId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Direction de l’éditeur introuvable"
            ));

        Direction directionComplete = directionSpi.findById(direction.directionId())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Direction de l’éditeur introuvable"
            ));

        if (!"DRH".equalsIgnoreCase(directionComplete.libDirection())
            && !"direction_rh".equalsIgnoreCase(directionComplete.codeDirection())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Seul un administrateur DRH peut modifier une entrée"
            );
        }
    }

    private void validerCommande(ModifierAgentEntreeCommand command) {
        if (command.nom() == null || command.nom().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le nom est requis");
        }
        if (command.prenom() == null || command.prenom().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le prénom est requis");
        }
        if (command.email() == null
            || !command.email().matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email invalide");
        }
        if (command.directionId() == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La direction est requise"
            );
        }
        if (command.dateArrivee() == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La date d’arrivée est requise"
            );
        }
    }

    private Role convertirRole(String valeur) {
        return Arrays.stream(Role.values())
            .filter(role -> role.name().equalsIgnoreCase(valeur))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Rôle inconnu : " + valeur
            ));
    }

    private String nettoyer(String valeur) {
        return valeur == null || valeur.isBlank() ? null : valeur.trim();
    }
}
