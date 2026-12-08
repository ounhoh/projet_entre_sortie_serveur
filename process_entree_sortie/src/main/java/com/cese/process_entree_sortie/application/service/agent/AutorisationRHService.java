package com.cese.process_entree_sortie.application.service.agent;

import com.cese.process_entree_sortie.application.port.out.agent.AgentDirectionSpi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentSpi;
import com.cese.process_entree_sortie.application.port.out.direction.DirectionSpi;
import com.cese.process_entree_sortie.domain.Agent.model.AgentDirection;
import com.cese.process_entree_sortie.domain.Agent.model.AgentPersonnel;
import com.cese.process_entree_sortie.domain.Direction.model.Direction;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class AutorisationRHService {

    private static final Logger logger = LoggerFactory.getLogger(AutorisationRHService.class);

    private final AgentSpi agentSpi;
    private final AgentDirectionSpi agentDirectionSpi;
    private final DirectionSpi directionSpi;

    public AutorisationRHService(AgentSpi agentSpi, AgentDirectionSpi agentDirectionSpi, DirectionSpi directionSpi) {
        this.agentSpi = agentSpi;
        this.agentDirectionSpi = agentDirectionSpi;
        this.directionSpi = directionSpi;
    }

    public void verifierDirectionRH(UUID agentId) {
        logger.info("Vérification du droit RH pour l'agent sélectionné id={}", agentId);

        AgentPersonnel agent = agentSpi.findById(agentId).orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Agent selectionné introuvable"));
        AgentDirection affectation = agentDirectionSpi.findCurrentByAgentId(agent.id()).orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Aucune direction actuelle trouvée pour cet agent"));
        Direction direction = directionSpi.findById(affectation.directionId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Direction de l'agent introuvable"));

        boolean estDansDirectionRH
                = "DRH".equalsIgnoreCase(direction.libDirection().trim())
                || "direction_rh".equalsIgnoreCase(direction.codeDirection().trim());

        if (!estDansDirectionRH) {
            logger.warn(
                    "Accès refusé par le backend : l'agent {} appartient à la direction {} ({})",
                    agentId,
                    direction.libDirection(),
                    direction.codeDirection()
            );
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Seul un agent de la DRH peut créer un agent"
            );
        }

        logger.info("Accès autorisé par le backend : l'agent {} appartient à la DRH", agentId);
    }
}
