
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/mt5" && request.method === "POST") {
      if (request.headers.get("Authorization") !== `Bearer ${env.ROBOT_TOKEN}`) {
        return Response.json({ error: "Akses ditolak" }, { status: 401 });
      }

      let data;
      try {
        data = await request.json();
      } catch {
        return Response.json({ error: "JSON tidak valid" }, { status: 400 });
      }

      await env.ROBOT_DATA.put("latest", JSON.stringify({
        ...data,
        received_at: new Date().toISOString()
      }), { expirationTtl: 86400 });

      return Response.json({ status: "TERSIMPAN" });
    }

    if (url.pathname === "/api/mt5" && request.method === "GET") {
      const data = await env.ROBOT_DATA.get("latest");
      return Response.json(data ? JSON.parse(data) : {
        status: "MENUNGGU DATA MT5"
      });
    }

    return env.ASSETS.fetch(request);
  }
};
