// Cloudflare Pages equivalent of start.js's host routing.
// - /league on the main site redirects to league.<host>
// - every page path on league.<host> serves league.html
export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const host = url.hostname.replace(/^www\./i, "");
  const isLeague = /^league\./i.test(host);
  const path = url.pathname.replace(/\/+$/, "");

  if (!isLeague && /^\/league(\/.*)?$/i.test(path)) {
    return Response.redirect(`https://league.${host}/`, 301);
  }
  if (isLeague && !/\.[^/]+$/.test(url.pathname)) {
    // "/league" is the clean URL of league.html on Pages.
    return env.ASSETS.fetch(new URL("/league", url));
  }
  return next();
}
