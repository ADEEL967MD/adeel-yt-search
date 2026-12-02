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

function isVideoId(q) {
    return /^[a-zA-Z0-9_-]{11}$/.test(String(q).trim());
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
    if (!d || !d.videoId) {
        let title = '';
        let author = '';
        let views = 0;
        try {
            const oe = await axios.get('https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + videoId) + '&format=json', { headers: HEADERS, timeout: 15000 });
            title = oe.data?.title || '';
            author = oe.data?.author_name || '';
        } catch (e) { /* keep empty */ }
        if (title) {
            try {
                const s = await search(title);
                const hit = (s.videos || []).find(v => v.videoId === videoId);
                if (hit) views = hit.views || 0;
            } catch (e) { /* keep 0 */ }
        }
        return { videos: [{
            videoId: videoId,
            title: title,
            url: 'https://www.youtube.com/watch?v=' + videoId,
            thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg',
            timestamp: '',
            views: views,
            author: { name: author, url: '' },
            description: ''
        }] };
    }
    const thumbs = d.thumbnail?.thumbnails || [];
    return {
        videos: [{
            videoId: d.videoId,
            title: d.title || '',
            url: 'https://www.youtube.com/watch?v=' + d.videoId,
            thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : '',
            timestamp: d.lengthSeconds ? String(Math.floor(Number(d.lengthSeconds) / 60)) + ':' + String(Number(d.lengthSeconds) % 60).padStart(2, '0') : '',
            views: parseViews(d.viewCount),
            author: { name: d.author || '', url: '' },
            description: d.shortDescription || ''
        }]
    };
}

async function search(query) {
    const q = String(query).trim();
    if (isVideoId(q)) return byVideoId(q);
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
            const thumbs = v.thumbnail?.thumbnails || [];
            videos.push({
                videoId: v.videoId,
                title: textOf(v.title?.runs),
                url: 'https://www.youtube.com/watch?v=' + v.videoId,
                thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : '',
                timestamp: v.lengthText?.simpleText || '',
                views: parseViews(v.viewCountText?.simpleText || textOf(v.viewCountText?.runs)),
                author: { name: textOf(v.ownerText?.runs), url: '' },
                description: textOf(v.detailedMetadataSnippets?.[0]?.snippetText?.runs)
            });
        }
    }
    return { videos };
}

module.exports = search;
module.exports.default = search;
