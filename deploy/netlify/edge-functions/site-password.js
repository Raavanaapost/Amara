// Keeps a preview private, like the Raavanaa site's preview-lock: while
// SITE_PASSWORD is set on this Netlify project, visitors must enter it. When
// another site passes a path on to this one (raavanaa.org/temp/amara), set the
// same password on both, since the browser sends the one it was asked for.
export default async (request, context) => {
  const password = Netlify.env.get('SITE_PASSWORD');
  if (!password) return context.next();

  const auth = request.headers.get('authorization') ?? '';
  if (auth.startsWith('Basic ')) {
    try {
      const decoded = atob(auth.slice(6));
      if (decoded.slice(decoded.indexOf(':') + 1) === password) return context.next();
    } catch {
      // Not readable: ask again.
    }
  }

  return new Response(
    "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><title>Amara preview</title><body style='font-family:system-ui;padding:40px 20px;text-align:center'><h1>Amara</h1><p>This preview is private.</p>",
    {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Raavanaa preview", charset="UTF-8"',
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': 'noindex',
      },
    },
  );
};

export const config = { path: '/*' };
