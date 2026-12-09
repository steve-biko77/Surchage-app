import { getGoogleAccessToken } from "./auth";
import { todayISO } from "@/lib/domain/services";

const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

async function appelCalendar(path: string, init?: RequestInit) {
  const accessToken = await getGoogleAccessToken();
  const response = await fetch(`${CALENDAR_API}${path}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) {
    const corps = await response.text();
    throw new Error(`Appel Google Calendar echoue (${response.status}) : ${corps}`);
  }
  return response.json();
}

/** Cree un calendrier secondaire (calendars.insert) et retourne son id Google. */
export async function creerCalendrierSecondaire(nom: string): Promise<string> {
  const calendrier = (await appelCalendar("/calendars", {
    method: "POST",
    body: JSON.stringify({ summary: nom, timeZone: "Europe/Paris" }),
  })) as { id: string };
  return calendrier.id;
}

/**
 * Cree l'evenement recurrent d'ancrage a 6h00, une seule fois -- Calendar gere
 * seul la recurrence ensuite (RRULE:FREQ=DAILY), aucun cron necessaire pour celui-la.
 * Heure locale + timeZone (plutot qu'un instant UTC fixe) pour que la recurrence
 * traverse les changements d'heure ete/hiver sans glisser.
 */
export async function creerEvenementAncrage(calendarId: string): Promise<void> {
  const date = todayISO();
  await appelCalendar(`/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: "POST",
    body: JSON.stringify({
      summary: "📓 Remplir ta journée",
      start: { dateTime: `${date}T06:00:00`, timeZone: "Europe/Paris" },
      end: { dateTime: `${date}T06:05:00`, timeZone: "Europe/Paris" },
      recurrence: ["RRULE:FREQ=DAILY"],
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] },
    }),
  });
}

/** Cree un evenement ponctuel de rappel (nudge adaptatif), demarre dans 2 min. */
export async function creerEvenementRappel(calendarId: string, titre: string): Promise<void> {
  const debut = new Date(Date.now() + 2 * 60 * 1000);
  const fin = new Date(debut.getTime() + 5 * 60 * 1000);
  await appelCalendar(`/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: "POST",
    body: JSON.stringify({
      summary: titre,
      start: { dateTime: debut.toISOString() },
      end: { dateTime: fin.toISOString() },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] },
    }),
  });
}

export type EvenementCalendarJour = {
  id: string;
  titre: string;
  heure: string;
  touteLaJournee: boolean;
};

/** Lit les rendez-vous du calendrier principal sans les enregistrer ni les modifier. */
export async function lireEvenementsCalendarDuJour(date: string): Promise<EvenementCalendarJour[]> {
  // Fenêtre élargie en UTC, puis filtrage sur la date Europe/Paris : cela couvre
  // les événements locaux et les journées de 23/25 heures lors du changement d'heure.
  const centre = new Date(`${date}T12:00:00Z`);
  const timeMin = new Date(centre.getTime() - 36 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(centre.getTime() + 36 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "50",
  });
  const result = (await appelCalendar(`/calendars/primary/events?${params}`)) as {
    items?: Array<{
      id?: string;
      summary?: string;
      start?: { date?: string; dateTime?: string };
      end?: { date?: string; dateTime?: string };
      status?: string;
    }>;
  };
  const jourParis = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (result.items ?? []).flatMap((event) => {
    if (!event.id || event.status === "cancelled" || !event.start) return [];
    const allDay = Boolean(event.start.date);
    const startsAt = event.start.dateTime ? new Date(event.start.dateTime) : null;
    const eventDate = event.start.date ?? (startsAt ? jourParis.format(startsAt) : "");
    if (eventDate !== date) return [];
    const heure = allDay || !startsAt
      ? "Toute la journée"
      : new Intl.DateTimeFormat("fr-FR", {
          timeZone: "Europe/Paris",
          hour: "2-digit",
          minute: "2-digit",
        }).format(startsAt);
    return [{
      id: event.id,
      titre: event.summary?.trim() || "Événement sans titre",
      heure,
      touteLaJournee: allDay,
    }];
  });
}
