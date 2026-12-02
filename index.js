const axios = require('axios');

const API_KEY = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
const SEARCH_URL = 'https://www.youtube.com/youtubei/v1/search?key=' + API_KEY;

function textOf(runs) {
    if (!runs) return '';
    return runs.map(r => r.text || '').join('');
}

async function search(query) {
    const body = {
        context: {
            client: {
                hl: 'en',
                gl: 'US',
                clientName: 'WEB',
                clientVersion: '2.20240111.09.00'
            }
        },
        query: String(query)
    };
    const res = await axios.post(SEARCH_URL, body, {
        headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
        },
        timeout: 30000
    });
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
