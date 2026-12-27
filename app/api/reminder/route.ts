export const dynamic = "force-dynamic";
export async function GET() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Orbit//EN", "BEGIN:VEVENT", `UID:${day}@orbit`, `DTSTAMP:${day}T000000Z`, `DTSTART:${day}T140000Z`, "DURATION:PT10M", "RRULE:FREQ=DAILY;COUNT=14", "SUMMARY:Orbit daily check-in", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Submit today's screenshot", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return new Response(ics, { headers: { "Content-Type": "text/calendar", "Content-Disposition": 'attachment; filename="orbit-reminder.ics"' } });
}
