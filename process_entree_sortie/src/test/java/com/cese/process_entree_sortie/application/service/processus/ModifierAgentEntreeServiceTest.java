package com.cese.process_entree_sortie.application.service.processus;

import com.cese.process_entree_sortie.application.dto.agent.entree.ModifierAgentEntreeCommand;
import com.cese.process_entree_sortie.application.port.out.agent.AffectationSpi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentDirectionSpi;
import com.cese.process_entree_sortie.application.port.out.agent.AgentSpi;
import com.cese.process_entree_sortie.application.port.out.direction.DirectionSpi;
import com.cese.process_entree_sortie.application.port.out.processus.ProcessusSpi;
import com.cese.process_entree_sortie.application.port.out.processus.TemplateProcessusSpi;
import com.cese.process_entree_sortie.domain.Agent.model.AgentDirection;
import com.cese.process_entree_sortie.domain.Agent.model.AgentPersonnel;
import com.cese.process_entree_sortie.domain.Agent.model.Role;
import com.cese.process_entree_sortie.domain.Direction.model.Direction;
import com.cese.process_entree_sortie.domain.Processus.model.InstanceProcessus;
import com.cese.process_entree_sortie.domain.Processus.model.StatutProcessus;
import com.cese.process_entree_sortie.domain.Processus.model.TemplateProcessus;
import com.cese.process_entree_sortie.domain.utils.ValueObject.EtatAgent;
import com.cese.process_entree_sortie.domain.utils.ValueObject.TypeProcessus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import org.springframework.web.server.ResponseStatusException;

class ModifierAgentEntreeServiceTest {
    private final ProcessusSpi processusSpi = mock(ProcessusSpi.class);
    private final TemplateProcessusSpi templateSpi = mock(TemplateProcessusSpi.class);
    private final AgentSpi agentSpi = mock(AgentSpi.class);
    private final AgentDirectionSpi agentDirectionSpi = mock(AgentDirectionSpi.class);
    private final AffectationSpi affectationSpi = mock(AffectationSpi.class);
    private final DirectionSpi directionSpi = mock(DirectionSpi.class);
    private final ProcessusConverter converter = mock(ProcessusConverter.class);
    private final ModifierAgentEntreeService service = new ModifierAgentEntreeService(
        processusSpi, templateSpi, agentSpi, agentDirectionSpi, affectationSpi, directionSpi, converter
    );

    @Test
    void conserveLaDateDeDepartEtEnregistreLaDateDArriveeSansToucherAuxAffectations() {
        UUID editeurId = UUID.randomUUID();
        UUID agentId = UUID.randomUUID();
        UUID directionId = UUID.randomUUID();
        UUID drhId = UUID.randomUUID();
        UUID statutId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();
        UUID processusId = UUID.randomUUID();
        LocalDate arrivee = LocalDate.now().minusDays(3);
        LocalDate depart = LocalDate.now().plusMonths(3);

        AgentPersonnel editeur = new AgentPersonnel(
            editeurId, "Editeur", "RH", "rh@example.test", Role.Admin,
            EtatAgent.actif, List.of(), List.of(), null
        );
        AgentPersonnel agent = new AgentPersonnel(
            agentId, "Ancien", "Nom", "agent@example.test", Role.Agent,
            EtatAgent.entree, List.of(), List.of(), null
        );
        AgentDirection directionEditeur = new AgentDirection(
            UUID.randomUUID(), null, null, "direction_rh", drhId,
            arrivee, null, editeurId, null
        );
        AgentDirection directionAgent = new AgentDirection(
            UUID.randomUUID(), null, null, "direction_rei", directionId,
            arrivee, depart, agentId, "A1"
        );
        InstanceProcessus processus = new InstanceProcessus(
            processusId, "entree", LocalDateTime.now(), LocalDate.now().plusDays(5),
            directionId, agentId, templateId, statutId, List.of(), List.of(), TypeProcessus.entree
        );
        TemplateProcessus template = new TemplateProcessus(
            templateId, "entree", "Entrée", null, TypeProcessus.entree, true,
            List.of(), List.of(new StatutProcessus(statutId, "en_cours", "En cours")), List.of()
        );

        when(agentSpi.findById(editeurId)).thenReturn(Optional.of(editeur));
        when(agentSpi.findById(agentId)).thenReturn(Optional.of(agent));
        when(agentDirectionSpi.findCurrentByAgentId(editeurId)).thenReturn(Optional.of(directionEditeur));
        when(agentDirectionSpi.findCurrentByAgentId(agentId)).thenReturn(Optional.of(directionAgent));
        when(directionSpi.findById(drhId)).thenReturn(Optional.of(new Direction(drhId, "direction_rh", "DRH")));
        when(directionSpi.findById(directionId)).thenReturn(Optional.of(new Direction(directionId, "direction_rei", "DREI")));
        when(processusSpi.findById(processusId)).thenReturn(Optional.of(processus));
        when(templateSpi.findById(templateId)).thenReturn(Optional.of(template));
        when(processusSpi.save(any(InstanceProcessus.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ModifierAgentEntreeCommand command = new ModifierAgentEntreeCommand(
            "Corrigé", "Nom", "agent@example.test", "Agent", directionId, arrivee, "A1"
        );
        service.modifierAgentEntree(processusId, editeurId, command);

        ArgumentCaptor<AgentDirection> direction = ArgumentCaptor.forClass(AgentDirection.class);
        verify(agentDirectionSpi).save(direction.capture());
        assertEquals(arrivee, direction.getValue().dateArrivee());
        assertEquals(depart, direction.getValue().dateDepart());
        verifyNoInteractions(affectationSpi);
    }

    @Test
    void refuseUneDateDArriveeAbsente() {
        UUID editeurId = UUID.randomUUID();
        UUID drhId = UUID.randomUUID();
        when(agentSpi.findById(editeurId)).thenReturn(Optional.of(new AgentPersonnel(
            editeurId, "Editeur", "RH", "rh@example.test", Role.Admin,
            EtatAgent.actif, List.of(), List.of(), null
        )));
        when(agentDirectionSpi.findCurrentByAgentId(editeurId)).thenReturn(Optional.of(new AgentDirection(
            UUID.randomUUID(), null, null, "direction_rh", drhId, LocalDate.now(), null, editeurId, null
        )));
        when(directionSpi.findById(drhId)).thenReturn(Optional.of(new Direction(drhId, "direction_rh", "DRH")));

        ModifierAgentEntreeCommand command = new ModifierAgentEntreeCommand(
            "Nom", "Prénom", "agent@example.test", "Agent", UUID.randomUUID(), null, null
        );
        assertThrows(ResponseStatusException.class,
            () -> service.modifierAgentEntree(UUID.randomUUID(), editeurId, command));
        verify(agentDirectionSpi, never()).save(any());
    }
}
