/** Convert a local date/time to ISO without silently normalizing impossible dates. */
export function parseBookingSchedule(
  date: string,
  time: string,
  now = Date.now(),
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    throw new Error("Use YYYY-MM-DD for date and HH:MM for time.");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const result = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    result.getFullYear() !== year ||
    result.getMonth() !== month - 1 ||
    result.getDate() !== day ||
    result.getHours() !== hour ||
    result.getMinutes() !== minute
  )
    throw new Error("Enter a valid date and time.");
  if (result.getTime() <= now) throw new Error("Choose a future appointment.");
  return result.toISOString();
}
