/** Leads www.blackoutgame.dev to the main address. */
export default {
  fetch(request: Request): Response {
    const { pathname, search } = new URL(request.url);
    return Response.redirect(`https://blackoutgame.dev${pathname}${search}`, 301);
  },
};
