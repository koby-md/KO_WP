import yts from 'yt-search'

let lastQuality = 720
const running = new Set()

const youtubeRegex =
    /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|v\/)|youtu\.be\/)[a-zA-Z0-9_-]{11}/i

let handler = async (m, { conn }) => {
    if (!m.text) return

    const input = m.text.trim()

    // التعرف على رابط يوتيوب تلقائياً
    if (!youtubeRegex.test(input)) return

    if (running.has(m.key.id)) return
    running.add(m.key.id)

    try {
        await m.react('🎬')

        const apiUrl =
            'https://api-abztech.apps.mistral.run/download/ytdl?url=' +
            encodeURIComponent(input)

        const apiRes = await fetch(apiUrl)
        const data = await apiRes.json()

        if (!apiRes.ok || !data?.status) {
            throw new Error(data?.message || 'Failed to get video.')
        }

        const title = data.title || 'YouTube Video'
        const duration = data.duration || 'Unknown'
        const MAX_SIZE = 64 * 1024 * 1024

        const videos = [
            ...(Array.isArray(data.video) ? data.video : [])
        ]

        if (data.downloadUrl) {
            videos.push({
                quality: data.quality || '720p',
                url: data.downloadUrl
            })
        }

        const uniqueVideos = [
            ...new Map(
                videos
                    .filter(v => v?.url)
                    .map(v => [v.url, v])
            ).values()
        ]

        if (!uniqueVideos.length) {
            throw new Error('No MP4 format found.')
        }

        lastQuality = lastQuality === 480 ? 720 : 480

        const selected =
            uniqueVideos.find(v =>
                Number(v.quality?.match(/\d+/)?.[0]) === lastQuality
            ) ||
            uniqueVideos.find(v =>
                Number(v.quality?.match(/\d+/)?.[0]) === 720
            ) ||
            uniqueVideos[0]

        const quality = selected.quality || 'Unknown'

        await m.reply(
            `⏳ Downloading video...\n\n` +
            `🎬 ${title}\n` +
            `📺 Quality: ${quality}\n` +
            `⏱️ Duration: ${duration}`
        )

        const videoRes = await fetch(selected.url)

        if (!videoRes.ok) {
            throw new Error(`Download failed: HTTP ${videoRes.status}`)
        }

        const contentLength = Number(
            videoRes.headers.get('content-length')
        )

        if (contentLength > MAX_SIZE) {
            await videoRes.body?.cancel()
            throw new Error('Video exceeds 64 MB.')
        }

        const chunks = []
        let totalSize = 0

        for await (const chunk of videoRes.body) {
            totalSize += chunk.length

            if (totalSize > MAX_SIZE) {
                await videoRes.body?.cancel()
                throw new Error('Video exceeds 64 MB.')
            }

            chunks.push(chunk)
        }

        const buffer = Buffer.concat(chunks)

        if (!buffer.length) {
            throw new Error('Downloaded video is empty.')
        }

        const safeName = title
            .replace(/[\\/:*?"<>|]/g, '')
            .trim()
            .slice(0, 100) || 'video'

        await conn.sendMessage(
            m.chat,
            {
                video: buffer,
                mimetype: 'video/mp4',
                fileName: `${safeName}.mp4`,
                caption:
                    `🎬 ${title}\n\n` +
                    `📺 Quality: ${quality}\n` +
                    `⏱️ Duration: ${duration}\n` +
                    `📦 Size: ${(buffer.length / (1024 * 1024)).toFixed(2)} MB\n\n` +
                    `ᴅᴏᴡɴʟᴏᴀᴅᴇᴅ ʙʏ XLICON V2`
            },
            { quoted: m }
        )

        await m.react('✅')

    } catch (err) {
        console.error('YouTube Auto Download:', err)

        await m.reply(
            `❌ Download failed.\n\n${err.message || 'Unknown error'}`
        )

    } finally {
        running.delete(m.key.id)
    }
}

handler.before = handler
handler.command = /^$/

export default handler