import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

// Retired endpoint. Auth email delivery is handled by the Supabase project's
// current mail configuration. Do not attach this function as an Auth email hook.
Deno.serve((req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'cache-control': 'no-store',
        'access-control-allow-methods': 'POST, OPTIONS',
      },
    });
  }

  return new Response(JSON.stringify({ error: 'retired_endpoint' }), {
    status: 410,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
});
