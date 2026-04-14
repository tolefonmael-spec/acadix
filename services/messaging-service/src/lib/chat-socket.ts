// services/messaging-service/src/lib/chat-socket.ts
import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export function registerChatHandlers(io: Server) {

  io.on('connection', (socket: Socket) => {
    const { user_id, school_id } = socket.handshake.auth

    if (!user_id) { socket.disconnect(); return }

    // Rejoindre toutes les salles de l'utilisateur
    socket.join(`user:${user_id}`)
    socket.join(`school:${school_id}`)

    // Marquer comme en ligne
    io.to(`school:${school_id}`).emit('user:online', { user_id })

    /** Rejoindre un canal */
    socket.on('channel:join', async (channel_id: string) => {
      const member = await prisma.channelMember.findUnique({
        where: { channel_id_user_id: { channel_id, user_id } },
      })
      if (member) {
        socket.join(`channel:${channel_id}`)
        socket.emit('channel:joined', { channel_id })
      }
    })

    /** Envoyer un message */
    socket.on('message:send', async (payload: {
      channel_id: string
      content: string
      file_url?: string
      file_name?: string
    }) => {
      try {
        // Vérifier que l'utilisateur est membre du canal
        const member = await prisma.channelMember.findUnique({
          where: { channel_id_user_id: { channel_id: payload.channel_id, user_id } },
        })
        if (!member) {
          socket.emit('error', { message: 'Accès canal refusé' })
          return
        }

        const message = await prisma.message.create({
          data: {
            sender_id: user_id,
            channel_id: payload.channel_id,
            content: payload.content,
            file_url: payload.file_url,
            file_name: payload.file_name,
          },
          include: {
            sender: { select: { id: true, first_name: true, last_name: true, avatar_url: true } },
          },
        })

        // Diffuser à tous les membres du canal
        io.to(`channel:${payload.channel_id}`).emit('message:new', message)

        // Notifier les membres hors-ligne (dans leur room user:*)
        const members = await prisma.channelMember.findMany({
          where: { channel_id: payload.channel_id, user_id: { not: user_id } },
          select: { user_id: true },
        })

        for (const m of members) {
          io.to(`user:${m.user_id}`).emit('notification:message', {
            channel_id: payload.channel_id,
            message_id: message.id,
            sender: message.sender,
            preview: payload.content.slice(0, 80),
          })
        }

      } catch (err) {
        console.error('[WS] Error sending message:', err)
        socket.emit('error', { message: 'Erreur envoi message' })
      }
    })

    /** Indicateur "en train d'écrire" */
    socket.on('typing:start', (channel_id: string) => {
      socket.to(`channel:${channel_id}`).emit('typing:start', { user_id, channel_id })
    })
    socket.on('typing:stop', (channel_id: string) => {
      socket.to(`channel:${channel_id}`).emit('typing:stop', { user_id, channel_id })
    })

    /** Marquer messages comme lus */
    socket.on('messages:read', async (channel_id: string) => {
      await prisma.channelMember.update({
        where: { channel_id_user_id: { channel_id, user_id } },
        data: { last_read: new Date() },
      })
    })

    socket.on('disconnect', () => {
      io.to(`school:${school_id}`).emit('user:offline', { user_id })
    })
  })
}
