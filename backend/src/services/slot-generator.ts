import { DateTime } from 'luxon';
import { SlotConfig } from '../types/index.js';

export type { SlotConfig };

/**
 * Generates ISO UTC slot timestamps for a campaign in a branch's local timezone.
 * Handles daylight saving transitions seamlessly via Luxon.
 */
export function generateLocalSlots(config: SlotConfig): Date[] {
  const slots: Date[] = [];
  const [startHour, startMin] = config.sendWindowStart.split(':').map(Number);
  const [endHour, endMin] = config.sendWindowEnd.split(':').map(Number);

  let currentDay = DateTime.fromISO(config.startDate, { zone: config.timezone }).startOf('day');
  const lastDay = DateTime.fromISO(config.endDate, { zone: config.timezone }).startOf('day');

  while (currentDay <= lastDay) {
    // Only schedule on allowed days of week (e.g. Mon-Sat = [1,2,3,4,5,6], Sun = 7 excluded)
    if (config.allowedDays.includes(currentDay.weekday)) {
      let slotTime = currentDay.set({ hour: startHour, minute: startMin, second: 0, millisecond: 0 });
      const windowEnd = currentDay.set({ hour: endHour, minute: endMin, second: 0, millisecond: 0 });

      // Slots strictly before windowEnd (e.g. 09:00, 09:02 ... up to 19:58 when windowEnd is 20:00)
      while (slotTime < windowEnd) {
        slots.push(slotTime.toUTC().toJSDate());
        slotTime = slotTime.plus({ minutes: config.slotIntervalMinutes });
      }
    }
    currentDay = currentDay.plus({ days: 1 });
  }

  return slots;
}
