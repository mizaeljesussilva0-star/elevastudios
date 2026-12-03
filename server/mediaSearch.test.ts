import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractVerifiedSources,
  extractWikimediaImages,
  extractYouTubeVideoIdFromUrl,
  extractYouTubeVideosFromHtml,
  isAllowedMediaProxyUrl,
  isLikelyBrazilianPortugueseVideo,
  isSafePublicHttpUrl,
} from './mediaSearch';

test('isAllowedMediaProxyUrl enforces HTTPS and strict domain allowlist against SSRF', () => {
  assert.equal(isAllowedMediaProxyUrl('https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg'), true);
  assert.equal(isAllowedMediaProxyUrl('https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Example.svg/720px.png'), true);
  assert.equal(isAllowedMediaProxyUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'), true);
  assert.equal(isAllowedMediaProxyUrl('http://upload.wikimedia.org/a.jpg'), false);
  assert.equal(isAllowedMediaProxyUrl('http://127.0.0.1:3000/secret'), false);
  assert.equal(isAllowedMediaProxyUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedMediaProxyUrl('https://evil.example.com/image.png'), false);
});

test('isLikelyBrazilianPortugueseVideo rejects English videos and accepts Brazilian Portuguese videos', () => {
  assert.equal(isLikelyBrazilianPortugueseVideo('Fotossíntese Explicada Passo a Passo', 'Biologia Total'), true);
  assert.equal(isLikelyBrazilianPortugueseVideo('Como funciona um buraco negro', 'Ciência Todo Dia'), true);
  assert.equal(isLikelyBrazilianPortugueseVideo('Curso de Python para Iniciantes - Aula 01', 'Curso em Vídeo'), true);
  assert.equal(isLikelyBrazilianPortugueseVideo('How Black Holes Work', 'Kurzgesagt'), false);
  assert.equal(isLikelyBrazilianPortugueseVideo('Photosynthesis Crash Course Biology', 'CrashCourse'), false);
  assert.equal(isLikelyBrazilianPortugueseVideo('Python Full Course for Beginners', 'freeCodeCamp.org'), false);
  assert.equal(isLikelyBrazilianPortugueseVideo('Calculus Explained in 10 Minutes', 'Khan Academy'), false);
  assert.equal(isLikelyBrazilianPortugueseVideo('Física Quântica', '3Blue1Brown'), false);
});

test('isSafePublicHttpUrl blocks localhost, private IPs, and non-HTTP schemes against SSRF', () => {
  assert.equal(isSafePublicHttpUrl('https://pt.wikipedia.org/wiki/Fotossintese'), true);
  assert.equal(isSafePublicHttpUrl('http://example.com/artigo'), true);
  assert.equal(isSafePublicHttpUrl('http://localhost:3000/api/health'), false);
  assert.equal(isSafePublicHttpUrl('http://127.0.0.1:8080/admin'), false);
  assert.equal(isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafePublicHttpUrl('http://192.168.1.1/router'), false);
  assert.equal(isSafePublicHttpUrl('http://10.0.0.5/internal'), false);
  assert.equal(isSafePublicHttpUrl('http://[::1]:3000/'), false);
  assert.equal(isSafePublicHttpUrl('file:///etc/passwd'), false);
  assert.equal(isSafePublicHttpUrl('https://user:pass@example.com/'), false);
});

test('extractYouTubeVideosFromHtml parses ytInitialData cleanly', () => {
  const mockYtData = {
    contents: {
      twoColumnSearchResultsRenderer: {
        primaryContents: {
          sectionListRenderer: {
            contents: [
              {
                itemSectionRenderer: {
                  contents: [
                    {
                      videoRenderer: {
                        videoId: 'abc123DEF45',
                        title: { runs: [{ text: 'Fotossíntese Explicada Passo a Passo' }] },
                        ownerText: { runs: [{ text: 'Biologia Total' }] },
                        lengthText: { simpleText: '12:34' },
                        shortViewCountText: { simpleText: '450 mil visualizações' },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  };

  const html = `<html><script>var ytInitialData = ${JSON.stringify(mockYtData)};</script></html>`;
  const videos = extractYouTubeVideosFromHtml(html, 3);

  assert.equal(videos.length, 1);
  assert.equal(videos[0].id, 'abc123DEF45');
  assert.equal(videos[0].title, 'Fotossíntese Explicada Passo a Passo');
  assert.equal(videos[0].channel, 'Biologia Total');
  assert.equal(videos[0].duration, '12:34');
  assert.equal(videos[0].embedUrl, 'https://www.youtube-nocookie.com/embed/abc123DEF45?rel=0');
});

test('extractYouTubeVideoIdFromUrl extracts IDs from watch, short, and embed URLs', () => {
  assert.equal(extractYouTubeVideoIdFromUrl('https://www.youtube.com/watch?v=xYz987_ab12'), 'xYz987_ab12');
  assert.equal(extractYouTubeVideoIdFromUrl('https://youtu.be/xYz987_ab12'), 'xYz987_ab12');
  assert.equal(extractYouTubeVideoIdFromUrl('https://example.com/watch?v=123'), null);
});

test('extractVerifiedSources deduplicates grounding chunks and separates PT-BR YouTube links', () => {
  const grounding = {
    groundingChunks: [
      { web: { uri: 'https://pt.wikipedia.org/wiki/Fotoss%C3%ADntese', title: 'Fotossíntese – Wikipédia' } },
      { web: { uri: 'https://www.youtube.com/watch?v=xYz987_ab12', title: 'Aula de Fotossíntese - YouTube' } },
      { web: { uri: 'https://www.youtube.com/watch?v=enGl1shVid1', title: 'Photosynthesis Explained - YouTube' } },
      { web: { uri: 'https://pt.wikipedia.org/wiki/Fotoss%C3%ADntese', title: 'Duplicate' } },
    ],
  };

  const { sources, youtubeFromGrounding } = extractVerifiedSources(grounding);
  assert.equal(sources.length, 3);
  assert.equal(sources[0].domain, 'pt.wikipedia.org');
  assert.equal(youtubeFromGrounding.length, 1);
  assert.equal(youtubeFromGrounding[0].id, 'xYz987_ab12');
});

test('extractWikimediaImages parses Wikimedia Commons pages and proxies URLs safely', () => {
  const mockApi = {
    query: {
      pages: {
        '101': {
          pageid: 101,
          title: 'File:Chloroplast_diagram.svg',
          imageinfo: [
            {
              thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Chloroplast_diagram.svg/720px.png',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Chloroplast_diagram.svg',
              extmetadata: {
                ImageDescription: { value: '<p>Diagram of a chloroplast</p>' },
                Artist: { value: '<span>Mariana Ruiz</span>' },
              },
            },
          ],
        },
      },
    },
  };

  const imgs = extractWikimediaImages(mockApi, 3);
  assert.equal(imgs.length, 1);
  assert.equal(imgs[0].title, 'Chloroplast diagram');
  assert.equal(imgs[0].description, 'Diagram of a chloroplast');
  assert.match(imgs[0].imageUrl, /^\/api\/media\/proxy\?url=/);
});
