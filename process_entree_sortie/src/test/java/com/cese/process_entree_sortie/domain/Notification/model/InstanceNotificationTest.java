package com.cese.process_entree_sortie.domain.Notification.model;

import com.cese.process_entree_sortie.domain.utils.ValueObject.NiveauNotification;
import com.cese.process_entree_sortie.domain.utils.ValueObject.TacheType;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class InstanceNotificationTest {

    @Test
    void accepteUneNotificationLieeAUnGroupe() {
        UUID groupeId = UUID.randomUUID();

        InstanceNotification notification = new InstanceNotification(
                UUID.randomUUID(), NiveauNotification.information, "Groupe disponible",
                TacheType.groupeTache, null, groupeId, null, List.of());

        assertEquals(groupeId, notification.groupeTacheId());
    }

    @Test
    void accepteUneNotificationLieeAUneTache() {
        UUID tacheId = UUID.randomUUID();

        InstanceNotification notification = new InstanceNotification(
                UUID.randomUUID(), NiveauNotification.information, "Tache disponible",
                TacheType.tache, null, null, tacheId, List.of());

        assertEquals(tacheId, notification.tacheId());
    }

    @Test
    void refuseUneNotificationSansSonGroupeOuSaTache() {
        assertThrows(IllegalArgumentException.class, () -> new InstanceNotification(
                UUID.randomUUID(), NiveauNotification.information, "Groupe disponible",
                TacheType.groupeTache, null, null, UUID.randomUUID(), List.of()));
        assertThrows(IllegalArgumentException.class, () -> new InstanceNotification(
                UUID.randomUUID(), NiveauNotification.information, "Tache disponible",
                TacheType.tache, null, UUID.randomUUID(), null, List.of()));
    }
}
