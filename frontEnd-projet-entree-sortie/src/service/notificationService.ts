import apiClient from '@/lib/axios';
import { getCurrentAgentDisplay } from '@/utils/currentAgent';

// Type correspondant au NotificationDTO du backend
export type NotificationDTO = {
  id: string;
  niveauNotification: 'alerte' | 'information' | 'rappel';
  object: string;
  dateEnvoie: string; // ISO date string
  directionEnvoyeur: string | null;
  agentAyantRecuNotificaiton: string[]; // Liste des UUIDs des agents
  processusId: string | null; // UUID du processus lié
};

// Type pour les notifications formatées pour le frontend
export type NotificationFormatted = {
  id: string;
  Niveau: 'tache' | 'alerte' | 'information' | 'rappel'; // 'tache' pour compatibilité, mais backend utilise 'rappel'
  dateEnvoie: string;
  Direction: string;
  agent: {
    nomPrenom: string;
    direction: string;
  };
  Description: string;
  processusId?: string;
};

// Service pour les notifications
export const notificationService = {
  // Récupérer toutes les notifications d'un agent
  async getNotificationsByAgent(agentId: string): Promise<NotificationFormatted[]> {
    const response = await apiClient.get<NotificationDTO[]>(`/api/notifications/agent/${agentId}`);
    return this.formatNotifications(response.data);
  },

  // Récupérer les notifications non lues d'un agent
  async getUnreadNotificationsByAgent(agentId: string): Promise<NotificationFormatted[]> {
    const response = await apiClient.get<NotificationDTO[]>(`/api/notifications/agent/${agentId}/non-lues`);
    return this.formatNotifications(response.data);
  },

  // Compter les notifications non lues
  async countUnreadNotifications(agentId: string): Promise<number> {
    const response = await apiClient.get<number>(`/api/notifications/agent/${agentId}/count-non-lues`);
    return response.data;
  },

  // Marquer une notification comme lue
  async markNotificationAsRead(notificationId: string): Promise<void> {
    await apiClient.put(`/api/notifications/${notificationId}/marquer-lu`);
  },

  // Marquer toutes les notifications d'un agent comme lues
  async markAllNotificationsRead(agentId: string): Promise<void> {
    await apiClient.put(`/api/notifications/agent/${agentId}/marquer-toutes-lues`);
  },

  // Supprimer une notification
  async deleteNotification(notificationId: string): Promise<void> {
    await apiClient.delete(`/api/notifications/${notificationId}`);
  },

  // Formater les notifications du backend vers le format frontend
  formatNotifications(notifications: NotificationDTO[]): NotificationFormatted[] {
    const agent = getCurrentAgentDisplay();

    return notifications.map((notification) => ({
      id: notification.id,
      Niveau: notification.niveauNotification === 'rappel'
        ? 'tache'
        : notification.niveauNotification,
      dateEnvoie: new Date(notification.dateEnvoie).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
      }),
      Direction: notification.directionEnvoyeur || agent.direction,
      agent: {
        nomPrenom: agent.nom,
        direction: agent.direction,
      },
      Description: notification.object,
      processusId: notification.processusId || undefined,
    }));
  }
};
