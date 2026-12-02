/** One flag per page load: a reload starts a new Visit (bestiary-story 51.2). Nothing is persisted. */
let drawn = false;

export function creatureDrawnThisVisit(): boolean {
  return drawn;
}

export function markCreatureDrawn(): void {
  drawn = true;
}
