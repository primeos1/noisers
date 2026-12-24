<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps successful anonymous GET responses for a short time so repeated visits
 * don't each run dozens of queries against the remote database. Any write
 * (POST/PUT/PATCH/DELETE) empties the cache, so admin edits show up at once.
 * Requests that carry a token are never cached or served from the cache.
 */
class CachePublicApi
{
    private const TTL_SECONDS = 60;

    public function handle(Request $request, Closure $next): Response
    {
        $cache = Cache::store('apicache');

        if (! $request->isMethod('GET')) {
            $response = $next($request);
            if ($request->isMethod('POST') || $request->isMethod('PUT') || $request->isMethod('PATCH') || $request->isMethod('DELETE')) {
                $cache->clear();
            }

            return $response;
        }

        if ($request->headers->has('Authorization')) {
            return $next($request);
        }

        $key = 'api:'.sha1($request->getRequestUri());
        if ($hit = $cache->get($key)) {
            return response($hit['body'], 200, $hit['headers'])->header('X-Api-Cache', 'HIT');
        }

        $response = $next($request);
        if ($response->getStatusCode() === 200) {
            $cache->put($key, [
                'body' => $response->getContent(),
                'headers' => ['Content-Type' => $response->headers->get('Content-Type', 'application/json')],
            ], self::TTL_SECONDS);
        }

        return $response->header('X-Api-Cache', 'MISS');
    }
}
