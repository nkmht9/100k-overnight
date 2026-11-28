async function postJSON(url, body = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "API request failed");
  return data;
}

export const startGame = () => postJSON("/api/game/start", {});
export const submitTurn = (payload) => postJSON("/api/game/turn", payload);
export const fetchFinalReport = (payload) => postJSON("/api/game/report", payload);
