export function getTimeOfDayGreeting(now: Date): string {
  return now.getHours() < 12 ? "Buenos días" : "Buenas tardes"
}

/** Temporada navideña: del 1 de diciembre al 6 de enero (Día de Reyes). */
export function isChristmasSeason(now: Date): boolean {
  const month = now.getMonth()
  const day = now.getDate()
  return (month === 11 && day >= 1) || (month === 0 && day <= 6)
}
