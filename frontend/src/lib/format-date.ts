// Pevná časová zóna – server (UTC v kontejneru) i prohlížeč musí vyrenderovat stejné datum.
const formatter = new Intl.DateTimeFormat("cs-CZ", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Prague",
});

export function formatDate(isoDate: string): string {
  return formatter.format(new Date(isoDate));
}
