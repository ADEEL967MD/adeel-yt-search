const axios = require('axios');

const API_KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
const SEARCH_URL = 'https://www.youtube.com/youtubei/v1/search?key=' + API_KEY;
const PLAYER_URL = 'https://www.youtube.com/youtubei/v1/player?key=' + API_KEY;

const CLIENT = {
    hl: 'en',
    gl: 'US',
    clientName: 'WEB',
    clientVersion: '2.20240111.09.00'
};
const HEADERS = {
    'Content-Type': 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
};

function textOf(runs) {
    if (!runs) return '';
    return runs.map(r => r.text || '').join('');
}

function parseViews(s) {
    if (s === undefined || s === null) return 0;
    const str = String(s);
    const num = str.replace(/,/g, '').match(/[\d.]+/);
    if (!num) return 0;
    let n = parseFloat(num[0]);
    if (/B/i.test(str)) n *= 1000000000;
    else if (/M/i.test(str)) n *= 1000000;
    else if (/K/i.test(str)) n *= 1000;
    return Math.round(n);
}

function channelName(v) {
    return textOf(v.ownerText?.runs)
        || textOf(v.longBylineText?.runs)
        || textOf(v.shortBylineText?.runs)
        || '';
}

function channelUrl(v) {
    const run = (v.ownerText?.runs || v.longBylineText?.runs || v.shortBylineText?.runs || [])[0];
    const base = run?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl
        || run?.navigationEndpoint?.browseEndpoint?.browseId
        || '';
    if (!base) return '';
    if (base.startsWith('/')) return 'https://www.youtube.com' + base;
    if (base.startsWith('UC')) return 'https://www.youtube.com/channel/' + base;
    return base;
}

function isVideoId(q) {
    return /^[a-zA-Z0-9_-]{11}$/.test(String(q).trim());
}

function extractVideoId(q) {
    const s = String(q).trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
}

function videoUrl(id) {
    return 'https://www.youtube.com/watch?v=' + id;
}

function bestThumb(thumbs) {
    if (!thumbs || !thumbs.length) return '';
    return thumbs[thumbs.length - 1].url || '';
}

async function byVideoId(videoId) {
    let d = null;
    for (let attempt = 0; attempt < 2 && !d; attempt++) {
        try {
            const res = await axios.post(PLAYER_URL, {
                context: { client: CLIENT },
                videoId: videoId
            }, { headers: HEADERS, timeout: 30000 });
            if (res.data?.videoDetails?.videoId) d = res.data.videoDetails;
        } catch (e) { d = null; }
    }
    if (d && d.videoId) {
        const thumbs = d.thumbnail?.thumbnails || [];
        const secs = Number(d.lengthSeconds || 0);
        return {
            videos: [{
                videoId: d.videoId,
                title: d.title || '',
                url: videoUrl(d.videoId),
                thumbnail: bestThumb(thumbs) || 'https://i.ytimg.com/vi/' + d.videoId + '/hqdefault.jpg',
                timestamp: secs ? Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') : '',
                views: parseViews(d.viewCount),
                author: { name: d.author || '', url: d.channelId ? 'https://www.youtube.com/channel/' + d.channelId : '' },
                description: d.shortDescription || ''
            }]
        };
    }
    let title = '';
    let author = '';
    try {
        const oe = await axios.get('https://www.youtube.com/oembed?url=' + encodeURIComponent(videoUrl(videoId)) + '&format=json', { headers: HEADERS, timeout: 15000 });
        title = oe.data?.title || '';
        author = oe.data?.author_name || '';
    } catch (e) { /* keep empty */ }
    let views = 0;
    let timestamp = '';
    let thumbnail = 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg';
    let authorUrl = '';
    if (title) {
        try {
            const s = await search(title);
            const hit = (s.videos || []).find(v => v.videoId === videoId);
            if (hit) {
                views = hit.views || 0;
                timestamp = hit.timestamp || '';
                thumbnail = hit.thumbnail || thumbnail;
                author = hit.author?.name || author;
                authorUrl = hit.author?.url || '';
            }
        } catch (e) { /* keep defaults */ }
    }
    return {
        videos: [{
            videoId: videoId,
            title: title,
            url: videoUrl(videoId),
            thumbnail: thumbnail,
            timestamp: timestamp,
            views: views,
            author: { name: author, url: authorUrl },
            description: ''
        }]
    };
}

async function search(query) {
    const q = String(query).trim();
    const vid = extractVideoId(q);
    if (vid) return byVideoId(vid);
    const res = await axios.post(SEARCH_URL, {
        context: { client: CLIENT },
        query: q
    }, { headers: HEADERS, timeout: 30000 });
    const contents = res.data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const videos = [];
    for (const sec of contents) {
        const items = sec.itemSectionRenderer?.contents || [];
        for (const it of items) {
            const v = it.videoRenderer;
            if (!v || !v.videoId) continue;
            videos.push({
                videoId: v.videoId,
                title: textOf(v.title?.runs),
                url: videoUrl(v.videoId),
                thumbnail: bestThumb(v.thumbnail?.thumbnails) || 'https://i.ytimg.com/vi/' + v.videoId + '/hqdefault.jpg',
                timestamp: v.lengthText?.simpleText || '',
                views: parseViews(v.viewCountText?.simpleText || textOf(v.viewCountText?.runs)),
                author: { name: channelName(v), url: channelUrl(v) },
                description: textOf(v.detailedMetadataSnippets?.[0]?.snippetText?.runs)
            });
        }
    }
    return { videos };
}

module.exports = search;
module.exports.default = search;
