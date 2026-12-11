export function getTimeOfDayGreeting(now: Date): string {
  return now.getHours() < 12 ? "Buenos días" : "Buenas tardes"
}

/** Temporada navideña: del 1 al 25 de diciembre. */
export function isChristmasSeason(now: Date): boolean {
  return now.getMonth() === 11 && now.getDate() <= 25
}
