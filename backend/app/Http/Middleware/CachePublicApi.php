<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * The database is remote, so some pages take several seconds to build. This
 * keeps successful anonymous GET responses and always answers from the copy
 * straight away. When the copy is older than FRESH_SECONDS, or a write
 * happened since, it is still served and a new one is built right after the
 * response has been sent, so visitors almost never wait for the database.
 * Only a URL nobody has opened since the last deploy is built while waiting.
 * Requests that carry a token are never cached or served from the cache.
 */
class CachePublicApi
{
    private const FRESH_SECONDS = 60;

    private const KEEP_SECONDS = 86400;

    public function handle(Request $request, Closure $next): Response
    {
        $cache = Cache::store('apicache');

        if (! $request->isMethod('GET')) {
            $response = $next($request);
            if (in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
                // Marks every saved copy as out of date; they are rebuilt on next read.
                $cache->forever('api:epoch', microtime(true));
            }

            return $response;
        }

        if ($request->headers->has('Authorization')) {
            return $next($request);
        }

        $key = 'api:'.sha1($request->getRequestUri());
        $refreshing = $request->headers->has('X-Api-Cache-Refresh');
        $epoch = $cache->get('api:epoch', 0);

        if (! $refreshing && ($hit = $cache->get($key))) {
            $fresh = $hit['at'] > $epoch && time() - (int) $hit['at'] < self::FRESH_SECONDS;
            if (! $fresh && $cache->add($key.':lock', 1, 30)) {
                $copy = $request->duplicate();
                $copy->headers->set('X-Api-Cache-Refresh', '1');
                app()->terminating(function () use ($copy, $key, $cache) {
                    try {
                        app(Kernel::class)->handle($copy);
                    } catch (\Throwable $e) {
                        report($e);
                    } finally {
                        $cache->forget($key.':lock');
                    }
                });
            }

            return response($hit['body'], 200, $hit['headers'])
                ->header('X-Api-Cache', $fresh ? 'HIT' : 'STALE');
        }

        $started = microtime(true);
        $response = $next($request);
        if ($response->getStatusCode() === 200) {
            $cache->put($key, [
                'at' => $started,
                'body' => $response->getContent(),
                'headers' => ['Content-Type' => $response->headers->get('Content-Type', 'application/json')],
            ], self::KEEP_SECONDS);
        }

        return $response->header('X-Api-Cache', $refreshing ? 'REFRESH' : 'MISS');
    }
}
