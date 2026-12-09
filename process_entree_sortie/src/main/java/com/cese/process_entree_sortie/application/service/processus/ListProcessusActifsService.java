package com.cese.process_entree_sortie.application.service.processus;

import com.cese.process_entree_sortie.application.dto.processus.sortie.ProcessusDTO;
import com.cese.process_entree_sortie.application.port.in.processus.ListProcessusActifsApi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentDirectionSpi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentSpi;
import com.cese.process_entree_sortie.application.port.out.processus.ProcessusSpi;
import com.cese.process_entree_sortie.application.port.out.processus.TemplateProcessusSpi;
import com.cese.process_entree_sortie.domain.Agent.model.AgentDirection;
import com.cese.process_entree_sortie.domain.Agent.model.AgentPersonnel;
import com.cese.process_entree_sortie.domain.Processus.model.InstanceProcessus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ListProcessusActifsService implements ListProcessusActifsApi {
    
    private static final Logger logger = LoggerFactory.getLogger(ListProcessusActifsService.class);
    
    private final ProcessusSpi processusSpi;
    private final ProcessusConverter processusConverter;
    private final AgentSpi agentSpi;
    private final AgentDirectionSpi agentDirectionSpi;
    private final TemplateProcessusSpi templateProcessusSpi;
    
    public ListProcessusActifsService(ProcessusSpi processusSpi,
                                      ProcessusConverter processusConverter,
                                      AgentSpi agentSpi,
                                      AgentDirectionSpi agentDirectionSpi,
                                      TemplateProcessusSpi templateProcessusSpi) {
        this.processusSpi = processusSpi;
        this.processusConverter = processusConverter;
        this.agentSpi = agentSpi;
        this.agentDirectionSpi = agentDirectionSpi;
        this.templateProcessusSpi = templateProcessusSpi;
    }
    
    @Override
    public List<ProcessusDTO> getListProcessusActifs(UUID agentConnecteId) {
        AgentPersonnel agent = agentSpi.findById(agentConnecteId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Agent courant introuvable"
                ));

        UUID directionUtilisateur = agentDirectionSpi
                .findCurrentByAgentId(agent.id())
                .map(AgentDirection::directionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Direction actuelle de l'agent introuvable"
                ));

        List<InstanceProcessus> processus = processusSpi.findActifs();
        logger.debug("Nombre de processus actifs trouvés: {}", processus.size());
        return processus.stream()
            .filter(processusActif ->
                    participeAuProcessus(processusActif, directionUtilisateur))
            .map(processusConverter::convertirEnDTO)
            .toList();
    }

    private boolean participeAuProcessus(
            InstanceProcessus processus,
            UUID directionUtilisateur) {
        return templateProcessusSpi.findById(processus.templateId())
                .map(template -> template.groupeTacheList() != null
                        && template.groupeTacheList().stream().anyMatch(groupe -> {
                            if (groupe.isDirectionConcernee()) {
                                return directionUtilisateur.equals(
                                        processus.directionConcerneeId()
                                );
                            }

                            return directionUtilisateur.equals(groupe.directionId());
                        }))
                .orElse(false);
    }
}