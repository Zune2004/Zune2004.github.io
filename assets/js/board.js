(function () {
  const dateFormat = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const validWeek = gw => Number.isInteger(gw) && gw >= 1 && gw <= 38;

  function deadlineTime(value) {
    if (typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return NaN;
    const date = value.slice(0, 10);
    const day = new Date(date + 'T00:00:00Z');
    return Number.isFinite(day.getTime()) && day.toISOString().startsWith(date) ? Date.parse(value) : NaN;
  }

  function countdownText(ms) {
    let seconds = Math.ceil(ms / 1000);
    const days = Math.floor(seconds / 86400);
    seconds %= 86400;
    const pad = n => String(n).padStart(2, '0');
    const time = [
      Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60,
    ].map(pad).join(':');
    return days ? `${days}D ${time}` : time;
  }

  function deadlineStatus(fixtures, now) {
    const end = deadlineTime(fixtures?.deadline);
    if (!validWeek(fixtures?.next_gw) || !Number.isFinite(end)) {
      return { deadlineLabel: 'No upcoming deadline', gameweek: '', countdown: '', deadlineNote: '' };
    }
    const remaining = end - now;
    const when = `${dateFormat.format(end)} IST`;
    return {
      deadlineLabel: remaining > 0 ? 'Next gameweek' : 'Last deadline',
      gameweek: `GW${fixtures.next_gw}`,
      countdown: remaining > 0 ? countdownText(remaining) : 'LOCKED',
      deadlineNote: remaining > 0 ? when : `Deadline passed ${when}.`,
    };
  }

  function picksStatus(picks, nextWeek) {
    if (!validWeek(picks?.gw)) {
      return {
        captainLabel: 'Captain', captain: 'Not available', captainNote: '',
        transferLabel: 'Transfer', transfer: 'Not available', chips: '',
        elevenLabel: "Bot's eleven", eleven: 'Not available', prediction: '',
        picksNote: '', accuracyNote: 'Not available right now', accuracy: [],
      };
    }
    const gw = `GW${picks.gw}`;
    const age = nextWeek - picks.gw;
    const current = age === 0;
    const past = age > 0;
    const label = name => `${name} · ${gw}${past ? ' (last published call)' : current ? (picks.early ? ' early call' : ' call') : ''}`;
    const dated = picks.updated ? ` (updated ${picks.updated})` : '';
    const accuracy = (Array.isArray(picks.accuracy) ? picks.accuracy : []).filter(row =>
      validWeek(row?.gw) && [row.mae, row.actual, row.predicted].every(Number.isFinite));
    const result = accuracy.find(row => row.gw === picks.gw);
    const transfers = Array.isArray(picks.transfers) ? picks.transfers : null;
    const moves = transfers?.filter(move => move && typeof move.out === 'string' && typeof move.in === 'string')
      .map(move => `${move.out} → ${move.in}`);
    const transfer = transfers?.length === 0 ? 'Roll it' : moves?.join(', ') || 'Not available';
    const chipName = { 'play wildcard': 'wildcard', 'play free hit': 'free hit' }[picks.chips];
    const squad = chipName && Array.isArray(picks.chipSquad) && picks.chipSquad.length > 0 &&
      picks.chipSquad.every(name => typeof name === 'string') ? picks.chipSquad : null;
    const chip = chipName ? ` without the ${chipName}` : '';
    const captain = typeof picks.captain === 'string' && picks.captain.trim() ? picks.captain : null;
    const captainNote = captain && current ? `The bot's ${picks.early ? 'early ' : ''}pick` : '';
    return {
      captainLabel: captain ? label('Captain') : 'Captain', captain: captain || 'Not available',
      captainNote: squad && !squad.includes(picks.captain) && captainNote ? `${captainNote}${chip}` : captainNote,
      transferLabel: label(squad ? (chipName === 'wildcard' ? 'Wildcard squad' : 'Free hit squad') : chipName ? `Transfer${chip}` : 'Transfer'),
      transfer: squad ? squad.join(', ') : transfer, chips: picks.chips ? `Chips: ${picks.chips}` : '',
      elevenLabel: label("Bot's eleven"),
      eleven: result ? `${result.actual} pts` : Number.isFinite(picks.expected) ? `${picks.expected} xP` : 'Not available',
      prediction: result ? `predicted ${Math.round(result.predicted)}${chip}` : Number.isFinite(picks.expected) ? `expected points${chip}` : '',
      picksNote: `The bot's picks shown here are ${picks.early ? 'early picks for' : 'from'} ${gw}${past ? `, ${age} gameweek${age === 1 ? '' : 's'} ago` : ''}${dated}.${picks.early ? ' Its final picks can differ.' : ''}`,
      accuracyNote: accuracy.length
        ? `Points for the bot's eleven, predicted and actual, logged every gameweek.${picks.updated ? ` Updated ${picks.updated}.` : ''}`
        : 'Not available right now',
      accuracy: accuracy.map(row => ({
        label: `GW${row.gw} · error ${row.mae.toFixed(2)} pts per player`,
        score: `XI ${Math.round(row.predicted)} → ${row.actual}`,
      })),
    };
  }

  function matchday(fixtures, picks, now) {
    const deadline = deadlineStatus(fixtures, now);
    return {
      ...deadline,
      ...picksStatus(picks, deadline.gameweek ? fixtures.next_gw : undefined),
      average: Number.isFinite(fixtures?.current_avg) ? `${fixtures.current_avg} pts` : '--',
      top: validWeek(fixtures?.current_gw) && Number.isFinite(fixtures.current_top)
        ? `GW${fixtures.current_gw} · top score ${fixtures.current_top}` : '',
    };
  }

  function describeChance(p) {
    const number = p.toFixed(2);
    const hundredths = Math.round(Number(number) * 100);
    if (hundredths === 0) return { number, words: 'almost never' };
    if (hundredths >= 95) return { number, words: 'almost always' };
    if (hundredths >= 30) return { number, words: `about ${Math.round(hundredths / 10)} times in 10` };
    return { number, words: `about 1 time in ${Math.round(100 / hundredths)}` };
  }

  globalThis.MatchdayBoard = { matchday, deadlineStatus, describeChance };
})();
