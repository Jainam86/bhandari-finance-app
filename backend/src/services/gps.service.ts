import { prisma } from "@/lib/prisma";
import Decimal from "decimal.js";
import { z } from "zod";
import { pingSchema } from "../routes/gps.routes";

type PingInput = z.infer<typeof pingSchema>;

interface GpsLiveResponse {
  employee_id: string;
  full_name: string;
  emp_id: string;
  role: string;
  latitude: string;
  longitude: string;
  accuracy: string | null;
  updated_at: Date;
}

interface GpsHistoryResponse {
  latitude: string;
  longitude: string;
  recorded_at: Date;
}

export class GpsService {
  /**
   * Core Tracking
   */
  static async pingLocation(employeeId: string, data: PingInput) {
    const lastPoint = await prisma.gpsHistory.findFirst({
      where: { employee_id: employeeId },
      orderBy: { recorded_at: "desc" }
    });

    let stored = false;
    if (!lastPoint) {
      stored = true;
    } else {
      const distance = haversineDistance(
        lastPoint.latitude.toNumber(),
        lastPoint.longitude.toNumber(),
        data.latitude,
        data.longitude
      );
      if (distance > 50) {
        stored = true;
      }
    }

    if (stored) {
      await prisma.gpsHistory.create({
        data: {
          employee_id: employeeId,
          latitude: new Decimal(data.latitude),
          longitude: new Decimal(data.longitude),
        }
      });
    }

    await prisma.gpsLive.upsert({
      where: { employee_id: employeeId },
      update: {
        latitude: new Decimal(data.latitude),
        longitude: new Decimal(data.longitude),
        accuracy: data.accuracy ? new Decimal(data.accuracy) : null,
        updated_at: new Date()
      },
      create: {
        employee_id: employeeId,
        latitude: new Decimal(data.latitude),
        longitude: new Decimal(data.longitude),
        accuracy: data.accuracy ? new Decimal(data.accuracy) : null,
      }
    });

    return { stored };
  }

  /**
   * Administrative Views
   */
  static async getLiveLocations(requestedRole: string, requestedBy: string): Promise<GpsLiveResponse[]> {
    const where: any = {};
    
    if (requestedRole === "ROUTE_MANAGER") {
      const managedRoutes = await prisma.route.findMany({
        where: { manager_id: requestedBy },
        select: { id: true }
      });
      const routeIds = managedRoutes.map(r => r.id);
      
      const today = new Date();
      const start = new Date(new Date(today).setHours(0, 0, 0, 0));
      const end = new Date(new Date(today).setHours(23, 59, 59, 999));
      
      const activeSessions = await prisma.collectionSession.findMany({
        where: {
          route_id: { in: routeIds },
          session_date: { gte: start, lte: end }
        },
        select: { assigned_employee_id: true }
      });
      
      where.employee_id = { in: activeSessions.map(e => e.assigned_employee_id) };
    }

    const live = await prisma.gpsLive.findMany({
      where,
      include: {
        employee: {
          select: { full_name: true, emp_id: true, role: true }
        }
      }
    });

    return live.map(l => ({
      employee_id: l.employee_id,
      full_name: l.employee.full_name,
      emp_id: l.employee.emp_id,
      role: l.employee.role,
      latitude: l.latitude.toString(),
      longitude: l.longitude.toString(),
      accuracy: l.accuracy?.toString() || null,
      updated_at: l.updated_at
    }));
  }

  static async getRouteReplay(employeeId: string, dateStr: string, requestedRole: string, requestedBy: string): Promise<GpsHistoryResponse[]> {
    if (requestedRole === "ROUTE_MANAGER") {
      const dateObj = new Date(dateStr);
      const start = new Date(new Date(dateObj).setHours(0, 0, 0, 0));
      const end = new Date(new Date(dateObj).setHours(23, 59, 59, 999));

      const sessions = await prisma.collectionSession.findMany({
        where: {
          assigned_employee_id: employeeId,
          session_date: { gte: start, lte: end }
        },
        include: { route: true }
      });
      
      const ownsAny = sessions.some(s => s.route.manager_id === requestedBy);
      if (!ownsAny) throw { status: 403, message: "You don't have access to this employee's replay for the selected date", code: "FORBIDDEN" };
    }

    const start = new Date(new Date(dateStr).setHours(0, 0, 0, 0));
    const end = new Date(new Date(dateStr).setHours(23, 59, 59, 999));

    const history = await prisma.gpsHistory.findMany({
      where: {
        employee_id: employeeId,
        recorded_at: { gte: start, lte: end }
      },
      orderBy: { recorded_at: "asc" }
    });

    return history.map(h => ({
      latitude: h.latitude.toString(),
      longitude: h.longitude.toString(),
      recorded_at: h.recorded_at
    }));
  }

  /**
   * Suspicious Activity
   */
  static async getSuspiciousActivity(filters: { from_date?: string, to_date?: string, employee_id?: string, reviewed?: boolean }) {
    const where: any = {};
    if (filters.employee_id) where.employee_id = filters.employee_id;
    if (filters.reviewed !== undefined) where.reviewed = filters.reviewed;
    if (filters.from_date || filters.to_date) {
      where.flagged_at = {};
      if (filters.from_date) where.flagged_at.gte = new Date(filters.from_date);
      if (filters.to_date) where.flagged_at.lte = new Date(filters.to_date);
    }

    const logs = await prisma.suspiciousActivityLog.findMany({
      where,
      orderBy: { flagged_at: "desc" }
    });

    return Promise.all(logs.map(async l => {
      const emp = await prisma.employee.findUnique({ 
        where: { id: l.employee_id }, 
        select: { full_name: true, emp_id: true } 
      });
      return {
        id: l.id,
        employee_id: l.employee_id,
        employee_name: emp?.full_name || "Unknown",
        emp_id: emp?.emp_id || "N/A",
        collection_entry_id: l.collection_entry_id,
        loan_account_id: l.loan_account_id,
        distance_metres: l.distance_metres.toString(),
        flagged_at: l.flagged_at,
        reviewed: l.reviewed,
        reviewed_by: l.reviewed_by,
        reviewed_at: l.reviewed_at
      };
    }));
  }

  static async markReviewed(logId: string, reviewedBy: string) {
    return prisma.suspiciousActivityLog.update({
      where: { id: logId },
      data: {
        reviewed: true,
        reviewed_by: reviewedBy,
        reviewed_at: new Date()
      }
    });
  }
}

/**
 * Helper: Haversine distance in metres
 */
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // metres
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}
