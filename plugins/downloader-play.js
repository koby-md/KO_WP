import {
  prepareWAMessageMedia,
  generateWAMessageFromContent
} from '@whiskeysockets/baileys'

import yts from 'yt-search'

function formatViews(views) {
  if (views >= 1000000) {
    return (views / 1000000).toFixed(1).replace('.0', '') + 'M'
  }

  if (views >= 1000) {
    return (views / 1000).toFixed(1).replace('.0', '') + 'K'
  }

  return views.toString()
}

let handler = async (m, { conn, text, usedPrefix }) => {
  if (!text) throw '🛡 اكتب اسم الفيديو أو الأغنية'

  try {
    await m.react('⏳')

    const search = await yts(text)

    if (!search.videos || !search.videos.length) {
      return m.reply('❌ لم يتم العثور على نتائج')
    }

    const v = search.videos[0]

    const media = await prepareWAMessageMedia(
      {
        image: { url: v.thumbnail }
      },
      {
        upload: conn.waUploadToServer
      }
    )

    const msg = generateWAMessageFromContent(
      m.chat,
      {
        viewOnceMessage: {
          message: {
            interactiveMessage: {
              header: {
                hasMediaAttachment: true,
                imageMessage: media.imageMessage,
                title: '🎬 YouTube KOBY 🧬'
              },

              body: {
                text: `🎵 *${v.title}*

👤 Author: ${v.author.name}
⏱️ Duration: ${v.timestamp}
👁️ Views: ${formatViews(v.views)}

🔗 ${v.url}`
              },

              footer: {
                text: '🤍 KOBY 🤍 | اختر صيغة التحميل'
              },

              nativeFlowMessage: {
                buttons: [
                  {
                    name: 'quick_reply',
                    buttonParamsJson: JSON.stringify({
                      display_text: '🎵 Download Audio',
                      id: `${usedPrefix}ytmp3 ${v.url} n/a`
                    })
                  },
                  {
                    name: 'quick_reply',
                    buttonParamsJson: JSON.stringify({
                      display_text: '🎬 Download Video',
                      id: `${usedPrefix}ytmp4 ${v.url} n/a`
                    })
                  }
                ]
              }
            }
          }
        }
      },
      {
        userJid: conn.user.jid,
        quoted: m
      }
    )

    await conn.relayMessage(
      m.chat,
      msg.message,
      { messageId: msg.key.id }
    )

    await m.react('✅')

  } catch (e) {
    console.error(e)
    await m.reply('❌ حدث خطأ أثناء البحث')
  }
}

handler.help = ['play']
handler.tags = ['dl']
handler.command = /^play$/i

export default handler