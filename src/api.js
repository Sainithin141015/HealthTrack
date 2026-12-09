export async function request(url, options, fallback = 'Something went wrong. Please try again.') {
  const response = await fetch(url, options).catch(() => {
    throw new Error('Could not connect. Check your connection and try again.');
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const error = new Error(payload?.message ?? fallback);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export function send(url, data = {}, method = 'POST') {
  return request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
