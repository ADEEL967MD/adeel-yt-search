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

function isVideoId(q) {
    return /^[a-zA-Z0-9_-]{11}$/.test(String(q).trim());
}

async function byVideoId(videoId) {
    let d = null;
    try {
        const res = await axios.post(PLAYER_URL, {
            context: { client: CLIENT },
            videoId: videoId
        }, { headers: HEADERS, timeout: 30000 });
        d = res.data?.videoDetails;
    } catch (e) { d = null; }
    if (!d || !d.videoId) {
        return { videos: [{
            videoId: videoId,
            title: '',
            url: 'https://www.youtube.com/watch?v=' + videoId,
            thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg',
            timestamp: '',
            views: 0,
            author: { name: '', url: '' },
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
            views: 0,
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
                views: 0,
                author: { name: textOf(v.ownerText?.runs), url: '' },
                description: textOf(v.detailedMetadataSnippets?.[0]?.snippetText?.runs)
            });
        }
    }
    return { videos };
}

module.exports = search;
module.exports.default = search;
