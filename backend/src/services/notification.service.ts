import { prisma } from "@/lib/prisma";
import { Server } from "socket.io";

export class NotificationService {
  /**
   * Send a notification to an employee
   */
  static async sendNotification(data: {
    recipient_id: string;
    type: string;
    title: string;
    body: string;
    related_entity_type?: string;
    related_entity_id?: string;
  }, io: Server) {
    const notification = await prisma.notification.create({
      data: {
        recipient_id: data.recipient_id,
        type: data.type,
        title: data.title,
        body: data.body,
        related_entity_type: data.related_entity_type || null,
        related_entity_id: data.related_entity_id || null,
        read: false
      }
    });

    // Emit event through socket
    io.to(`employee_${data.recipient_id}`).emit("new_notification", {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      related_entity_type: notification.related_entity_type,
      related_entity_id: notification.related_entity_id,
      created_at: notification.created_at
    });

    return notification;
  }

  /**
   * Get paginated notifications for an employee
   */
  static async getNotifications(employeeId: string, filters: { unread_only?: boolean, limit: number, page: number }) {
    const where: any = { recipient_id: employeeId };
    if (filters.unread_only) where.read = false;

    const [total, notifications] = await prisma.$transaction([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: { created_at: "desc" },
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit
      })
    ]);

    return {
      total,
      page: filters.page,
      limit: filters.limit,
      notifications
    };
  }

  /**
   * Mark a notification as read
   */
  static async markAsRead(notificationId: string, employeeId: string) {
    const notification = await prisma.notification.findFirst({
      where: { id: notificationId, recipient_id: employeeId }
    });

    if (!notification) {
      throw { status: 404, message: "Notification not found", code: "NOT_FOUND" };
    }

    return prisma.notification.update({
      where: { id: notificationId },
      data: { read: true }
    });
  }
}
