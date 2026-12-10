/** Time and date for the idle screen and the clock column. */
export function clockText(now = new Date()): { time: string; date: string } {
  return {
    time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }),
  };
}
