// ENKI Modular Notification & Status Hub
// Manages system alerts, friendly user messages, timeout notices, and retry prompts.

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: string;
  onRetry?: () => void;
  autoDismissMs?: number;
}

class NotificationServiceEngine {
  private listeners: Set<(notifications: SystemNotification[]) => void> = new Set();
  private notifications: SystemNotification[] = [];

  public notify(title: string, message: string, type: NotificationType = 'info', onRetry?: () => void, autoDismissMs: number = 6000): string {
    const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const notification: SystemNotification = {
      id,
      title,
      message,
      type,
      timestamp: new Date().toISOString(),
      onRetry,
      autoDismissMs
    };

    this.notifications = [notification, ...this.notifications.slice(0, 4)];
    this.broadcast();

    if (autoDismissMs > 0 && !onRetry) {
      setTimeout(() => {
        this.dismiss(id);
      }, autoDismissMs);
    }

    return id;
  }

  public dismiss(id: string): void {
    this.notifications = this.notifications.filter(n => n.id !== id);
    this.broadcast();
  }

  public getActiveNotifications(): SystemNotification[] {
    return [...this.notifications];
  }

  public subscribe(callback: (notifications: SystemNotification[]) => void): () => void {
    this.listeners.add(callback);
    callback(this.getActiveNotifications());
    return () => this.listeners.delete(callback);
  }

  private broadcast(): void {
    const list = this.getActiveNotifications();
    this.listeners.forEach(cb => cb(list));
  }
}

export const NotificationService = new NotificationServiceEngine();
