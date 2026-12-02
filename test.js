const search = require('./index.js');
(async () => {
    const queries = ['saki saki', 'pal pal dil ke paas', 'pasoori'];
    for (const q of queries) {
        try {
            const t0 = Date.now();
            const r = await search(q);
            console.log('QUERY:', q, '| time:', ((Date.now()-t0)/1000).toFixed(1)+'s', '| videos:', r.videos.length, '| first:', r.videos[0]?.videoId, '| title:', (r.videos[0]?.title||'').slice(0, 50));
        } catch (e) {
            console.log('QUERY:', q, '| ERROR:', e.message);
        }
    }
})();
