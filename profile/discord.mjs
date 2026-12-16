export function discordProfile(links) {
  const link = links.find(({ icon }) => icon === 'Discord');
  const id = link?.url.match(/^https:\/\/discord\.com\/users\/(\d+)\/?$/)?.[1];
  return id ? { id, url: link.url } : null;
}

export async function fetchDiscordPresence(id) {
  const response = await fetch(`https://api.lanyard.rest/v1/users/${id}`, {
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Lanyard returned HTTP ${response.status}`);
  const { success, data } = await response.json();
  if (!success || !data?.discord_user?.username) throw new Error('Lanyard returned no Discord profile');

  const account = data.discord_user;
  const activity = data.activities?.find(({ type }) => type !== 4);
  const spotify = data.listening_to_spotify ? data.spotify : null;
  const customStatus = data.activities?.find(({ type }) => type === 4);
  let avatar;
  if (/^(a_)?[a-f0-9]{32}$/i.test(account.avatar)) {
    try {
      const image = await fetch(`https://cdn.discordapp.com/avatars/${id}/${account.avatar}.png?size=128`, {
        signal: AbortSignal.timeout(5000),
      });
      if (image.ok && image.headers.get('content-type')?.startsWith('image/png')) {
        avatar = Buffer.from(await image.arrayBuffer()).toString('base64');
      }
    } catch (error) {
      console.warn('Discord avatar unavailable:', error.message);
    }
  }
  return {
    name: account.global_name || account.display_name || account.username,
    username: account.username,
    status: data.discord_status,
    activity: spotify?.song || activity?.name || customStatus?.state,
    details: spotify?.artist || activity?.details || activity?.state,
    avatar,
  };
}
