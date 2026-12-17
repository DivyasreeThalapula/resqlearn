import { once } from "node:events";

export const AUTH_COOKIE = "resq_token";

/** Starts the app on a random free port and returns a small request helper. */
export const startTestServer = async (app) => {
  const server = app.listen(0);
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const request = async (method, path, { body, cookie, headers = {} } = {}) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body !== undefined && { "content-type": "application/json" }),
        ...(cookie && { cookie }),
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    return { status: res.status, body: json, text, headers: res.headers, setCookies: res.headers.getSetCookie() };
  };

  const close = async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };

  return { baseUrl, request, close };
};

/** Finds the auth cookie in Set-Cookie headers: { value, attributes, raw }. */
export const findAuthCookie = (setCookies) => {
  const raw = setCookies.find((c) => c.startsWith(`${AUTH_COOKIE}=`));
  if (!raw) return null;
  const [pair, ...attrs] = raw.split(";").map((part) => part.trim());
  const attributes = Object.fromEntries(
    attrs.map((attr) => {
      const [key, ...rest] = attr.split("=");
      return [key.toLowerCase(), rest.length ? rest.join("=") : true];
    })
  );
  return { value: pair.slice(AUTH_COOKIE.length + 1), attributes, raw };
};

export const authCookieHeader = (token) => `${AUTH_COOKIE}=${token}`;
