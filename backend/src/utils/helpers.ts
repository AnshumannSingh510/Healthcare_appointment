import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { AuthUserPayload } from '../types';

export const hashPassword = async (password: string): Promise<string> => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

export const comparePassword = async (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

export const generateJwt = (payload: AuthUserPayload): string => {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn as any });
};

export const verifyJwt = (token: string): AuthUserPayload | null => {
  try {
    return jwt.verify(token, config.jwtSecret) as AuthUserPayload;
  } catch (err) {
    return null;
  }
};

/**
 * Generate time slots (HH:mm) based on start time, end time, and interval in minutes.
 * Example: '09:00', '17:00', 30 -> ['09:00'-'09:30', '09:30'-'10:00', ...]
 */
export const generateTimeSlots = (
  startHour: string,
  endHour: string,
  intervalMinutes: number
): { startTime: string; endTime: string }[] => {
  const slots: { startTime: string; endTime: string }[] = [];

  const [startH, startM] = startHour.split(':').map(Number);
  const [endH, endM] = endHour.split(':').map(Number);

  let currentMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  while (currentMinutes + intervalMinutes <= endMinutes) {
    const startHourStr = String(Math.floor(currentMinutes / 60)).padStart(2, '0');
    const startMinStr = String(currentMinutes % 60).padStart(2, '0');

    const nextMinutes = currentMinutes + intervalMinutes;
    const endHourStr = String(Math.floor(nextMinutes / 60)).padStart(2, '0');
    const endMinStr = String(nextMinutes % 60).padStart(2, '0');

    slots.push({
      startTime: `${startHourStr}:${startMinStr}`,
      endTime: `${endHourStr}:${endMinStr}`,
    });

    currentMinutes += intervalMinutes;
  }

  return slots;
};

/**
 * Format date to YYYY-MM-DD string
 */
export const formatDateString = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

/**
 * Check if a given date string is today or in the future
 */
export const isDateTodayOrFuture = (dateStr: string): boolean => {
  const target = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return target >= today;
};

/**
 * Add days to YYYY-MM-DD string
 */
export const addDaysToDate = (dateStr: string, days: number): string => {
  const date = new Date(`${dateStr}T00:00:00`);
  date.setDate(date.getDate() + days);
  return formatDateString(date);
};

/**
 * Map frequency string to scheduled daily slots
 */
export const getScheduleSlotsForFrequency = (frequency: string): ('MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT')[] => {
  const lower = frequency.toLowerCase();
  if (lower.includes('three') || lower.includes('3 times') || lower.includes('tid')) {
    return ['MORNING', 'AFTERNOON', 'NIGHT'];
  }
  if (lower.includes('twice') || lower.includes('2 times') || lower.includes('bid')) {
    return ['MORNING', 'NIGHT'];
  }
  if (lower.includes('four') || lower.includes('4 times') || lower.includes('qid')) {
    return ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'];
  }
  if (lower.includes('bedtime') || lower.includes('night')) {
    return ['NIGHT'];
  }
  // Default to once daily morning
  return ['MORNING'];
};
