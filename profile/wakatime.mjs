import { setTimeout } from 'node:timers/promises';

export async function fetchWakaTime(accessToken) {
  const url = 'https://api.wakatime.com/api/v1/users/current/stats/last_7_days';
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    }).catch(() => {
      throw new Error('Could not reach the WakaTime API');
    });
    if (!response.ok) throw new Error(`WakaTime returned HTTP ${response.status}`);
    if (response.status !== 202) {
      const { data } = await response.json().catch(() => {
        throw new Error('WakaTime returned invalid JSON');
      });
      if (data?.is_up_to_date !== false) return weeklySnapshot(data);
    }
    if (attempt === 0) await setTimeout(2000);
  }
  throw new Error('WakaTime is still calculating the weekly stats');
}

function weeklySnapshot(data) {
  const start = new Date(data?.start ?? NaN);
  const end = new Date(data?.end ?? NaN);
  if (!Array.isArray(data?.languages) || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
    throw new Error('WakaTime returned an invalid week');
  }

  const date = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: data.timezone || 'UTC',
  });
  const languages = data.languages.map(({ name, text, percent }) => {
    if (typeof name !== 'string' || typeof text !== 'string' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new Error('WakaTime returned invalid language stats');
    }
    return { name, duration: text, percent };
  });
  return {
    range: `${date.format(start)} – ${date.format(end)}`,
    languages: languages.filter(({ percent }) => percent > 0).sort((a, b) => b.percent - a.percent).slice(0, 5),
  };
}
