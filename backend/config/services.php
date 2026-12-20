<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'instagram' => [
        // The club's Behold JSON feed (https://feeds.behold.so/…), set to
        // videos and reels only.
        'feed_url' => env('INSTAGRAM_FEED_URL'),
    ],

    'youtube' => [
        // The channel's id (starts "UC"), from youtube.com/account_advanced.
        'channel_id' => env('YOUTUBE_CHANNEL_ID'),
    ],

    'club' => [
        // Kick-off time, used when a match day carries only a date.
        'kick_off' => env('CLUB_KICK_OFF', '21:00'),
    ],

    'expo' => [
        // Expo's push service. The access token is only needed if
        // enhanced security is switched on in the Expo dashboard.
        'access_token' => env('EXPO_ACCESS_TOKEN'),
    ],

];
