package com.cese.process_entree_sortie.application.dto.agent.entree;

import java.time.LocalDate;
import java.util.UUID;

public record ModifierAgentEntreeCommand(
    String nom,
    String prenom,
    String email,
    String role,
    UUID directionId,
    LocalDate dateArrivee,
    String numeroBureau
) {}
