// Import all-day birthday events and explicit birthday events with date-time starts.
function readBirthdayCalendar(source) {
  const candidate = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  if (!/^BEGIN:VCALENDAR\s*$/im.test(candidate)) throw new Error('Choose an iCalendar (.ics) export.');
  const results = [];
  for (const match of candidate.matchAll(/^BEGIN:VEVENT\s*\n([\s\S]*?)^END:VEVENT\s*$/gim)) {
    const body = match[1];
    const title = /^SUMMARY(?:;[^:\n]*)?:(.*)$/im.exec(body)?.[1]?.trim();
    const date = /^DTSTART(?:;[^:\n]*)?:(\d{4})(\d{2})(\d{2})(?:T\d{6}Z?)?\s*$/im.exec(body);
    if (!title || !date || !/\bbirthday\b/i.test(title) || /^STATUS:CANCELLED\s*$/im.test(body)) continue;
    const parsed = new Date(+date[1], +date[2] - 1, +date[3]);
    if (parsed.getMonth() + 1 !== +date[2] || parsed.getDate() !== +date[3]) continue;
    const name = title.replace(/\\([,;\\])/g, '$1').replace(/\\n/gi,' ').replace(/(?:['’]s?\s+)?\bbirthday\b/ig, '').replace(/^\s*(?:of\s+|for\s+|[-:–]\s*)|\s*[-:–]\s*$/gi, '').trim();
    if (name) results.push({name:name.slice(0,100),group:'Calendar import',date:date[2]+'-'+date[3]});
  }
  return results;
}
