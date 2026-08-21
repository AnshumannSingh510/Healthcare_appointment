import crypto from 'crypto';
import { prisma } from '../config/prisma';
import { config } from '../config/env';

export class SlotLockService {
  /**
   * Acquire a temporary hold on a time slot for 5 minutes.
   */
  static async holdSlot(
    doctorId: string,
    appointmentDate: string,
    startTime: string,
    endTime: string,
    patientId: string
  ): Promise<{ holdToken: string; expiresAt: Date; expiresInSeconds: number }> {
    // 1. Check if doctor exists and has active profile
    const doctor = await prisma.user.findFirst({
      where: { id: doctorId, role: 'DOCTOR' },
      include: { doctorProfile: true },
    });

    if (!doctor || !doctor.doctorProfile) {
      throw { statusCode: 404, message: 'Doctor not found.' };
    }

    // 2. Check if doctor is on approved leave for this date
    const leave = await prisma.doctorLeave.findFirst({
      where: {
        doctorId,
        status: 'APPROVED',
        startDate: { lte: appointmentDate },
        endDate: { gte: appointmentDate },
      },
    });

    if (leave) {
      throw {
        statusCode: 400,
        message: 'Doctor is unavailable on this date due to approved scheduled leave.',
      };
    }

    // 3. Check if slot is already booked in confirmed appointments
    const existingAppointment = await prisma.appointment.findFirst({
      where: {
        doctorId,
        appointmentDate,
        startTime,
        status: { in: ['CONFIRMED', 'IN_PROGRESS', 'PENDING'] },
      },
    });

    if (existingAppointment) {
      throw {
        statusCode: 409,
        message: 'This slot has already been booked by another patient.',
        code: 'SLOT_ALREADY_BOOKED',
      };
    }

    const now = new Date();

    // 4. Check if there is an active hold by another patient
    const activeHold = await prisma.slotHold.findFirst({
      where: {
        doctorId,
        appointmentDate,
        startTime,
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
    });

    if (activeHold) {
      if (activeHold.patientId === patientId) {
        // Extend current user's existing hold
        const newExpiresAt = new Date(now.getTime() + config.slotHoldDurationMinutes * 60 * 1000);
        await prisma.slotHold.update({
          where: { id: activeHold.id },
          data: { expiresAt: newExpiresAt },
        });

        const expiresInSeconds = Math.max(0, Math.floor((newExpiresAt.getTime() - now.getTime()) / 1000));
        return {
          holdToken: activeHold.holdToken,
          expiresAt: newExpiresAt,
          expiresInSeconds,
        };
      } else {
        throw {
          statusCode: 409,
          message: 'This slot is currently held by another patient during checkout. Please choose another slot or retry in a few minutes.',
          code: 'SLOT_HELD_BY_OTHER',
        };
      }
    }

    // 5. Invalidate any stale holds by this patient for other slots
    await prisma.slotHold.updateMany({
      where: {
        patientId,
        status: 'ACTIVE',
      },
      data: { status: 'RELEASED' },
    });

    // 6. Create new SlotHold
    const holdToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(now.getTime() + config.slotHoldDurationMinutes * 60 * 1000);

    await prisma.slotHold.create({
      data: {
        doctorId,
        appointmentDate,
        startTime,
        endTime,
        patientId,
        holdToken,
        expiresAt,
        status: 'ACTIVE',
      },
    });

    const expiresInSeconds = config.slotHoldDurationMinutes * 60;

    return {
      holdToken,
      expiresAt,
      expiresInSeconds,
    };
  }

  /**
   * Release an active slot hold
   */
  static async releaseHold(holdToken: string, patientId: string): Promise<boolean> {
    const hold = await prisma.slotHold.findFirst({
      where: { holdToken, patientId, status: 'ACTIVE' },
    });

    if (!hold) return false;

    await prisma.slotHold.update({
      where: { id: hold.id },
      data: { status: 'RELEASED' },
    });

    return true;
  }

  /**
   * Validate hold when confirming the booking
   */
  static async validateHold(
    doctorId: string,
    appointmentDate: string,
    startTime: string,
    patientId: string,
    holdToken?: string
  ): Promise<boolean> {
    const now = new Date();

    if (holdToken) {
      const hold = await prisma.slotHold.findFirst({
        where: {
          holdToken,
          doctorId,
          appointmentDate,
          startTime,
          patientId,
          status: 'ACTIVE',
          expiresAt: { gt: now },
        },
      });
      if (hold) return true;
    }

    // If no hold token provided, verify no OTHER active hold exists
    const otherHold = await prisma.slotHold.findFirst({
      where: {
        doctorId,
        appointmentDate,
        startTime,
        patientId: { not: patientId },
        status: 'ACTIVE',
        expiresAt: { gt: now },
      },
    });

    return !otherHold;
  }

  /**
   * Cleanup expired holds (called periodically by cron)
   */
  static async cleanupExpiredHolds(): Promise<number> {
    const result = await prisma.slotHold.updateMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lt: new Date() },
      },
      data: { status: 'EXPIRED' },
    });
    return result.count;
  }
}
